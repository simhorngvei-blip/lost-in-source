package com.tripproof.app

import android.graphics.Bitmap
import android.graphics.Color
import android.util.Base64
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.google.firebase.auth.FirebaseAuth
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.tasks.await
import org.junit.Assert.*
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.ByteArrayOutputStream
import java.util.UUID

/** Explicitly opt-in: creates only synthetic accounts/trips on the free live API. */
@RunWith(AndroidJUnit4::class)
class ConnectedGroupTest {
    @Test fun signOutInterruptedSyntheticAccount() = runBlocking {
        val expected = InstrumentationRegistry.getArguments().getString("cleanupUid")
        assumeTrue(!expected.isNullOrBlank())
        val user = FirebaseAuth.getInstance().currentUser ?: return@runBlocking
        check(user.uid == expected && Regex("native-host-[a-f0-9-]{36}@example\\.test").matches(user.email.orEmpty()))
        FirebaseAuth.getInstance().signOut()
    }
    private suspend fun call(name: String, data: Map<String, Any>): Map<String, Any?> {
        android.util.Log.i("LostInAcceptance", "Starting $name")
        return kotlinx.coroutines.withTimeout(150_000) { GroupApi.call(name, data) }.also { android.util.Log.i("LostInAcceptance", "Completed $name") }
    }
    @Test fun twoAccountsUseLiveAuthAttestationMediaMoneyAndRevokedAccess() = runBlocking {
        assumeTrue(InstrumentationRegistry.getArguments().getString("live") == "true")
        val auth = FirebaseAuth.getInstance()
        com.google.firebase.appcheck.FirebaseAppCheck.getInstance().getAppCheckToken(false).await()
        InstrumentationRegistry.getArguments().getString("resetUid")?.let { expected ->
            val previous = auth.currentUser
            check(previous == null || (previous.uid == expected && Regex("native-(host|friend|third)-[a-f0-9-]{36}@example\\.test").matches(previous.email.orEmpty())))
            auth.signOut(); kotlinx.coroutines.delay(1500)
        }
        check(auth.currentUser == null) { "Use a clean test emulator; do not replace an existing signed-in account." }
        val stamp = UUID.randomUUID().toString(); val password = UUID.randomUUID().toString() + "Aa9!"
        val hostEmail = "native-host-$stamp@example.test"; val friendEmail = "native-friend-$stamp@example.test"; val thirdEmail = "native-third-$stamp@example.test"
        auth.createUserWithEmailAndPassword(hostEmail, password).await(); val host = auth.currentUser!!.uid
        android.util.Log.i("LostInAcceptance", "Synthetic host created; obtaining ID token")
        val hostToken = kotlinx.coroutines.withTimeout(30_000) { auth.currentUser!!.getIdToken(false).await().token!! }
        android.util.Log.i("LostInAcceptance", "ID token available")
        val tripId = call("createTrip", mapOf("title" to "Synthetic Android acceptance $stamp", "timezone" to "Asia/Kuala_Lumpur")).str("tripId")
        val invite = call("createInvitation", mapOf("tripId" to tripId)).str("code")
        val invitationAt = android.os.SystemClock.elapsedRealtime()
        auth.createUserWithEmailAndPassword(friendEmail, password).await(); val friend = auth.currentUser!!.uid
        call("redeemInvitation", mapOf("code" to invite))
        call("sendMessage", mapOf("tripId" to tripId, "text" to "Museum tomorrow at 09:00?", "allowCloud" to true))
        call("setReadiness", mapOf("tripId" to tripId, "status" to "ready"))
        if (InstrumentationRegistry.getArguments().getString("push") == "true") {
            val context = InstrumentationRegistry.getInstrumentation().targetContext
            TripPush.enable(context)
            val attestation = com.google.firebase.appcheck.FirebaseAppCheck.getInstance().getAppCheckToken(false).await().token
            val connection = java.net.URL("${BuildConfig.BACKEND_BASE_URL}/sendMessage").openConnection() as java.net.HttpURLConnection
            try {
                connection.requestMethod = "POST"; connection.doOutput = true; connection.connectTimeout = 30_000; connection.readTimeout = 120_000
                connection.setRequestProperty("Content-Type", "application/json"); connection.setRequestProperty("Authorization", "Bearer $hostToken"); connection.setRequestProperty("X-Firebase-AppCheck", attestation)
                connection.outputStream.use { it.write(org.json.JSONObject(mapOf("data" to mapOf("tripId" to tripId, "operationId" to UUID.randomUUID().toString(), "text" to "Synthetic private notification canary", "allowCloud" to false))).toString().toByteArray()) }
                assertEquals(200, connection.responseCode)
            } finally { connection.disconnect() }
            val manager = context.getSystemService(android.app.NotificationManager::class.java)
            val deadline = System.currentTimeMillis() + 60_000
            while (manager.activeNotifications.none { it.tag?.startsWith("$tripId:") == true } && System.currentTimeMillis() < deadline) kotlinx.coroutines.delay(1000)
            val notice = manager.activeNotifications.firstOrNull { it.tag?.startsWith("$tripId:") == true }
            assertNotNull("Live FCM message must reach the signed-in test traveller", notice)
            assertEquals("Open Lost In to review your trip update.", notice!!.notification.extras.getCharSequence(android.app.Notification.EXTRA_TEXT).toString())
            TripPush.disable(context)
        }
        val bitmap = Bitmap.createBitmap(4, 4, Bitmap.Config.ARGB_8888).apply { eraseColor(Color.BLUE) }
        val bytes = ByteArrayOutputStream().use { out -> bitmap.compress(Bitmap.CompressFormat.PNG, 100, out); out.toByteArray() }; bitmap.recycle()
        val photo = call("reserveUpload", mapOf("tripId" to tripId, "purpose" to "photo", "contentType" to "image/png", "day" to "2026-12-01", "activity" to "Acceptance", "caption" to "Synthetic pixels")).str("uploadId")
        val ingested = call("ingestUpload", mapOf("tripId" to tripId, "uploadId" to photo, "bytesBase64" to Base64.encodeToString(bytes, Base64.NO_WRAP)))
        assertEquals("ready", ingested["status"])
        auth.signInWithEmailAndPassword(hostEmail, password).await()
        call("publishPlan", mapOf("tripId" to tripId, "expectedVersion" to 0, "entries" to listOf(mapOf("title" to "Museum", "date" to "2026-12-01", "time" to "09:00", "place" to "City", "notes" to "Synthetic acceptance"))))
        assertTrue(GroupApi.media(tripId, photo).isNotEmpty())
        val bill = call("createBill", mapOf("tripId" to tripId, "title" to "Synthetic coffee", "currency" to "MYR", "serviceMinor" to 0, "items" to listOf(mapOf("id" to "coffee", "name" to "Coffee", "quantity" to 1, "totalMinor" to 500)))).str("billId")
        auth.signInWithEmailAndPassword(friendEmail, password).await()
        val snapshot = call("getTripSnapshot", mapOf("tripId" to tripId)); assertEquals(1, snapshot.num("version").toInt()); assertEquals("Museum", snapshot.rows("entries")[0]["title"])
        call("claimBillItems", mapOf("tripId" to tripId, "billId" to bill, "expectedVersion" to 1, "quantities" to mapOf("coffee" to 1)))
        auth.signInWithEmailAndPassword(hostEmail, password).await(); call("finaliseBill", mapOf("tripId" to tripId, "billId" to bill, "expectedVersion" to 2))
        auth.signInWithEmailAndPassword(friendEmail, password).await()
        val proof = call("reserveUpload", mapOf("tripId" to tripId, "billId" to bill, "purpose" to "repayment", "contentType" to "image/png")).str("uploadId")
        call("ingestUpload", mapOf("tripId" to tripId, "uploadId" to proof, "bytesBase64" to Base64.encodeToString(bytes, Base64.NO_WRAP)))
        val repayment = call("submitRepayment", mapOf("tripId" to tripId, "billId" to bill, "uploadId" to proof, "amountMinor" to 500)).str("repaymentId")
        assertTrue(GroupApi.media(tripId, proof).isNotEmpty())
        auth.signInWithEmailAndPassword(hostEmail, password).await(); assertTrue(GroupApi.media(tripId, proof).isNotEmpty())
        call("confirmRepayment", mapOf("tripId" to tripId, "billId" to bill, "repaymentId" to repayment, "accept" to true))
        kotlinx.coroutines.delay(maxOf(0L, 61_000 - (android.os.SystemClock.elapsedRealtime() - invitationAt)))
        val thirdInvite = call("createInvitation", mapOf("tripId" to tripId)).str("code")
        auth.createUserWithEmailAndPassword(thirdEmail, password).await()
        call("redeemInvitation", mapOf("code" to thirdInvite))
        var denied = false; try { GroupApi.media(tripId, proof) } catch (_: Exception) { denied = true }; assertTrue("Other trip members must not read repayment proofs", denied)
        call("requestAccountDeletion", mapOf("confirm" to true))
        auth.signInWithEmailAndPassword(hostEmail, password).await(); call("removeMember", mapOf("tripId" to tripId, "memberUid" to friend))
        auth.signInWithEmailAndPassword(friendEmail, password).await()
        denied = false; try { GroupApi.media(tripId, photo) } catch (_: Exception) { denied = true }; assertTrue("Revoked member must lose media access", denied)
        call("requestAccountDeletion", mapOf("confirm" to true))
        auth.signInWithEmailAndPassword(hostEmail, password).await(); assertEquals(host, auth.currentUser!!.uid)
        call("closeTrip", mapOf("tripId" to tripId, "confirm" to true)); call("requestAccountDeletion", mapOf("confirm" to true)); auth.signOut()
    }
}
