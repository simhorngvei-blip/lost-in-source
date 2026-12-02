package com.tripproof.app

import android.app.Application
import android.graphics.Bitmap
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.functions.FirebaseFunctions
import com.tripproof.core.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject

data class ChatLine(val author: String, val text: String)
data class TripState(val title: String = "", val tripId: String = "", val version: Int = 0,
    val entries: List<PlanEntry> = emptyList(), val draft: List<PlanEntry> = emptyList(),
    val messages: List<ChatLine> = emptyList(), val status: String = "Create a local sample or connect Firebase.",
    val busy: Boolean = false, val signedIn: Boolean = false, val savedAt: Long = 0)

class TripViewModel(app: Application) : AndroidViewModel(app) {
    private var database = TripDatabase.open(app)
    private var savedTripObserver: kotlinx.coroutines.Job? = null
    private val ai = AiGateway()
    val configured = FirebaseApp.getApps(app).isNotEmpty()
    private val state = MutableStateFlow(TripState(signedIn = configured && FirebaseAuth.getInstance().currentUser != null))
    val ui = state.asStateFlow()
    private var messagesListener: ListenerRegistration? = null
    init { observeDownloads() }
    private fun observeDownloads() {
        savedTripObserver?.cancel()
        savedTripObserver = viewModelScope.launch {
            database.trips().latest().collect { saved ->
                if (saved != null && state.value.tripId.isEmpty()) {
                    state.value = state.value.copy(title = saved.title, tripId = saved.id, entries = decodePlan(saved.planJson), version = saved.version,
                        savedAt = saved.savedAt, status = "Downloaded itinerary available offline.")
                    if (!saved.id.startsWith("local-") && configured && state.value.signedIn) observeChat(saved.id)
                }
            }
        }
    }
    fun runAction(action: suspend () -> Unit) {
        if (state.value.busy) return
        viewModelScope.launch {
            state.value = state.value.copy(busy = true)
            try { action() }
            catch (cancelled: kotlinx.coroutines.CancellationException) { throw cancelled }
            catch (error: Exception) {
                state.value = state.value.copy(status = when (error) {
                    is LocalAiUnavailable -> error.message.orEmpty()
                    is PrivacyViolation -> error.message.orEmpty()
                    else -> "Action could not complete. Check setup, connection and permissions; no automatic cloud retry was made."
                })
            } finally { state.value = state.value.copy(busy = false) }
        }
    }
    fun sample() = runAction {
        val entries = listOf(PlanEntry("2026-12-01", "09:30", "Meet at KLCC", "Kuala Lumpur", "Synthetic sample: meet at the main entrance."),
            PlanEntry("2026-12-01", "12:00", "Group lunch", "City centre", "Choose somewhere together."))
        state.value = state.value.copy(title = "Kuala Lumpur sample", tripId = "local-sample", version = 1, entries = entries,
            messages = listOf(ChatLine("Sample friend", "A relaxed morning and lunch together?")), status = "LOCAL SAMPLE: no cloud, group delivery or AI is simulated.")
        saveDownload()
    }
    fun signIn(email: String, password: String, register: Boolean) = runAction {
        check(configured)
        if (register) FirebaseAuth.getInstance().createUserWithEmailAndPassword(email.trim(), password).await()
        else FirebaseAuth.getInstance().signInWithEmailAndPassword(email.trim(), password).await()
        savedTripObserver?.cancel(); database.close(); database = TripDatabase.open(getApplication())
        state.value = TripState(signedIn = true, busy = true, status = "Signed in. Open, create or join a trip.")
        observeDownloads()
    }
    private suspend fun callable(name: String, data: Map<String, Any>): Map<*, *> {
        check(configured && state.value.signedIn)
        return GroupApi.call(name, data)
    }
    fun createTrip(title: String) = runAction {
        val result = callable("createTrip", mapOf("title" to title.trim(), "timezone" to "Asia/Kuala_Lumpur"))
        val id = result["tripId"] as String
        state.value = state.value.copy(title = title.trim(), tripId = id, entries = emptyList(), version = 0, draft = emptyList(), status = "Trip created.")
        observeChat(id)
    }
    fun join(code: String) = runAction {
        val result = callable("redeemInvitation", mapOf("code" to code.trim()))
        val id = result["tripId"] as String
        val trip = FirebaseFirestore.getInstance().collection("trips").document(id).get().await()
        state.value = state.value.copy(tripId = id, title = trip.getString("title") ?: "Trip", entries = emptyList(), draft = emptyList(), version = 0, status = "Joined trip.")
        observeChat(id)
        refreshPlan()
    }
    fun openTrip(id: String) = runAction {
        val trip = FirebaseFirestore.getInstance().collection("trips").document(id).get().await()
        check(trip.exists() && trip.getBoolean("closed") != true) { "Trip is unavailable." }
        state.value = state.value.copy(tripId = id, title = trip.getString("title") ?: "Trip", entries = emptyList(), draft = emptyList(), version = 0)
        observeChat(id); refreshPlan()
    }
    fun signOut() = runAction {
        getApplication<Application>().stopService(android.content.Intent(getApplication(), TripLocationService::class.java))
        TripPush.disable(getApplication())
        messagesListener?.remove(); FirebaseAuth.getInstance().signOut()
        savedTripObserver?.cancel(); database.close(); database = TripDatabase.open(getApplication())
        state.value = TripState(status = "Signed out. Your downloaded itinerary remains on this phone.")
        observeDownloads()
    }
    fun accountDeleted() { messagesListener?.remove(); savedTripObserver?.cancel(); database.close(); database = TripDatabase.open(getApplication()); state.value = TripState(status = "Account deletion requested. Local private documents and saved trips were removed."); observeDownloads() }
    suspend fun reviewedCloudDraft(text: String): List<PlanEntry> {
        require(text.isNotBlank() && text.length <= 10000)
        require(!Regex("(?i)\\b(passport|identity card|national id|document number|booking reference|reservation code|credit card|bank account)\\b|[A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,}|\\b\\d{6}-\\d{2}-\\d{4}\\b").containsMatchIn(text)) { "Remove private identity, booking, contact or payment details before cloud planning." }
        val payload = Payload(text, DataClass.PLANNING)
        return decodePlan(ai.plan(payload, Consent.review(payload, Destination.CLOUD_AI)).trim().removePrefix("```json").removePrefix("```").removeSuffix("```").trim())
    }
    fun invite() = runAction {
        val result = callable("createInvitation", mapOf("tripId" to state.value.tripId))
        state.value = state.value.copy(status = "Trip invitation code: ${result["code"]}. Expires in 24 hours.")
    }
    private fun observeChat(id: String) {
        messagesListener?.remove()
        messagesListener = FirebaseFirestore.getInstance().collection("trips").document(id).collection("messages").orderBy("createdAt").limitToLast(100)
            .addSnapshotListener { snapshot, error ->
                if (snapshot != null) state.value = state.value.copy(messages = snapshot.documents.map { ChatLine(it.getString("authorUid").orEmpty().take(8), it.getString("text").orEmpty()) })
                if (error != null) state.value = state.value.copy(status = "Chat unavailable; downloaded itinerary remains available.")
            }
    }
    fun sendMessage(text: String) = runAction {
        require(text.isNotBlank() && text.length <= 4000)
        val current = state.value
        if (current.tripId.startsWith("local-")) {
            state.value = current.copy(messages = current.messages + ChatLine("You (local)", text), status = "Message saved in this sample session only; not sent to a group.")
        } else {
            val payload = Payload(text, DataClass.GROUP)
            OutboundGateway { }.send(payload, Destination.GROUP, Consent.review(payload, Destination.GROUP, current.tripId), current.tripId)
            callable("sendMessage", mapOf("tripId" to current.tripId, "text" to text, "allowCloud" to false))
        }
    }
    fun generateDraft(reviewedFacts: String) = runAction {
        check(configured)
        require(reviewedFacts.isNotBlank() && reviewedFacts.length <= 10000)
        val payload = Payload(reviewedFacts, DataClass.PLANNING)
        val response = ai.plan(payload, Consent.review(payload, Destination.CLOUD_AI))
        val clean = response.trim().removePrefix("```json").removePrefix("```").removeSuffix("```").trim()
        val entries = decodePlan(clean)
        require(entries.isNotEmpty())
        state.value = state.value.copy(draft = entries, status = "AI draft ready for organiser review. Suggestions are not confirmed bookings.")
    }
    fun useManualDraft(text: String) = runAction {
        val entries = text.lines().filter { it.isNotBlank() }.take(20).map { PlanEntry("2026-12-01", "", it.trim().take(120), "", "Review date, time and place before confirming.") }
        require(entries.isNotEmpty())
        state.value = state.value.copy(draft = entries, status = "Manual draft prepared; not published.")
    }
    fun confirmDraft() = runAction {
        val current = state.value
        require(current.draft.isNotEmpty())
        val version = if (current.tripId.startsWith("local-")) current.version + 1 else {
            val result = callable("publishPlan", mapOf("tripId" to current.tripId, "expectedVersion" to current.version,
                "entries" to current.draft.map { mapOf("title" to it.title, "date" to it.date, "time" to it.time, "place" to it.place, "notes" to it.notes) }))
            (result["version"] as Number).toInt()
        }
        state.value = current.copy(version = version, entries = current.draft, draft = emptyList(), status = "Plan confirmed. Download to keep this version offline.")
    }
    suspend fun refreshPlan() {
        val id = state.value.tripId
        val trip = FirebaseFirestore.getInstance().collection("trips").document(id).get().await()
        val version = (trip.getLong("confirmedPlanVersion") ?: 0).toInt()
        if (version > 0) {
            val plan = trip.reference.collection("plans").document(version.toString()).get().await()
            val entries = JSONArray(plan.get("entries") as? List<*> ?: emptyList<Any>()).toString()
            state.value = state.value.copy(version = version, entries = decodePlan(entries), status = "Latest plan loaded; download to save it offline.")
        }
    }
    fun downloadPlan() = runAction { if (!state.value.tripId.startsWith("local-")) refreshPlan(); saveDownload(); state.value = state.value.copy(status = "Itinerary downloaded. Available after restart and without internet.") }
    private suspend fun saveDownload() {
        val current = state.value; val now = System.currentTimeMillis()
        database.trips().save(TripSnapshot(current.tripId, current.title, encodePlan(current.entries), current.version, now))
        state.value = state.value.copy(savedAt = now)
    }
    fun localStatus(preview: Boolean) = runAction { check(configured); state.value = state.value.copy(status = "On-device model: ${ai.status(preview)}") }
    fun downloadModel(preview: Boolean) = runAction { check(configured); ai.download(preview) { update -> state.value = state.value.copy(status = "Model download: $update") } }
    fun askPrivate(question: String, context: String, preview: Boolean, answer: (String) -> Unit) = runAction {
        check(configured)
        val response = ai.privateAnswer(question, context, preview)
        answer(response)
        state.value = state.value.copy(status = "Answer generated using the strict local-only route.")
    }
    suspend fun readReceipt(bitmap: Bitmap, preview: Boolean, answer: (String) -> Unit) { check(configured); answer(ai.receipt(bitmap, preview)) }
    fun announce(message: String) { state.value = state.value.copy(status = message) }
    fun editDraft(index: Int, entry: PlanEntry) { state.value = state.value.copy(draft = state.value.draft.mapIndexed { i, old -> if (i == index) entry else old }) }
    override fun onCleared() { messagesListener?.remove(); database.close(); super.onCleared() }
}

fun encodePlan(entries: List<PlanEntry>): String = JSONArray(entries.map { JSONObject().put("date", it.date).put("time", it.time).put("title", it.title).put("place", it.place).put("notes", it.notes) }).toString()
fun decodePlan(json: String): List<PlanEntry> {
    val array = JSONArray(json); require(array.length() <= 100)
    return (0 until array.length()).map { i -> array.getJSONObject(i).let {
        PlanEntry(it.getString("date"), it.optString("time"), it.getString("title"), it.optString("place"), it.optString("notes"))
    } }
}
