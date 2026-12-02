package com.tripproof.app

import android.content.Intent
import android.graphics.BitmapFactory
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import com.google.firebase.auth.EmailAuthProvider
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.Query
import kotlinx.coroutines.delay
import kotlinx.coroutines.tasks.await
import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

typealias CloudRow = Map<String, Any?>
internal fun CloudRow.str(key: String) = this[key] as? String ?: ""
internal fun CloudRow.num(key: String) = (this[key] as? Number)?.toLong() ?: 0L
internal fun CloudRow.rows(key: String) = (this[key] as? List<*>)?.mapNotNull { @Suppress("UNCHECKED_CAST") (it as? Map<String, Any?>) } ?: emptyList()
internal fun amount(value: Long, currency: String) = "$currency ${BigDecimal.valueOf(value, 2)}"
internal fun minorValue(value: String): Long = BigDecimal(value.trim()).movePointRight(2).longValueExact().also { require(it >= 0) }

@Composable internal fun cloudRows(path: String?, filter: Pair<String, Any>? = null): List<CloudRow> {
    var rows by remember(path, filter) { mutableStateOf(emptyList<CloudRow>()) }
    var error by remember(path, filter) { mutableStateOf("") }
    DisposableEffect(path, filter) {
        val query: Query? = path?.let { val c = FirebaseFirestore.getInstance().collection(it); if (filter == null) c else c.whereEqualTo(filter.first, filter.second) }
        val listener = query?.limit(100)?.addSnapshotListener { snapshot, failure ->
            if (failure != null) { error = "Could not load this section. Check your connection and trip membership."; rows = emptyList() }
            else { error = ""; rows = snapshot?.documents?.map { it.data.orEmpty() + ("id" to it.id) } ?: emptyList() }
        }
        onDispose { listener?.remove() }
    }
    if (error.isNotEmpty()) Text(error, color = MaterialTheme.colorScheme.error)
    return rows
}
@Composable internal fun GroupColumn(content: @Composable ColumnScope.() -> Unit) = Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp), content = content)
@Composable internal fun Input(label: String, value: String, change: (String) -> Unit) = OutlinedTextField(value, change, label = { Text(label) }, modifier = Modifier.fillMaxWidth())
@Composable internal fun GroupCard(title: String, content: @Composable ColumnScope.() -> Unit) = Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { Text(title, style = MaterialTheme.typography.titleMedium); content() } }
@Composable internal fun ConfirmAction(label: String, message: String, action: () -> Unit) {
    var confirm by remember { mutableStateOf(false) }
    OutlinedButton({ confirm = true }) { Text(label) }
    if (confirm) AlertDialog(onDismissRequest = { confirm = false }, title = { Text(label) }, text = { Text(message) }, confirmButton = { TextButton({ confirm = false; action() }) { Text("Confirm") } }, dismissButton = { TextButton({ confirm = false }) { Text("Cancel") } })
}

@Composable fun TripsScreen(state: TripState, vm: TripViewModel) = GroupColumn {
    if (!state.signedIn) Text("Sign in on Setup to open your shared trips.") else {
        val uid = FirebaseAuth.getInstance().currentUser!!.uid
        val trips = cloudRows("users/$uid/trips")
        Text("Your shared trips", style = MaterialTheme.typography.titleLarge)
        if (trips.isEmpty()) Text("No trips yet. Create one or use an invitation in Setup.")
        trips.forEach { ref ->
            var title by remember(ref.str("id")) { mutableStateOf("Trip") }
            LaunchedEffect(ref.str("id")) { runCatching { FirebaseFirestore.getInstance().document("trips/${ref.str("id")}").get().await().getString("title") }.getOrNull()?.let { title = it } }
            OutlinedButton({ vm.openTrip(ref.str("id")) }) { Text(title) }
        }
        Button({ vm.signOut() }, enabled = !state.busy) { Text("Sign out") }
    }
}

