package com.tripproof.app

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.graphics.pdf.PdfRenderer
import android.os.Build
import android.os.Bundle
import android.os.ParcelFileDescriptor
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.core.content.edit
import androidx.core.view.WindowCompat
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.google.android.gms.maps.model.LatLng
import com.google.maps.android.compose.*
import com.tripproof.core.*
import java.io.File
import java.math.BigDecimal
import java.text.DateFormat
import java.util.Date
import java.io.InputStream
import java.io.ByteArrayOutputStream
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class MainActivity : ComponentActivity() {
    private var requestedTrip by mutableStateOf("")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = true
            isAppearanceLightNavigationBars = true
        }
        requestedTrip = intent.getStringExtra("tripId").orEmpty()
        setContent { MaterialTheme { TripProofApp(requestedTrip = requestedTrip) } }
    }
    override fun onNewIntent(intent: android.content.Intent) { super.onNewIntent(intent); setIntent(intent); requestedTrip = intent.getStringExtra("tripId").orEmpty() }
}

@Composable fun TripProofApp(vm: TripViewModel = viewModel(), requestedTrip: String = "") {
    val state by vm.ui.collectAsStateWithLifecycle()
    var page by rememberSaveableString("Plan")
    val shared = state.signedIn && state.tripId.isNotBlank() && !state.tripId.startsWith("local-")
    LaunchedEffect(requestedTrip, state.signedIn) { if (state.signedIn && requestedTrip.matches(Regex("[A-Za-z0-9_-]+"))) vm.openTrip(requestedTrip) }
    Scaffold { insets ->
        Column(Modifier.fillMaxSize().padding(insets).padding(16.dp)) {
            Text(stringResource(R.string.brand_name), style = MaterialTheme.typography.headlineMedium)
            Text(if (state.title.isEmpty()) "Plan together. Keep your trip with you." else state.title, style = MaterialTheme.typography.titleMedium)
            if (!vm.configured) Text("Local development • Firebase not connected", color = MaterialTheme.colorScheme.primary)
            Row(Modifier.horizontalScroll(rememberScrollState()).padding(vertical = 8.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                (if (shared) listOf("Trips", "Plan", "Chat", "Photos", "Readiness", "Private", "Expenses", "Map", "People", "Inbox", "Setup") else listOf("Trips", "Plan", "Chat", "Private", "Expenses", "Map", "Setup")).forEach { name ->
                    FilterChip(selected = page == name, onClick = { page = name }, label = { Text(name) })
                }
            }
            if (state.busy) LinearProgressIndicator(Modifier.fillMaxWidth())
            Surface(color = MaterialTheme.colorScheme.surfaceContainer, shape = MaterialTheme.shapes.small) {
                Text(state.status, Modifier.padding(10.dp), style = MaterialTheme.typography.bodySmall)
            }
            Box(Modifier.weight(1f).padding(top = 12.dp)) {
                when (page) {
                    "Trips" -> TripsScreen(state, vm)
                    "Plan" -> PlanScreen(state, vm)
                    "Chat" -> if (shared) SharedChatScreen(state, vm) else ChatScreen(state, vm)
                    "Private" -> key(localAccountId()) { PrivateScreen(state, vm) }
                    "Expenses" -> if (shared) SharedMoneyScreen(state, vm) else ExpensesScreen(vm)
                    "Map" -> if (shared) SharedMapScreen(state, vm) else MapScreen(vm)
                    "Photos" -> if (shared) PhotosScreen(state, vm) else Text("Open a shared trip from Trips.")
                    "Readiness" -> if (shared) ReadinessScreen(state, vm) else Text("Open a shared trip from Trips.")
                    "People" -> if (shared) PeopleScreen(state, vm) else Text("Open a shared trip from Trips.")
                    "Inbox" -> if (shared) InboxScreen(state) else Text("Open a shared trip from Trips.")
                    else -> SetupScreen(state, vm)
                }
            }
        }
    }
}

@Composable private fun rememberSaveableString(initial: String): MutableState<String> = androidx.compose.runtime.saveable.rememberSaveable { mutableStateOf(initial) }
@Composable private fun Scrolling(content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp), content = content)
}
@Composable private fun PlanScreen(state: TripState, vm: TripViewModel) = Scrolling {
    if (state.tripId.isEmpty()) {
        Text("Start with a local sample to test the itinerary without an account.")
        Button(onClick = { vm.sample() }) { Text("Open local sample") }
    } else {
        Text("Confirmed itinerary • version ${state.version}", style = MaterialTheme.typography.titleLarge)
        if (state.savedAt > 0) Text("Downloaded ${DateFormat.getDateTimeInstance().format(Date(state.savedAt))}", style = MaterialTheme.typography.labelMedium)
        state.entries.forEach { entry -> EntryCard(entry) }
        Button(onClick = { vm.downloadPlan() }, enabled = !state.busy && state.entries.isNotEmpty()) { Text("Download itinerary") }
        var manual by remember { mutableStateOf("") }
        OutlinedTextField(manual, { manual = it }, label = { Text("Draft activities, one per line") }, modifier = Modifier.fillMaxWidth())
        OutlinedButton(onClick = { vm.useManualDraft(manual) }, enabled = manual.isNotBlank() && !state.busy) { Text("Prepare manual draft") }
        if (state.draft.isNotEmpty()) {
            Text("Review draft", style = MaterialTheme.typography.titleLarge)
            state.draft.forEachIndexed { index, entry ->
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedTextField(entry.title, { vm.editDraft(index, entry.copy(title = it)) }, label = { Text("Activity") })
                        OutlinedTextField(entry.date, { vm.editDraft(index, entry.copy(date = it)) }, label = { Text("Date YYYY-MM-DD") })
                        OutlinedTextField(entry.time, { vm.editDraft(index, entry.copy(time = it)) }, label = { Text("Time HH:mm") })
                        OutlinedTextField(entry.place, { vm.editDraft(index, entry.copy(place = it)) }, label = { Text("Place") })
                    }
                }
            }
            Button(onClick = { vm.confirmDraft() }, enabled = !state.busy) { Text("Confirm reviewed itinerary") }
        }
    }
}
@Composable private fun EntryCard(entry: PlanEntry) {
    Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(14.dp)) {
        Text("${entry.date}  ${entry.time}", style = MaterialTheme.typography.labelLarge)
        Text(entry.title, style = MaterialTheme.typography.titleMedium)
        if (entry.place.isNotEmpty()) Text(entry.place)
        if (entry.notes.isNotEmpty()) Text(entry.notes, style = MaterialTheme.typography.bodySmall)
    } }
}
@Composable private fun ChatScreen(state: TripState, vm: TripViewModel) = Scrolling {
    Text("Group discussion", style = MaterialTheme.typography.titleLarge)
    if (state.tripId.startsWith("local-")) Text("Sample-session messages stay here and are not delivered to friends.")
    state.messages.forEach { line -> Card(Modifier.fillMaxWidth()) { Column(Modifier.padding(12.dp)) { Text(line.author, style = MaterialTheme.typography.labelMedium); Text(line.text) } } }
    var message by remember { mutableStateOf("") }
    OutlinedTextField(message, { message = it }, label = { Text("Message your trip group") }, modifier = Modifier.fillMaxWidth())
    Button(onClick = { vm.sendMessage(message); message = "" }, enabled = state.tripId.isNotBlank() && message.isNotBlank() && !state.busy) { Text("Send message") }
    HorizontalDivider()
    Text("Cloud planning", style = MaterialTheme.typography.titleLarge)
    Text("Enter only the planning facts you want sent to cloud AI. Private documents, local questions and payment evidence are excluded.")
    var facts by remember { mutableStateOf("") }; var reviewed by remember { mutableStateOf(false) }
    OutlinedTextField(facts, { facts = it; reviewed = false }, label = { Text("Reviewed dates, interests, budget and group decisions") }, modifier = Modifier.fillMaxWidth(), minLines = 3)
    Row { Checkbox(reviewed, { reviewed = it }); Text("I reviewed this exact text for cloud AI.", Modifier.padding(top = 12.dp)) }
    Button(onClick = { vm.generateDraft(facts) }, enabled = vm.configured && reviewed && facts.isNotBlank() && !state.busy) { Text("Ask AI for an itinerary draft") }
    Text("AI creates a suggestion. Review it in Plan before confirming.", style = MaterialTheme.typography.bodySmall)
}
@Composable private fun PrivateScreen(state: TripState, vm: TripViewModel) {
    val context = LocalContext.current
    var preview by remember { mutableStateOf(false) }
    var question by remember { mutableStateOf("") }
    var answer by remember { mutableStateOf("") }
    var privateText by remember { mutableStateOf("") }
    val vaultIndex = "last-id-${AccountScope.folder(localAccountId())}"
    var vaultId by remember { mutableStateOf(context.getSharedPreferences("vault-index", Context.MODE_PRIVATE).getString(vaultIndex, "").orEmpty()) }
    val picker = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
        if (uri != null) vm.runAction {
            val bytes = withContext(Dispatchers.IO) { context.contentResolver.openInputStream(uri)?.use { readBounded(it) } ?: error("Unreadable file") }
            val vault = PrivateVault(context); vaultId = withContext(Dispatchers.IO) { vault.save(bytes) }
            context.getSharedPreferences("vault-index", Context.MODE_PRIVATE).edit { putString(vaultIndex, vaultId) }
            privateText = withContext(Dispatchers.IO) { extractPdfText(context, bytes) }
            answer = "Document encrypted locally. ${if (privateText.isEmpty()) "No extractable text; scanned document reading needs device testing." else "First pages are ready for local questions."}"
        }
    }
    Scrolling {
        Text("Private assistant", style = MaterialTheme.typography.titleLarge)
        Text("Strict on-device inference. If unavailable, the request stops; it is not retried in cloud AI.")
        Row { Checkbox(preview, { preview = it }); Text("Use preview model (requires AICore enrollment)", Modifier.padding(top = 10.dp)) }
        OutlinedButton({ vm.localStatus(preview) }, enabled = vm.configured && !state.busy) { Text("Check local model") }
        OutlinedButton({ vm.downloadModel(preview) }, enabled = vm.configured && !state.busy) { Text("Download local model") }
        Button({ picker.launch(arrayOf("application/pdf")) }) { Text("Import a private PDF") }
        if (vaultId.isNotBlank()) {
            Text("An encrypted document is stored on this phone.")
            OutlinedButton({ vm.runAction { privateText = withContext(Dispatchers.IO) { extractPdfText(context, PrivateVault(context).load(vaultId)) }; answer = "Document opened locally." } }) { Text("Open stored document locally") }
            TextButton({ PrivateVault(context).delete(vaultId); vaultId = ""; privateText = ""; answer = ""; context.getSharedPreferences("vault-index", Context.MODE_PRIVATE).edit { remove(vaultIndex) } }) { Text("Delete private document") }
        }
        OutlinedTextField(question, { question = it }, label = { Text("Ask about your saved trip or document") }, modifier = Modifier.fillMaxWidth())
        Button({ vm.askPrivate(question, privateText.ifEmpty { encodePlan(state.entries) }, preview) { answer = it } }, enabled = vm.configured && question.isNotBlank() && !state.busy) { Text("Ask on this phone") }
        if (answer.isNotEmpty()) Text(answer)
        Text("Readiness checklist", style = MaterialTheme.typography.titleMedium)
        listOf("Travel documents reviewed", "Tickets saved", "Accommodation details saved").forEach { label ->
            var checked by remember { mutableStateOf(false) }; Row { Checkbox(checked, { checked = it }); Text(label, Modifier.padding(top = 12.dp)) }
        }
        Text("These ticks stay private. Use the Readiness tab in a shared trip to release only your chosen status.", style = MaterialTheme.typography.bodySmall)
    }
}

