package com.tripproof.core

object AccountScope {
    fun folder(uid: String): String = java.security.MessageDigest.getInstance("SHA-256").digest(uid.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
}

data class GroupRequest(val name: String, val data: Map<String, Any>, val operationId: String) {
    fun payload(): Map<String, Any> = if (name in setOf("ingestUpload", "nearbyAttractions", "registerDevice", "unregisterDevice", "requestAccountDeletion")) data else data + ("operationId" to operationId)
}
object LocationFreshness {
    fun visible(observedAt: Long, expiresAt: Long, now: Long): Boolean = expiresAt > now && observedAt > now - 60_000 && observedAt <= now + 5_000
}
class NotificationDeduplicator {
    private val seen = LinkedHashSet<String>()
    @Synchronized fun accept(tripId: String, eventId: String, kind: String): Boolean {
        if (!tripId.matches(Regex("[A-Za-z0-9_-]{1,128}")) || !eventId.matches(Regex("[A-Za-z0-9_-]{1,128}")) || kind !in setOf("chat", "plan", "photo", "bill", "repayment", "attraction")) return false
        if (!seen.add("$tripId:$eventId")) return false
        if (seen.size > 1024) seen.remove(seen.first())
        return true
    }
}
