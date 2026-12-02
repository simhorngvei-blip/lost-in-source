package com.tripproof.core

import org.junit.Assert.*
import org.junit.Test

class PlanTest {
    @Test fun `draft does not change published offline plan until owner confirms`() {
        val manager = PlanVersions()
        val first = listOf(PlanEntry("2026-12-01", "09:30", "Museum", "City centre", "Meet outside"))
        manager.publish(true, first, 0)
        val draft = first.map { it.copy(title = "Beach") }
        assertEquals("Museum", manager.current()!!.entries.first().title)
        assertThrows(IllegalArgumentException::class.java) { manager.publish(false, draft, 1) }
        assertEquals("Museum", manager.current()!!.entries.first().title)
        assertEquals(2, manager.publish(true, draft, 1).version)
        assertEquals("Beach", manager.current()!!.entries.first().title)
    }
    @Test fun `stale proposed update cannot overwrite newer confirmed version`() {
        val manager = PlanVersions()
        val entry = listOf(PlanEntry("2026-12-01", "09:30", "Museum", "City", ""))
        manager.publish(true, entry, 0)
        assertThrows(IllegalArgumentException::class.java) { manager.publish(true, entry, 0) }
        assertEquals(1, manager.current()!!.version)
    }
}
