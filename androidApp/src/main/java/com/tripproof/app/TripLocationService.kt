package com.tripproof.app

import android.app.Service
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.os.IBinder
import android.os.Looper
import android.Manifest
import android.content.pm.PackageManager
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.google.android.gms.location.*
import kotlinx.coroutines.*

class TripLocationService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val client by lazy { LocationServices.getFusedLocationProviderClient(this) }
    private var tripId = ""; private var sessionId = ""; private var expiresAt = 0L; private var last = 0L; private var sending = false
    private val callback = object : LocationCallback() {
        override fun onLocationResult(result: LocationResult) {
            val location = result.lastLocation ?: return
            val now = System.currentTimeMillis()
            if (now >= expiresAt) { stopSelf(); return }
            if (sending || now - last < 10_000 || location.accuracy > 100 || sessionId.isEmpty()) return
            last = now; sending = true
            scope.launch {
                try { GroupApi.call("updateLocation", mapOf("tripId" to tripId, "sessionId" to sessionId, "latitude" to location.latitude, "longitude" to location.longitude, "accuracy" to location.accuracy.toDouble(), "observedAt" to location.time)) }
                catch (_: Exception) { /* Freshness gates hide the pin if updates stop. */ }
                finally { sending = false }
            }
        }
    }
    override fun onBind(intent: Intent?): IBinder? = null
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == "stop") { stopSelf(); return START_NOT_STICKY }
        if (tripId.isNotEmpty()) return START_NOT_STICKY
        tripId = intent?.getStringExtra("tripId").orEmpty()
        if (!tripId.matches(Regex("[A-Za-z0-9_-]+")) || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) { stopSelf(); return START_NOT_STICKY }
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("trip-location", "Active location sharing", NotificationManager.IMPORTANCE_LOW))
        val stop = PendingIntent.getService(this, 0, Intent(this, TripLocationService::class.java).setAction("stop"), PendingIntent.FLAG_IMMUTABLE)
        startForeground(2301, NotificationCompat.Builder(this, "trip-location").setSmallIcon(R.drawable.ic_tripproof).setContentTitle("Lost In · Sharing location").setContentText("Shared with your trip for up to one hour.").setOngoing(true).addAction(0, "Stop sharing", stop).build())
        scope.launch {
            try {
                val session = GroupApi.call("startLocationSharing", mapOf("tripId" to tripId, "durationSeconds" to 3600))
                sessionId = session["sessionId"] as String; expiresAt = (session["expiresAt"] as Number).toLong()
                val request = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 10_000).setMinUpdateIntervalMillis(10_000).build()
                client.requestLocationUpdates(request, callback, Looper.getMainLooper())
                delay((expiresAt - System.currentTimeMillis()).coerceAtLeast(0)); stopSelf()
            } catch (_: Exception) { stopSelf() }
        }
        return START_NOT_STICKY
    }
    override fun onTaskRemoved(rootIntent: Intent?) { stopSelf() }
    override fun onDestroy() {
        client.removeLocationUpdates(callback); scope.cancel()
        val trip = tripId
        if (trip.isNotEmpty()) CoroutineScope(Dispatchers.IO).launch { runCatching { GroupApi.call("stopLocationSharing", mapOf("tripId" to trip)) } }
        super.onDestroy()
    }
}
