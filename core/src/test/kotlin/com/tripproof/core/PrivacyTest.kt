package com.tripproof.core

import org.junit.Assert.*
import org.junit.Test

class PrivacyTest {
    private val outputs = mutableListOf<String>()
    private val gateway = OutboundGateway { outputs.add(it.body) }

    @Test fun `private document is blocked before cloud transport`() {
        val payload = Payload("PASSPORT-CANARY-938", DataClass.PRIVATE)
        assertThrows(PrivacyViolation::class.java) { gateway.send(payload, Destination.CLOUD_AI, null) }
        assertTrue(outputs.isEmpty())
    }

    @Test fun `unclassified text cannot escape through shared sync`() {
        val payload = Payload("unexpected source", DataClass.UNKNOWN)
        assertThrows(PrivacyViolation::class.java) { gateway.send(payload, Destination.GROUP, Consent.review(payload, Destination.GROUP, "trip-a"), "trip-a") }
        assertTrue(outputs.isEmpty())
    }

    @Test fun `reviewed planning facts actually reach cloud transport`() {
        val payload = Payload("Three days; museums; budget MYR 600", DataClass.PLANNING)
        gateway.send(payload, Destination.CLOUD_AI, Consent.review(payload, Destination.CLOUD_AI))
        assertEquals(listOf("Three days; museums; budget MYR 600"), outputs)
    }

    @Test fun `changing an approved payload invalidates consent`() {
        val original = Payload("Museums", DataClass.PLANNING)
        val consent = Consent.review(original, Destination.CLOUD_AI)
        assertThrows(PrivacyViolation::class.java) { gateway.send(original.copy(body = "Museums and BOOKING-SECRET"), Destination.CLOUD_AI, consent) }
        assertTrue(outputs.isEmpty())
    }

    @Test fun `private derived summary stays blocked despite planning label`() {
        val summary = Payload("Summary of passport", DataClass.PLANNING, setOf(DataClass.PRIVATE))
        assertThrows(PrivacyViolation::class.java) { gateway.send(summary, Destination.CLOUD_AI, Consent.review(summary, Destination.CLOUD_AI)) }
        assertTrue(outputs.isEmpty())
    }

    @Test fun `shared chat is not automatically cloud approved`() {
        val chat = Payload("Friend's personal message", DataClass.GROUP)
        assertThrows(PrivacyViolation::class.java) { gateway.send(chat, Destination.CLOUD_AI, Consent.review(chat, Destination.CLOUD_AI)) }
        assertTrue(outputs.isEmpty())
    }

    @Test fun `consent cannot be reused for a different trip or payer`() {
        val photo = Payload("photo-reference", DataClass.GROUP)
        val approval = Consent.review(photo, Destination.GROUP, "trip-a")
        assertThrows(PrivacyViolation::class.java) { gateway.send(photo, Destination.GROUP, approval, "trip-b") }
        val proof = Payload("bank-proof", DataClass.PAYER)
        val payerConsent = Consent.review(proof, Destination.PAYER, "payer-a")
        assertThrows(PrivacyViolation::class.java) { gateway.send(proof, Destination.PAYER, payerConsent, "payer-b") }
        assertTrue(outputs.isEmpty())
    }

    @Test fun `private local failure is surfaced without any cloud call`() {
        val assistant = PrivateAssistant { throw IllegalStateException("local model unavailable") }
        assertThrows(LocalAiUnavailable::class.java) { assistant.ask("PRIVATE-CANARY") }
        assertTrue(outputs.isEmpty())
    }

    @Test fun `successful private answer is local result`() {
        val assistant = PrivateAssistant { "Your booking says 09:30." }
        assertEquals("Your booking says 09:30.", assistant.ask("When do we leave?"))
        assertTrue(outputs.isEmpty())
    }
}
