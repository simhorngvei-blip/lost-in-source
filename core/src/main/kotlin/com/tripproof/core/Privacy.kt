package com.tripproof.core

import java.security.MessageDigest
import java.util.concurrent.CancellationException

enum class DataClass { PRIVATE, UNKNOWN, GROUP, PAYER, PLANNING }
enum class Destination { CLOUD_AI, GROUP, PAYER, DIAGNOSTICS }
data class Payload(val body: String, val classification: DataClass, val sources: Set<DataClass> = setOf(classification))
class PrivacyViolation : IllegalArgumentException("This data is not authorised for that destination.")
class LocalAiUnavailable : IllegalStateException("Private AI is unavailable. Your request was not sent to cloud AI.")
class Consent private constructor(internal val fingerprint: String) {
    companion object {
        fun review(payload: Payload, destination: Destination, recipient: String = ""): Consent = Consent(fingerprint(payload, destination, recipient))
    }
}
private fun fingerprint(payload: Payload, destination: Destination, recipient: String): String {
    val fields = listOf(payload.body, payload.classification.name, payload.sources.map { it.name }.sorted().joinToString(","), destination.name, recipient)
    val canonical = fields.joinToString("") { "${it.length}:$it" }
    return MessageDigest.getInstance("SHA-256").digest(canonical.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }
}
class OutboundGateway(private val transport: (Payload) -> Unit) {
    fun send(payload: Payload, destination: Destination, consent: Consent?, recipient: String = "") {
        val labels = payload.sources + payload.classification
        if (DataClass.PRIVATE in labels || DataClass.UNKNOWN in labels || payload.sources.isEmpty()) throw PrivacyViolation()
        val allowed = when (destination) {
            Destination.CLOUD_AI -> payload.classification == DataClass.PLANNING && DataClass.PAYER !in labels
            Destination.GROUP -> payload.classification == DataClass.GROUP && DataClass.PAYER !in labels && recipient.isNotBlank()
            Destination.PAYER -> payload.classification == DataClass.PAYER && recipient.isNotBlank()
            Destination.DIAGNOSTICS -> false // Raw feature payloads are never diagnostics.
        }
        if (!allowed || consent?.fingerprint != fingerprint(payload, destination, recipient)) throw PrivacyViolation()
        transport(payload)
    }
}
class PrivateAssistant(private val local: (String) -> String) {
    fun ask(question: String): String = try {
        local(question)
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        throw LocalAiUnavailable()
    }
}