@Composable fun ReadinessScreen(state: TripState, vm: TripViewModel) = GroupColumn {
    val members = cloudRows("trips/${state.tripId}/members", "active" to true)
    val readiness = cloudRows("trips/${state.tripId}/readiness")
    Text("Ready together", style = MaterialTheme.typography.titleLarge)
    Text("Only the status you choose is shared. Your documents and private findings stay on this phone.")
    listOf("ready" to "Ready to go", "needs-review" to "I need to check something", "not-confirmed" to "Still getting ready").forEach { (status, title) ->
        OutlinedButton({ vm.runAction { GroupApi.call("setReadiness", mapOf("tripId" to state.tripId, "status" to status)); vm.announce("Readiness shared with the trip.") } }, enabled = !state.busy) { Text(title) }
    }
    members.forEach { member -> GroupCard(member.str("displayName").ifBlank { "Traveller ${member.str("id").take(5)}" }) { Text(readiness.find { it["id"] == member["id"] }?.str("status") ?: "not-confirmed") } }
    Text("Self-reported readiness is not document or entry eligibility verification.", style = MaterialTheme.typography.bodySmall)
}

@Composable fun PhotosScreen(state: TripState, vm: TripViewModel) = GroupColumn {
    val context = LocalContext.current
    val photos = cloudRows("trips/${state.tripId}/photos", "status" to "ready")
    val uid = FirebaseAuth.getInstance().currentUser!!.uid
    val organiser = cloudRows("trips/${state.tripId}/members", "active" to true).any { it["id"] == uid && it["role"] == "owner" }
    var day by remember { mutableStateOf(LocalDate.now().toString()) }; var caption by remember { mutableStateOf("") }; var activity by remember { mutableStateOf("") }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri -> if (uri != null) vm.runAction { GroupApi.upload(context, uri, mapOf("tripId" to state.tripId, "purpose" to "photo", "day" to day, "caption" to caption, "activity" to activity)); caption = ""; vm.announce("Photo shared. Embedded metadata was removed by the server.") } }
    Text("The camera roll", style = MaterialTheme.typography.titleLarge)
    Input("Day (YYYY-MM-DD)", day) { day = it }; Input("Activity", activity) { activity = it }; Input("Caption", caption) { caption = it }
    Button({ picker.launch("image/*") }, enabled = !state.busy) { Text("Choose a photo to share") }
    Text("Only the selected photo is uploaded. Maximum 8 MB. Identity documents belong in Private.")
    if (photos.isEmpty()) Text("Your shared camera roll starts here.")
    photos.sortedByDescending { it["createdAt"].toString() }.forEach { photo ->
        GroupCard(photo.str("caption").ifBlank { photo.str("day") }) {
            ProtectedPhoto(state.tripId, photo.str("id"), photo.str("caption"))
            Text("${photo.str("day")} · ${photo.str("activity")}")
            val reaction = cloudRows("trips/${state.tripId}/photos/${photo.str("id")}/reactions").any { it["id"] == uid }
            OutlinedButton({ vm.runAction { GroupApi.call("reactPhoto", mapOf("tripId" to state.tripId, "photoId" to photo.str("id"), "liked" to !reaction)) } }, enabled = !state.busy) { Text("${if (reaction) "Unlike" else "Like"} · ${photo.num("reactionCount")}") }
            if (photo["authorUid"] == uid) {
                var editCaption by remember(photo.str("id"), photo.num("version")) { mutableStateOf(photo.str("caption")) }
                var editDay by remember(photo.str("id"), photo.num("version")) { mutableStateOf(photo.str("day")) }
                var editActivity by remember(photo.str("id"), photo.num("version")) { mutableStateOf(photo.str("activity")) }
                Input("Edit day (YYYY-MM-DD)", editDay) { editDay = it }
                Input("Edit activity", editActivity) { editActivity = it }
                Input("Edit caption", editCaption) { editCaption = it }
                OutlinedButton({ vm.runAction { GroupApi.call("updatePhoto", mapOf("tripId" to state.tripId, "photoId" to photo.str("id"), "expectedVersion" to photo.num("version"), "day" to editDay, "activity" to editActivity, "caption" to editCaption)) } }) { Text("Save photo details") }
            }
            if (photo["authorUid"] == uid || organiser) {
                ConfirmAction("Delete photo", "Remove this shared photo? Downloaded copies cannot be recalled.") { vm.runAction { GroupApi.call("deletePhoto", mapOf("tripId" to state.tripId, "photoId" to photo.str("id"))) } }
            }
        }
    }
}
@Composable internal fun ProtectedPhoto(tripId: String, id: String, description: String) {
    var bitmap by remember(tripId, id) { mutableStateOf<android.graphics.Bitmap?>(null) }; var message by remember(tripId, id) { mutableStateOf("Loading protected photo…") }
    LaunchedEffect(tripId, id) { try { val bytes = GroupApi.media(tripId, id); bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size); if (bitmap == null) message = "This file cannot be previewed." } catch (_: Exception) { message = "Photo unavailable or your access changed." } }
    if (bitmap != null) Image(bitmap!!.asImageBitmap(), description.ifBlank { "Shared trip photo" }, Modifier.fillMaxWidth().heightIn(max = 320.dp)) else Text(message)
}