private data class EditableBillItem(val name: String = "", val amount: String = "", val alice: Boolean = true, val bob: Boolean = false)
@Composable private fun ExpensesScreen(vm: TripViewModel) {
    val context = LocalContext.current
    var rows by remember { mutableStateOf(listOf(EditableBillItem())) }; var service by remember { mutableStateOf("0") }
    var result by remember { mutableStateOf("") }; var receipt by remember { mutableStateOf("") }
    val photo = rememberLauncherForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri ->
        if (uri != null) vm.runAction {
            val bytes = withContext(Dispatchers.IO) { context.contentResolver.openInputStream(uri)?.use { readBounded(it) } ?: error("No photo") }
            require(bytes.size <= 8 * 1024 * 1024)
            val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options)
            options.inSampleSize = maxOf(1, maxOf(options.outWidth, options.outHeight) / 1200); options.inJustDecodeBounds = false
            val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options) ?: error("Unreadable image")
            vm.readReceipt(bitmap, false) { receipt = it }
        }
    }
    Scrolling {
        Text("Bill split calculator", style = MaterialTheme.typography.titleLarge)
        Text("Local calculation preview: Alice and Bob are sample participants. All amounts are MYR; no payments are made here.")
        OutlinedButton({ photo.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, enabled = vm.configured) { Text("Read receipt on this phone") }
        if (receipt.isNotEmpty()) { Text("Unconfirmed receipt reading — review before entering items"); Text(receipt) }
        rows.forEachIndexed { index, row ->
            Card { Column(Modifier.padding(12.dp)) {
                OutlinedTextField(row.name, { value -> rows = rows.mapIndexed { i, old -> if (i == index) old.copy(name = value) else old } }, label = { Text("Item ${index + 1}") })
                OutlinedTextField(row.amount, { value -> rows = rows.mapIndexed { i, old -> if (i == index) old.copy(amount = value) else old } }, label = { Text("Price MYR") })
                Row {
                    Checkbox(row.alice, { value -> rows = rows.mapIndexed { i, old -> if (i == index) old.copy(alice = value) else old } }); Text("Alice", Modifier.padding(top = 12.dp))
                    Checkbox(row.bob, { value -> rows = rows.mapIndexed { i, old -> if (i == index) old.copy(bob = value) else old } }); Text("Bob", Modifier.padding(top = 12.dp))
                }
            } }
        }
        OutlinedButton({ rows = rows + EditableBillItem() }) { Text("Add item") }
        OutlinedTextField(service, { service = it }, label = { Text("Service charge / tax MYR") })
        Button({
            result = try {
                fun minor(text: String) = BigDecimal(text.trim()).movePointRight(2).longValueExact()
                val items = rows.mapIndexed { i, row -> BillItem("item-$i", minor(row.amount), buildMap { if (row.alice) put("Alice", 1); if (row.bob) put("Bob", 1) }) }
                ExpenseSplitter.split(items, minor(service)).entries.joinToString("\n") { (name, amount) -> "$name owes MYR ${BigDecimal.valueOf(amount, 2)}" }
            } catch (_: Exception) { "Check prices, decimal places and who claimed each item." }
        }) { Text("Calculate exact shares") }
        if (result.isNotEmpty()) Text(result)
        Text("Group claims, repayment evidence and payer confirmation require the connected backend milestone.", style = MaterialTheme.typography.bodySmall)
    }
}

