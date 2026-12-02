package com.tripproof.core

import org.junit.Assert.*
import org.junit.Test

class ExpenseTest {
    @Test fun `item choices and proportional service charge preserve total`() {
        val result = ExpenseSplitter.split(listOf(
            BillItem("shared dish", 1000, mapOf("alice" to 1, "bob" to 1)),
            BillItem("dessert", 601, mapOf("alice" to 1))
        ), 160)
        assertEquals(mapOf("alice" to 1211L, "bob" to 550L), result)
        assertEquals(1761L, result.values.sum())
    }

    @Test fun `single minor unit shared three ways is assigned once deterministically`() {
        assertEquals(mapOf("alice" to 1L, "bob" to 0L, "chris" to 0L), ExpenseSplitter.split(listOf(
            BillItem("shared", 1, mapOf("chris" to 1, "bob" to 1, "alice" to 1))
        )))
    }

    @Test fun `unequal shares allocate by claimed portions`() {
        assertEquals(mapOf("alice" to 600L, "bob" to 300L), ExpenseSplitter.split(listOf(
            BillItem("three portions", 900, mapOf("alice" to 2, "bob" to 1))
        )))
    }

    @Test fun `unclaimed item is rejected instead of disappearing from bill`() {
        assertThrows(IllegalArgumentException::class.java) { ExpenseSplitter.split(listOf(BillItem("unclaimed", 500, emptyMap()))) }
    }

    @Test fun `invalid negative price and nonpositive share are rejected`() {
        assertThrows(IllegalArgumentException::class.java) { ExpenseSplitter.split(listOf(BillItem("bad", -1, mapOf("alice" to 1)))) }
        assertThrows(IllegalArgumentException::class.java) { ExpenseSplitter.split(listOf(BillItem("bad", 10, mapOf("alice" to 0)))) }
    }

    @Test fun `duplicate bill items are rejected`() {
        val item = BillItem("same", 10, mapOf("alice" to 1))
        assertThrows(IllegalArgumentException::class.java) { ExpenseSplitter.split(listOf(item, item)) }
    }
}