private data class ReceiptRow(val id: String = UUID.randomUUID().toString(), val name: String = "", val quantity: String = "1", val amount: String = "")
@Composable fun SharedMoneyScreen(state: TripState, vm: TripViewModel) = GroupColumn {
    val bills = cloudRows("trips/${state.tripId}/bills")
    val members = cloudRows("trips/${state.tripId}/members", "active" to true)
    val uid = FirebaseAuth.getInstance().currentUser!!.uid
    var title by remember { mutableStateOf("") }; var currency by remember { mutableStateOf("MYR") }; var service by remember { mutableStateOf("0") }; var items by remember { mutableStateOf(listOf(ReceiptRow())) }
    var ocr by remember { mutableStateOf("") }; val context = LocalContext.current
    val receipt = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri -> if (uri != null) vm.runAction {
        val bytes = context.contentResolver.openInputStream(uri)?.use { readUploadBytes(it, 5 * 1024 * 1024) } ?: error("Receipt unavailable.")
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        bounds.inSampleSize = maxOf(1, maxOf(bounds.outWidth, bounds.outHeight) / 1200); bounds.inJustDecodeBounds = false
        val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds) ?: error("Unreadable image.")
        try { vm.readReceipt(bitmap, false) { ocr = it } } finally { bitmap.recycle() }
        vm.announce("Receipt read locally. Review items and charges before saving.")
    } }
    Text("Good times. Fair shares.", style = MaterialTheme.typography.titleLarge)
    GroupCard("Add a reviewed bill") {
        Input("Bill name", title) { title = it }; Input("Currency (three letters)", currency) { currency = it.uppercase() }; Input("Tax / service charge", service) { service = it }
        OutlinedButton({ receipt.launch("image/*") }, enabled = !state.busy) { Text("Read receipt on this phone") }
        if (ocr.isNotEmpty()) { Text("Unconfirmed local receipt reading. Review and enter the items below."); Text(ocr) }
        items.forEachIndexed { i, item ->
            Input("Item ${i + 1}", item.name) { value -> items = items.mapIndexed { n, old -> if (n == i) old.copy(name = value) else old } }
            Input("Quantity ${i + 1}", item.quantity) { value -> items = items.mapIndexed { n, old -> if (n == i) old.copy(quantity = value) else old } }
            Input("Total price ${i + 1}", item.amount) { value -> items = items.mapIndexed { n, old -> if (n == i) old.copy(amount = value) else old } }
        }
        OutlinedButton({ items = items + ReceiptRow() }, enabled = items.size < 100) { Text("Add item") }
        Button({ vm.runAction {
            GroupApi.call("createBill", mapOf("tripId" to state.tripId, "title" to title, "currency" to currency, "serviceMinor" to minorValue(service), "items" to items.map { mapOf("id" to it.id, "name" to it.name, "quantity" to it.quantity.toInt(), "totalMinor" to minorValue(it.amount)) }))
            title = ""; items = listOf(ReceiptRow()); vm.announce("Bill ready for the group to claim.")
        } }, enabled = title.isNotBlank() && !state.busy) { Text("Save reviewed bill") }
    }
    if (bills.isEmpty()) Text("No shared bills yet.")
    bills.forEach { bill -> SharedBill(state, vm, bill, uid) { id -> members.find { it["id"] == id }?.str("displayName")?.ifBlank { null } ?: "Traveller ${id.take(5)}" } }
}
@Composable private fun SharedBill(state: TripState, vm: TripViewModel, bill: CloudRow, uid: String, name: (String) -> String) {
    val context = LocalContext.current; val payer = bill["payerUid"] == uid; val id = bill.str("id")
    @Suppress("UNCHECKED_CAST") val claims = (bill["claims"] as? Map<String, Map<String, Number>>)?.get(uid).orEmpty()
    var quantities by remember(id, bill.num("version")) { mutableStateOf(claims.mapValues { it.value.toString() }) }
    val repayments = cloudRows("trips/${state.tripId}/bills/$id/repayments", (if (payer) "payerUid" else "senderUid") to uid)
    val proof = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri -> if (uri != null) vm.runAction {
        val uploadId = GroupApi.upload(context, uri, mapOf("tripId" to state.tripId, "billId" to id, "purpose" to "repayment"))
        @Suppress("UNCHECKED_CAST") val shares = bill["shares"] as Map<String, Number>
        GroupApi.call("submitRepayment", mapOf("tripId" to state.tripId, "billId" to id, "uploadId" to uploadId, "amountMinor" to shares.getValue(uid).toLong()))
        vm.announce("Evidence sent privately to the payer. It is not a verified payment.")
    } }
    var exportBytes by remember { mutableStateOf<ByteArray?>(null) }
    val export = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/octet-stream")) { uri -> val bytes = exportBytes; if (uri != null && bytes != null) vm.runAction { context.contentResolver.openOutputStream(uri)?.use { it.write(bytes) }; exportBytes = null; vm.announce("Proof saved to your chosen location.") } }
    GroupCard(bill.str("title")) {
        Text("Paid by ${name(bill.str("payerUid"))} · ${bill.str("status")}")
        bill.rows("items").forEach { item ->
            Text("${item.str("name")} · ${item.num("quantity")} portions · ${amount(item.num("totalMinor"), bill.str("currency"))}")
            if (bill["status"] == "open") Input("Your quantity of ${item.str("name")}", quantities[item.str("id")] ?: "0") { quantities = quantities + (item.str("id") to it) }
        }
        Text("Tax / charges: ${amount(bill.num("serviceMinor"), bill.str("currency"))}")
        if (bill["status"] == "open") {
            Button({ vm.runAction { GroupApi.call("claimBillItems", mapOf("tripId" to state.tripId, "billId" to id, "expectedVersion" to bill.num("version"), "quantities" to quantities.mapValues { it.value.toInt() })) } }, enabled = !state.busy) { Text("Save my claims") }
            if (payer) Button({ vm.runAction { GroupApi.call("finaliseBill", mapOf("tripId" to state.tripId, "billId" to id, "expectedVersion" to bill.num("version"))) } }, enabled = !state.busy) { Text("Finalise exact split") }
            if (payer) BillEditor(state, vm, bill)
        } else {
            @Suppress("UNCHECKED_CAST") val shares = bill["shares"] as? Map<String, Number> ?: emptyMap()
            shares.forEach { (person, share) -> Text("${name(person)}: ${amount(share.toLong(), bill.str("currency"))}") }
            if (!payer && (shares[uid]?.toLong() ?: 0L) > 0 && repayments.none { it["status"] != "rejected" }) Button({ proof.launch("*/*") }, enabled = !state.busy) { Text("Select transfer proof for payer") }
        }
        repayments.forEach { r ->
            Text("${name(r.str("senderUid"))} · ${r.str("status")} · ${amount(r.num("amountMinor"), bill.str("currency"))}")
            OutlinedButton({ vm.runAction { exportBytes = GroupApi.media(state.tripId, r.str("uploadId")); export.launch("transfer-proof") } }) { Text("Save protected proof") }
            if (payer && r["status"] == "submitted") Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { listOf(true to "Received", false to "Reject").forEach { (accept, label) -> OutlinedButton({ vm.runAction { GroupApi.call("confirmRepayment", mapOf("tripId" to state.tripId, "billId" to id, "repaymentId" to r.str("id"), "accept" to accept)) } }) { Text(label) } } }
        }
    }
}

