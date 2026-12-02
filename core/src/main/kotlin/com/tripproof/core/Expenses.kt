package com.tripproof.core

import java.math.BigInteger

data class BillItem(val id: String, val totalMinor: Long, val portions: Map<String, Int>)
object ExpenseSplitter {
    private const val LIMIT = 1_000_000_000_000L
    fun split(items: List<BillItem>, serviceMinor: Long = 0): Map<String, Long> {
        require(items.isNotEmpty() && items.size <= 200 && serviceMinor in 0..LIMIT) { "Invalid bill" }
        require(items.map { it.id }.toSet().size == items.size) { "Duplicate item" }
        val totals = sortedMapOf<String, Long>()
        for (item in items) {
            require(item.id.isNotBlank() && item.totalMinor in 0..LIMIT) { "Invalid item" }
            require(item.portions.isNotEmpty() && item.portions.all { (uid, count) -> uid.isNotBlank() && count in 1..10000 }) { "Unclaimed or invalid portions" }
            for ((uid, amount) in allocate(item.totalMinor, item.portions.mapValues { it.value.toLong() })) {
                totals[uid] = Math.addExact(totals[uid] ?: 0, amount)
            }
        }
        val subtotal = totals.values.fold(0L, Math::addExact)
        require(subtotal <= LIMIT && Math.addExact(subtotal, serviceMinor) <= LIMIT) { "Bill total too large" }
        val charges = allocate(serviceMinor, totals)
        return totals.mapValues { (uid, amount) -> amount + (charges[uid] ?: 0) }
    }
    private fun allocate(amount: Long, weights: Map<String, Long>): Map<String, Long> {
        val denominator = weights.values.fold(BigInteger.ZERO) { total, n -> total + BigInteger.valueOf(n) }
        if (denominator == BigInteger.ZERO) {
            require(amount == 0L) { "Unclaimed amount" }
            return weights.mapValues { 0L }
        }
        data class Part(val uid: String, var value: Long, val remainder: BigInteger)
        val parts = weights.map { (uid, weight) ->
            val division = BigInteger.valueOf(amount).multiply(BigInteger.valueOf(weight)).divideAndRemainder(denominator)
            Part(uid, division[0].longValueExact(), division[1])
        }.sortedWith(compareByDescending<Part> { it.remainder }.thenBy { it.uid })
        var remaining = amount - parts.sumOf { it.value }
        for (part in parts) if (remaining > 0) { part.value++; remaining-- }
        return parts.associate { it.uid to it.value }
    }
}
