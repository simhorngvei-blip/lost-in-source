package com.tripproof.app

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import com.google.firebase.auth.FirebaseAuth
import com.tripproof.core.PlanEntry

@Composable fun SharedChatScreen(state: TripState, vm: TripViewModel) = GroupColumn {
    val messages = cloudRows("trips/${state.tripId}/messages")
    val members = cloudRows("trips/${state.tripId}/members", "active" to true)
    val uid = FirebaseAuth.getInstance().currentUser!!.uid
    val owner = members.find { it["id"] == uid }?.get("role") == "owner"
    var text by remember { mutableStateOf("") }; var approved by remember { mutableStateOf(false) }; var selected by remember { mutableStateOf(setOf<String>()) }
    var context by remember { mutableStateOf<CloudRow?>(null) }; var reviewed by remember { mutableStateOf(false) }; var draft by remember { mutableStateOf(emptyList<PlanEntry>()) }; var saved by remember { mutableStateOf("") }
    Text("The group conversation", style = MaterialTheme.typography.titleLarge)
    messages.filter { it["deleted"] != true }.sortedBy { (it["createdAt"] as? com.google.firebase.Timestamp)?.toDate()?.time ?: 0 }.forEach { message -> GroupCard(members.find { it["id"] == message["authorUid"] }?.str("displayName")?.ifBlank { null } ?: "Traveller ${message.str("authorUid").take(5)}") {
        Text(message.str("text"))
        Text(if (message["allowCloud"] == true) "Author allows selected cloud planning" else "Group only")
        if (owner && message["allowCloud"] == true) Row { Checkbox(message.str("id") in selected, { checked -> selected = if (checked) selected + message.str("id") else selected - message.str("id"); context = null; reviewed = false; draft = emptyList(); saved = "" }); Text("Select for planning") }
        if (message["authorUid"] == uid) OutlinedButton({ vm.runAction { GroupApi.call("retractMessage", mapOf("tripId" to state.tripId, "messageId" to message.str("id"))) } }, enabled = !state.busy) { Text("Retract message and cloud consent") }
    } }
    Input("Message to the group", text) { text = it }
    Row { Checkbox(approved, { approved = it }); Text("Allow this message to be selected for cloud planning") }
    Button({ vm.runAction { GroupApi.call("sendMessage", mapOf("tripId" to state.tripId, "text" to text, "allowCloud" to approved)); text = ""; approved = false } }, enabled = text.isNotBlank() && !state.busy) { Text("Send to group") }
    if (owner) {
        OutlinedButton({ vm.runAction { context = GroupApi.call("preparePlanningContext", mapOf("tripId" to state.tripId, "messageIds" to selected.toList(), "consent" to true)); reviewed = false } }, enabled = selected.isNotEmpty() && selected.size <= 30 && !state.busy) { Text("Review selected cloud context") }
        context?.let { reviewedContext ->
            GroupCard("Review before sending to cloud AI") {
                Text("Only these author-approved messages will go to cloud AI. Do not include private document or payment details. Context expires after ten minutes.")
                Text(reviewedContext.rows("messages").joinToString("\n") { it.str("text") })
                Row { Checkbox(reviewed, { reviewed = it }); Text("I reviewed this context for cloud planning") }
                Button({ vm.runAction {
                    check(reviewedContext.num("expiresAt") > System.currentTimeMillis()) { "Context expired. Select and review again." }
                    draft = vm.reviewedCloudDraft(reviewedContext.rows("messages").joinToString("\n") { it.str("text") }); saved = ""
                } }, enabled = reviewed && !state.busy) { Text("Generate cloud draft") }
            }
            draft.forEachIndexed { index, entry -> GroupCard("Draft activity ${index + 1}") {
                Input("Title", entry.title) { value -> draft = draft.mapIndexed { i, e -> if (i == index) e.copy(title = value) else e }; saved = "" }
                Input("Date (YYYY-MM-DD)", entry.date) { value -> draft = draft.mapIndexed { i, e -> if (i == index) e.copy(date = value) else e }; saved = "" }
                Input("Time (HH:mm)", entry.time) { value -> draft = draft.mapIndexed { i, e -> if (i == index) e.copy(time = value) else e }; saved = "" }
                Input("Place", entry.place) { value -> draft = draft.mapIndexed { i, e -> if (i == index) e.copy(place = value) else e }; saved = "" }
                Input("Notes", entry.notes) { value -> draft = draft.mapIndexed { i, e -> if (i == index) e.copy(notes = value) else e }; saved = "" }
            } }
            if (draft.isNotEmpty()) Button({ vm.runAction {
                saved = GroupApi.call("savePlanDraft", mapOf("tripId" to state.tripId, "contextId" to reviewedContext.str("contextId"), "expectedVersion" to state.version, "entries" to draft.map { mapOf("title" to it.title, "date" to it.date, "time" to it.time, "place" to it.place, "notes" to it.notes) })).str("draftId")
            } }, enabled = !state.busy) { Text("Save reviewed draft") }
            if (saved.isNotEmpty()) Button({ vm.runAction { GroupApi.call("publishDraft", mapOf("tripId" to state.tripId, "draftId" to saved, "expectedVersion" to state.version)); vm.refreshPlan(); saved = ""; draft = emptyList(); context = null; selected = emptySet() } }, enabled = !state.busy) { Text("Publish confirmed itinerary") }
        }
    }
}