@Composable private fun BillEditor(state: TripState, vm: TripViewModel, bill: CloudRow) {
    var editing by remember(bill.str("id"), bill.num("version")) { mutableStateOf(false) }
    OutlinedButton({ editing = !editing }) { Text(if (editing) "Cancel bill changes" else "Edit receipt items") }
    if (!editing) return
    var title by remember { mutableStateOf(bill.str("title")) }; var currency by remember { mutableStateOf(bill.str("currency")) }
    var service by remember { mutableStateOf(BigDecimal.valueOf(bill.num("serviceMinor"), 2).toPlainString()) }
    var items by remember { mutableStateOf(bill.rows("items").map { ReceiptRow(it.str("id"), it.str("name"), it.num("quantity").toString(), BigDecimal.valueOf(it.num("totalMinor"), 2).toPlainString()) }) }
    Input("Bill name", title) { title = it }; Input("Currency", currency) { currency = it.uppercase() }; Input("Tax / service charge", service) { service = it }
    items.forEachIndexed { index, item ->
        Input("Item ${index + 1}", item.name) { value -> items = items.mapIndexed { i, old -> if (i == index) old.copy(name = value) else old } }
        Input("Quantity ${index + 1}", item.quantity) { value -> items = items.mapIndexed { i, old -> if (i == index) old.copy(quantity = value) else old } }
        Input("Total price ${index + 1}", item.amount) { value -> items = items.mapIndexed { i, old -> if (i == index) old.copy(amount = value) else old } }
        if (items.size > 1) OutlinedButton({ items = items.filterIndexed { i, _ -> i != index } }) { Text("Remove item ${index + 1}") }
    }
    OutlinedButton({ items = items + ReceiptRow() }, enabled = items.size < 100) { Text("Add receipt item") }
    ConfirmAction("Save revised receipt", "Everyone's item claims will be cleared so they can review the changed receipt.") { vm.runAction {
        GroupApi.call("updateBill", mapOf("tripId" to state.tripId, "billId" to bill.str("id"), "expectedVersion" to bill.num("version"), "title" to title, "currency" to currency, "serviceMinor" to minorValue(service), "items" to items.map { mapOf("id" to it.id, "name" to it.name, "quantity" to it.quantity.toInt(), "totalMinor" to minorValue(it.amount)) }))
        editing = false; vm.announce("Receipt updated. Everyone needs to review their claims again.")
    } }
}