private fun readBounded(input: InputStream): ByteArray {
    val output = ByteArrayOutputStream()
    val buffer = ByteArray(8192)
    while (true) {
        val count = input.read(buffer)
        if (count < 0) break
        require(output.size() + count <= 8 * 1024 * 1024) { "Choose a file smaller than 8 MB." }
        output.write(buffer, 0, count)
    }
    return output.toByteArray()
}

@Composable private fun MapScreen(vm: TripViewModel) {
    val context = LocalContext.current; var position by remember { mutableStateOf<LatLng?>(null) }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) {
        if (ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED ||
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
            try {
                LocationServices.getFusedLocationProviderClient(context).getCurrentLocation(Priority.PRIORITY_BALANCED_POWER_ACCURACY, null)
                    .addOnSuccessListener { location -> if (location != null) position = LatLng(location.latitude, location.longitude) }
                    .addOnFailureListener { vm.announce("Current position unavailable. Try again when location services are ready.") }
            } catch (_: SecurityException) { vm.announce("Location permission changed. Allow it again to show your position.") }
        } else vm.announce("Location permission declined; you can still view the map.")
    }
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text("Online trip map", style = MaterialTheme.typography.titleLarge)
        Text("Group location sessions and attraction alerts are not connected in this preview.")
        if (BuildConfig.HAS_MAPS_KEY) {
            GoogleMap(Modifier.fillMaxWidth().weight(1f)) {
                position?.let { Marker(state = rememberUpdatedMarkerState(position = it), title = "Your current position") }
            }
            Button({ permission.launch(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION)) }) { Text("Show my position once") }
        } else Text("Add a restricted Google Maps key in local.properties, then rebuild. The itinerary and private tools do not need a map connection.")
    }
}
@Composable private fun SetupScreen(state: TripState, vm: TripViewModel) = Scrolling {
    Text("Connection setup", style = MaterialTheme.typography.titleLarge)
    Text(if (vm.configured) "Firebase configuration found." else "Firebase is not configured. Add your Android google-services.json and rebuild; follow README.md.")
    var email by remember { mutableStateOf("") }; var password by remember { mutableStateOf("") }
    if (!state.signedIn) {
        OutlinedTextField(email, { email = it }, label = { Text("Email") })
        OutlinedTextField(password, { password = it }, label = { Text("Password") }, visualTransformation = PasswordVisualTransformation())
        Button({ vm.signIn(email, password, false) }, enabled = vm.configured && !state.busy) { Text("Sign in") }
        OutlinedButton({ vm.signIn(email, password, true) }, enabled = vm.configured && !state.busy) { Text("Create test account") }
    }
    var title by remember { mutableStateOf("") }; var code by remember { mutableStateOf("") }
    OutlinedTextField(title, { title = it }, label = { Text("New trip name") })
    Button({ vm.createTrip(title) }, enabled = state.signedIn && title.isNotBlank() && !state.busy) { Text("Create group trip") }
    OutlinedTextField(code, { code = it }, label = { Text("Invitation code") })
    OutlinedButton({ vm.join(code) }, enabled = state.signedIn && code.isNotBlank() && !state.busy) { Text("Join trip") }
    OutlinedButton({ vm.invite() }, enabled = state.signedIn && state.tripId.isNotBlank() && !state.tripId.startsWith("local-") && !state.busy) { Text("Create invitation") }
    Text("Email/password is the first development sign-in path. Google sign-in and production attestation still need project setup.")
}

private fun extractPdfText(context: Context, bytes: ByteArray): String {
    if (Build.VERSION.SDK_INT < 35) return ""
    val temporary = File.createTempFile("document-", ".pdf", context.noBackupFilesDir)
    try {
        temporary.writeBytes(bytes)
        ParcelFileDescriptor.open(temporary, ParcelFileDescriptor.MODE_READ_ONLY).use { descriptor ->
            PdfRenderer(descriptor).use { pdf ->
                return (0 until minOf(3, pdf.pageCount)).joinToString("\n") { page -> pdf.openPage(page).use { it.textContents.joinToString("\n") { block -> block.text } } }.take(10000)
            }
        }
    } finally { temporary.delete() }
}
