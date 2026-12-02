package com.tripproof.app

import android.content.Context
import android.net.Uri
import android.util.Base64
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.functions.FirebaseFunctions
import com.google.firebase.functions.FirebaseFunctionsException
import com.tripproof.core.GroupRequest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL
import java.util.UUID

object GroupApi {
    suspend fun call(name: String, data: Map<String, Any> = emptyMap()): Map<String, Any?> {
        check(FirebaseAuth.getInstance().currentUser != null) { "Sign in to continue." }
        val request = GroupRequest(name, data, UUID.randomUUID().toString()).payload()
        val endpoint = BuildConfig.BACKEND_BASE_URL.ifBlank { "asia-southeast1" }
        val callable = FirebaseFunctions.getInstance(endpoint).getHttpsCallable(name).withTimeout(120, java.util.concurrent.TimeUnit.SECONDS)
        val result = try { callable.call(request).await() } catch (e: FirebaseFunctionsException) {
            if (e.code !in setOf(FirebaseFunctionsException.Code.UNAVAILABLE, FirebaseFunctionsException.Code.DEADLINE_EXCEEDED)) throw e
            delay(1500); callable.call(request).await()
        }
        @Suppress("UNCHECKED_CAST")
        return result.data as? Map<String, Any?> ?: error("Unexpected server response.")
    }
    suspend fun upload(context: Context, uri: Uri, fields: Map<String, Any>): String {
        val type = context.contentResolver.getType(uri) ?: error("This file type is unavailable.")
        require(type in setOf("image/jpeg", "image/png", "image/webp", "application/pdf")) { "Choose an image or PDF." }
        require(fields["purpose"] != "photo" || type != "application/pdf") { "Choose a trip photo." }
        val limit = (if (fields["purpose"] == "photo") 8 else 5) * 1024 * 1024
        val bytes = withContext(Dispatchers.IO) { context.contentResolver.openInputStream(uri)?.use { readUploadBytes(it, limit) } ?: error("Could not read the selected file.") }
        require(bytes.isNotEmpty() && bytes.size <= limit) { "File exceeds the upload limit." }
        val ticket = call("reserveUpload", fields + ("contentType" to type))
        val id = ticket["uploadId"] as String
        val response = call("ingestUpload", mapOf("tripId" to fields.getValue("tripId"), "uploadId" to id, "bytesBase64" to Base64.encodeToString(bytes, Base64.NO_WRAP)))
        check(response["status"] == "ready") { "Upload is processing. Refresh shortly." }
        return id
    }
    suspend fun media(tripId: String, uploadId: String): ByteArray {
        require(tripId.matches(Regex("[A-Za-z0-9_-]+")) && uploadId.matches(Regex("[A-Za-z0-9_-]+")))
        check(BuildConfig.BACKEND_BASE_URL.startsWith("https://")) { "Online media origin is not configured." }
        val token = FirebaseAuth.getInstance().currentUser?.getIdToken(false)?.await()?.token ?: error("Sign in first.")
        val attestation = FirebaseAppCheck.getInstance().getAppCheckToken(false).await().token
        return withContext(Dispatchers.IO) {
            val connection = URL("${BuildConfig.BACKEND_BASE_URL}/media/$tripId/$uploadId").openConnection() as HttpURLConnection
            try {
                connection.connectTimeout = 30_000; connection.readTimeout = 120_000; connection.instanceFollowRedirects = false; connection.useCaches = false
                connection.setRequestProperty("Authorization", "Bearer $token"); connection.setRequestProperty("X-Firebase-AppCheck", attestation)
                check(connection.responseCode == 200) { "File unavailable or trip access changed." }
                connection.inputStream.use { stream -> readUploadBytes(stream, 8 * 1024 * 1024) }
            } finally { connection.disconnect() }
        }
    }
}
internal fun readUploadBytes(input: java.io.InputStream, limit: Int): ByteArray {
    val out = java.io.ByteArrayOutputStream(); val buffer = ByteArray(8192)
    while (true) { val count = input.read(buffer); if (count < 0) break; require(out.size() + count <= limit) { "File exceeds the upload limit." }; out.write(buffer, 0, count) }
    return out.toByteArray()
}