@Composable private fun TripDetailsEditor(state: TripState, vm: TripViewModel) {
    var editing by remember(state.tripId) { mutableStateOf(false) }
    var fields by remember(state.tripId) { mutableStateOf<Map<String, String>?>(null) }
    OutlinedButton({ editing = !editing }) { Text(if (editing) "Cancel trip changes" else "Edit trip details") }
    LaunchedEffect(editing, state.tripId) {
        if (editing) try {
            val trip = FirebaseFirestore.getInstance().document("trips/${state.tripId}").get().await()
            @Suppress("UNCHECKED_CAST") val place = trip.get("destination") as? Map<String, Any?> ?: emptyMap()
            fields = mapOf("title" to trip.getString("title").orEmpty(), "timezone" to trip.getString("timezone").orEmpty(), "name" to (place["name"] as? String ?: "Your destination"), "country" to (place["country"] as? String ?: "Country not set"), "lat" to (place["lat"]?.toString() ?: ""), "lon" to (place["lon"]?.toString() ?: ""), "startDate" to trip.getString("startDate").orEmpty(), "endDate" to trip.getString("endDate").orEmpty())
        } catch (_: Exception) { fields = null; vm.announce("Could not load trip details. Reopen the editor when connected.") }
        else fields = null
    }
    if (editing) fields?.let { values -> GroupCard("Trip details") {
        listOf("title" to "Trip name", "timezone" to "Time zone (such as Asia/Tokyo)", "name" to "Destination", "country" to "Country", "lat" to "Latitude (optional)", "lon" to "Longitude (optional)", "startDate" to "First day (YYYY-MM-DD, optional)", "endDate" to "Last day (YYYY-MM-DD, optional)").forEach { (key, label) -> Input(label, values.getValue(key)) { fields = values + (key to it) } }
        Button({ vm.runAction {
            GroupApi.call("updateTripDetails", mapOf("tripId" to state.tripId, "title" to values.getValue("title"), "timezone" to values.getValue("timezone"), "destination" to mapOf("name" to values.getValue("name"), "country" to values.getValue("country"), "lat" to values.getValue("lat").let { if (it.isBlank()) null else it.toDouble() }, "lon" to values.getValue("lon").let { if (it.isBlank()) null else it.toDouble() }), "startDate" to values.getValue("startDate"), "endDate" to values.getValue("endDate")))
            editing = false; vm.announce("Trip details saved.")
        } }, enabled = !state.busy) { Text("Save trip details") }
    } } ?: Text("Loading trip details…")
}

