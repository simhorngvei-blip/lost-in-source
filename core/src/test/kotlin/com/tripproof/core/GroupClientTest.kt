package com.tripproof.core

import org.junit.Assert.*
import org.junit.Test

class GroupClientTest {
    @Test fun deviceStorageSeparatesAccountsAndCannotEscapeItsDirectory() {
        assertNotEquals(AccountScope.folder("alice"), AccountScope.folder("bob"))
        assertEquals(AccountScope.folder("alice"), AccountScope.folder("alice"))
        assertTrue(AccountScope.folder("../private").matches(Regex("[a-f0-9]{64}")))
    }
    @Test fun retryKeepsMutationIdentityAndStrictEndpointsOmitIt() {
        val request = GroupRequest("sendMessage", mapOf("tripId" to "trip-a", "text" to "Lunch?", "allowCloud" to false), "retry-123")
        assertEquals("retry-123", request.payload()["operationId"])
        assertEquals(request.payload(), request.payload())
        assertFalse(GroupRequest("registerDevice", mapOf("deviceId" to "phone", "token" to "token"), "unused").payload().containsKey("operationId"))
        assertFalse(GroupRequest("requestAccountDeletion", mapOf("confirm" to true), "unused").payload().containsKey("operationId"))
    }
    @Test fun locationsDisappearAtExpiryAndRejectStaleOrFutureObservations() {
        assertTrue(LocationFreshness.visible(99_000, 140_000, 100_000))
        assertFalse(LocationFreshness.visible(99_000, 100_000, 100_000))
        assertFalse(LocationFreshness.visible(39_999, 140_000, 100_000))
        assertFalse(LocationFreshness.visible(110_000, 140_000, 100_000))
    }
    @Test fun pushPayloadAcceptsOnlyGenericKnownEventsAndDeduplicatesByTrip() {
        val seen = NotificationDeduplicator()
        assertTrue(seen.accept("trip-a", "event-1", "chat"))
        assertFalse(seen.accept("trip-a", "event-1", "chat"))
        assertTrue(seen.accept("trip-b", "event-1", "photo"))
        assertFalse(seen.accept("../trip", "event-2", "chat"))
        assertFalse(seen.accept("trip-a", "event-3", "passport"))
    }
}
