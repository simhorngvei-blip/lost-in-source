package com.tripproof.app

import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.ext.junit.runners.AndroidJUnit4
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

@RunWith(AndroidJUnit4::class)
class LocalDeviceTest {
    private val context get() = InstrumentationRegistry.getInstrumentation().targetContext
    @Test fun privateDocumentSurvivesReopenWithoutPlaintextAndRejectsTampering() {
        val bytes = "SYNTHETIC-PRIVATE-CANARY-TRIPPROOF".toByteArray()
        val vault = PrivateVault(context)
        val id = vault.save(bytes)
        try {
            val file = File(context.noBackupFilesDir, "private-vault/${com.tripproof.core.AccountScope.folder(localAccountId())}/$id")
            assertFalse(file.readBytes().toString(Charsets.ISO_8859_1).contains(String(bytes)))
            assertArrayEquals(bytes, PrivateVault(context).load(id))
            val modified = file.readBytes().also { it[it.lastIndex] = (it.last().toInt() xor 1).toByte() }
            file.writeBytes(modified)
            assertThrows(Exception::class.java) { vault.load(id) }
            assertThrows(IllegalArgumentException::class.java) { vault.load("../../private") }
        } finally { vault.delete(id) }
        assertFalse(File(context.noBackupFilesDir, "private-vault/${com.tripproof.core.AccountScope.folder(localAccountId())}/$id").exists())
    }
    @Test fun downloadedItinerarySurvivesDatabaseReopen() = runBlocking {
        val saved = TripSnapshot("local-instrumentation", "Synthetic offline trip", "[]", 3, Long.MAX_VALUE)
        TripDatabase.open(context).let { db -> try { db.trips().save(saved) } finally { db.close() } }
        TripDatabase.open(context).let { db -> try { assertEquals(saved, db.trips().latest().first()) } finally { db.close() } }
        // Remove only this test record; preserve any manually inspected sample.
        val db = TripDatabase.open(context)
        try { db.openHelper.writableDatabase.execSQL("DELETE FROM trip_snapshots WHERE id = ?", arrayOf(saved.id)) } finally { db.close() }
    }
}