@Composable fun PeopleScreen(state: TripState, vm: TripViewModel) = GroupColumn {
    val uid = FirebaseAuth.getInstance().currentUser!!.uid; val context = LocalContext.current
    val members = cloudRows("trips/${state.tripId}/members", "active" to true)
    val owner = members.find { it["id"] == uid }?.get("role") == "owner"
    if (owner) TripDetailsEditor(state, vm)
    var name by remember { mutableStateOf(FirebaseAuth.getInstance().currentUser?.displayName.orEmpty()) }
    Input("Your name in this trip", name) { name = it }
    Button({ vm.runAction { GroupApi.call("setMemberName", mapOf("tripId" to state.tripId, "displayName" to name)) } }) { Text("Save name") }
    if (owner) OutlinedButton({ vm.invite() }) { Text("Create invitation") }
    members.forEach { member -> GroupCard(member.str("displayName").ifBlank { "Traveller ${member.str("id").take(5)}" }) {
        Text(member.str("role"))
        if (owner && member["id"] != uid) {
            ConfirmAction("Make organiser", "Transfer trip ownership to this person?") { vm.runAction { GroupApi.call("transferOwnership", mapOf("tripId" to state.tripId, "memberUid" to member.str("id"))) } }
            ConfirmAction("Remove member", "Revoke this member's access to shared trip information?") { vm.runAction { GroupApi.call("removeMember", mapOf("tripId" to state.tripId, "memberUid" to member.str("id"))) } }
        }
    } }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { granted -> if (granted) vm.runAction { TripPush.enable(context); vm.announce("Trip alerts enabled.") } else vm.announce("Push permission declined. The inbox remains available.") }
    Button({ if (android.os.Build.VERSION.SDK_INT >= 33) permission.launch(android.Manifest.permission.POST_NOTIFICATIONS) else vm.runAction { TripPush.enable(context); vm.announce("Trip alerts enabled.") } }) { Text("Enable generic trip alerts") }
    OutlinedButton({ vm.runAction { TripPush.disable(context); vm.announce("Trip alerts turned off.") } }) { Text("Turn off trip alerts") }
    if (owner) ConfirmAction("Close trip", "End everyone's access now and queue cloud cleanup after 24 hours?") { vm.runAction { GroupApi.call("closeTrip", mapOf("tripId" to state.tripId, "confirm" to true)); vm.announce("Trip closed. Open another trip from Trips.") } }
    else ConfirmAction("Leave trip", "Your access to this trip will end.") { vm.runAction { GroupApi.call("leaveTrip", mapOf("tripId" to state.tripId)); vm.announce("You left this trip. Open another from Trips.") } }
    var password by remember { mutableStateOf("") }
    OutlinedTextField(password, { password = it }, label = { Text("Password for account deletion") }, visualTransformation = androidx.compose.ui.text.input.PasswordVisualTransformation())
    ConfirmAction("Delete my account", "Transfer or close all trips you organise first. Deletion revokes cloud access and removes personal records; pseudonymous financial history may remain. This phone's private vault and downloads will be removed.") { vm.runAction {
        val user = FirebaseAuth.getInstance().currentUser!!
        user.reauthenticate(EmailAuthProvider.getCredential(user.email!!, password)).await()
        TripPush.disable(context); GroupApi.call("requestAccountDeletion", mapOf("confirm" to true))
        context.stopService(Intent(context, TripLocationService::class.java)); PrivateVault(context).clear()
        kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { TripDatabase.open(context).let { db -> db.clearAllTables(); db.close() } }; FirebaseAuth.getInstance().signOut(); password = ""; vm.accountDeleted()
    } }
}

@Composable fun InboxScreen(state: TripState) = GroupColumn {
    val uid = FirebaseAuth.getInstance().currentUser!!.uid
    val notifications = cloudRows("users/$uid/notifications", "tripId" to state.tripId)
    Text("Around the trip", style = MaterialTheme.typography.titleLarge)
    val visible = notifications.filter { it["tripId"] == state.tripId && ((it["expiresAt"] as? com.google.firebase.Timestamp)?.toDate()?.time ?: 0) > System.currentTimeMillis() }
    if (visible.isEmpty()) Text("You're all caught up.")
    visible.forEach { notice -> GroupCard("Trip update") { Text(when (notice.str("kind")) { "chat" -> "New group message"; "plan" -> "The itinerary changed"; "photo" -> "A shared trip photo"; "bill" -> "A bill needs attention"; "repayment" -> "A transfer needs review"; else -> "A nearby discovery" }) } }
}
