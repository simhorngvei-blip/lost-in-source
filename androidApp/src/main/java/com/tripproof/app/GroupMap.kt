package com.tripproof.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.platform.LocalContext
import androidx.core.content.ContextCompat
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import com.tripproof.core.LocationFreshness
import kotlinx.coroutines.*
import kotlinx.coroutines.tasks.await
import org.json.JSONObject
import java.net.URL
import java.net.HttpURLConnection

@Composable fun SharedMapScreen(state: TripState, vm: TripViewModel) = GroupColumn {
    val context = LocalContext.current
    val members = cloudRows("trips/${state.tripId}/members", "active" to true)
    var pins by remember { mutableStateOf(emptyList<CloudRow>()) }; var now by remember { mutableStateOf(System.currentTimeMillis()) }; var sights by remember { mutableStateOf(emptyList<CloudRow>()) }; var shareSights by remember { mutableStateOf(false) }
    LaunchedEffect(state.tripId) {
        while (isActive) {
            runCatching { GroupApi.call("getGroupLocations", mapOf("tripId" to state.tripId)) }.onSuccess { pins = it.rows("locations") }
            delay(20_000)
        }
    }
    LaunchedEffect(Unit) { while (isActive) { now = System.currentTimeMillis(); delay(1000) } }
    val permission = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { result ->
        if (result[Manifest.permission.ACCESS_FINE_LOCATION] == true) ContextCompat.startForegroundService(context, Intent(context, TripLocationService::class.java).putExtra("tripId", state.tripId))
        else vm.announce("Precise location permission is needed for group sharing. You can still explore the map.")
    }
    Text("Find your people", style = MaterialTheme.typography.titleLarge)
    Text("Location sharing is optional, visible to active trip members, and expires after one hour. Pins disappear if no fresh update arrives for a minute.")
    Button({ permission.launch(arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION)) }) { Text("Share location for one hour") }
    OutlinedButton({ context.stopService(Intent(context, TripLocationService::class.java)); vm.runAction { GroupApi.call("stopLocationSharing", mapOf("tripId" to state.tripId)); pins = emptyList(); vm.announce("Location sharing stopped.") } }) { Text("Stop sharing") }
    Text("An ongoing phone notification stays visible while sharing. Use its Stop action at any time.")
    val visible = pins.filter { LocationFreshness.visible(it.num("observedAt"), it.num("expiresAt"), now) }
    if (visible.isEmpty()) Text("No fresh group positions.")
    visible.forEach { pin -> GroupCard(members.find { it["id"] == pin["uid"] }?.str("displayName")?.ifBlank { null } ?: "Trip member") {
        Text("Observed ${(now - pin.num("observedAt")).coerceAtLeast(0) / 1000} seconds ago")
        OutlinedButton({ context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.openstreetmap.org/?mlat=${pin["latitude"]}&mlon=${pin["longitude"]}#map=16/${pin["latitude"]}/${pin["longitude"]}"))) }) { Text("View position on OpenStreetMap") }
    } }
    OutlinedButton({ context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://www.openstreetmap.org"))) }) { Text("Open online map") }
    Text("Nearby discovery uses public Wikipedia geosearch. Choosing Find sends your current coordinates to Wikipedia. Coverage varies; this is not Google Places.")
    Button({ vm.runAction {
        check(ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) { "Allow location first to find sights." }
        val position = LocationServices.getFusedLocationProviderClient(context).getCurrentLocation(Priority.PRIORITY_HIGH_ACCURACY, null).await() ?: error("Current position is unavailable.")
        val response = withContext(Dispatchers.IO) {
            val c = URL("https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${position.latitude}%7C${position.longitude}&gsradius=1000&gslimit=20&format=json").openConnection() as HttpURLConnection
            try { c.connectTimeout = 10_000; c.readTimeout = 10_000; c.setRequestProperty("User-Agent", "LostIn/0.1 (travel demo)"); check(c.responseCode == 200); c.inputStream.use { String(readUploadBytes(it, 128 * 1024), Charsets.UTF_8) } } finally { c.disconnect() }
        }
        val list = JSONObject(response).getJSONObject("query").getJSONArray("geosearch")
        sights = (0 until list.length()).map { i -> val p = list.getJSONObject(i); mapOf("name" to p.getString("title"), "id" to p.getLong("pageid"), "distance" to p.getDouble("dist")) }
        vm.announce("${sights.size} nearby Wikipedia places. Location was used only for this search.")
    } }, enabled = !state.busy) { Text("Find sights near me") }
    sights.forEach { sight -> GroupCard(sight.str("name")) {
        Text("${sight.num("distance")} metres · Wikipedia")
        OutlinedButton({ context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://en.wikipedia.org/?curid=${sight["id"]}"))) }) { Text("Read place article") }
        OutlinedButton({ vm.runAction { GroupApi.call("sendMessage", mapOf("tripId" to state.tripId, "text" to "A nearby discovery: ${sight.str("name")}. Wikipedia: https://en.wikipedia.org/?curid=${sight["id"]}", "allowCloud" to false)); vm.announce("Place shared with the group.") } }) { Text("Share this place with the group") }
    } }
    Text("Map data © OpenStreetMap contributors. Place titles and links: Wikipedia. The map requires internet.")
}
