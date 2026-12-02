package com.tripproof.core

data class PlanEntry(val date: String, val time: String, val title: String, val place: String, val notes: String)
data class PublishedPlan(val version: Int, val entries: List<PlanEntry>)
class PlanVersions {
    private var confirmed: PublishedPlan? = null
    @Synchronized fun current(): PublishedPlan? = confirmed
    @Synchronized fun publish(owner: Boolean, entries: List<PlanEntry>, expectedVersion: Int): PublishedPlan {
        require(owner) { "Only the organiser can confirm a plan." }
        require(expectedVersion == (confirmed?.version ?: 0)) { "Plan changed; review the latest version." }
        require(entries.isNotEmpty()) { "A plan needs an activity." }
        return PublishedPlan(expectedVersion + 1, entries.toList()).also { confirmed = it }
    }
}
