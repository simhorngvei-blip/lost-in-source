package com.tripproof.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.Manifest
import android.content.pm.PackageManager
import androidx.core.content.ContextCompat
import androidx.core.app.NotificationCompat
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import com.tripproof.core.NotificationDeduplicator
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import java.util.UUID

object TripPush {
    private fun prefs(context: Context) = context.getSharedPreferences("trip-push", Context.MODE_PRIVATE)
    private fun device(context: Context): String = prefs(context).getString("device", null) ?: UUID.randomUUID().toString().also { prefs(context).edit().putString("device", it).apply() }
    fun enabled(context: Context) = prefs(context).getString("enabledFor", null) == FirebaseAuth.getInstance().currentUser?.uid && FirebaseAuth.getInstance().currentUser != null
    suspend fun enable(context: Context) {
        val uid = FirebaseAuth.getInstance().currentUser?.uid ?: error("Sign in first.")
        val messaging = FirebaseMessaging.getInstance(); messaging.isAutoInitEnabled = true
        val token = messaging.token.await()
        GroupApi.call("registerDevice", mapOf("deviceId" to device(context), "token" to token))
        prefs(context).edit().putString("enabledFor", uid).apply()
    }
    suspend fun disable(context: Context) {
        if (enabled(context)) {
            GroupApi.call("unregisterDevice", mapOf("deviceId" to device(context)))
            FirebaseMessaging.getInstance().deleteToken().await()
        }
        prefs(context).edit().remove("enabledFor").remove("seen").apply()
        FirebaseMessaging.getInstance().isAutoInitEnabled = false
        context.getSystemService(NotificationManager::class.java).cancelAll()
    }
    suspend fun refresh(context: Context, token: String) {
        if (enabled(context)) GroupApi.call("registerDevice", mapOf("deviceId" to device(context), "token" to token))
    }
    fun show(context: Context, data: Map<String, String>) {
        if (!enabled(context)) return
        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return
        val tripId = data["tripId"].orEmpty(); val eventId = data["eventId"].orEmpty(); val kind = data["kind"].orEmpty()
        if (!NotificationDeduplicator().accept(tripId, eventId, kind)) return
        val tag = "$tripId:$eventId"; val seen = prefs(context).getStringSet("seen", emptySet()).orEmpty().toMutableSet()
        if (!seen.add(tag)) return
        prefs(context).edit().putStringSet("seen", seen.takeLastBounded()).apply()
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(NotificationChannel("trip-updates", "Trip updates", NotificationManager.IMPORTANCE_DEFAULT))
        val intent = Intent(context, MainActivity::class.java).putExtra("tripId", tripId).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
        val pending = PendingIntent.getActivity(context, tag.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
        manager.notify(tag, 0, NotificationCompat.Builder(context, "trip-updates").setSmallIcon(com.tripproof.app.R.drawable.ic_tripproof).setContentTitle("Lost In · Trip update").setContentText("Open Lost In to review your trip update.").setContentIntent(pending).setAutoCancel(true).build())
    }
    private fun Set<String>.takeLastBounded() = toList().takeLast(512).toSet()
}
class TripMessagingService : FirebaseMessagingService() {
    private val work = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    override fun onNewToken(token: String) { work.launch { runCatching { TripPush.refresh(applicationContext, token) } } }
    override fun onMessageReceived(message: RemoteMessage) { TripPush.show(this, message.data) }
}
