package com.tripproof.app

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import java.io.File
import java.security.KeyStore
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal fun localAccountId(): String = runCatching { com.google.firebase.auth.FirebaseAuth.getInstance().currentUser?.uid }.getOrNull() ?: "local-guest"
class PrivateVault(context: Context) {
    private val directory = File(context.noBackupFilesDir, "private-vault/${com.tripproof.core.AccountScope.folder(localAccountId())}").apply { mkdirs() }
    private fun key(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey("tripproof-vault-v1", null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder("tripproof-vault-v1", KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build())
        }.generateKey()
    }
    fun save(bytes: ByteArray): String {
        require(bytes.size <= 8 * 1024 * 1024) { "Choose a document smaller than 8 MB." }
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key()) }
        val id = UUID.randomUUID().toString()
        val target = File(directory, id)
        target.outputStream().use { it.write(cipher.iv.size); it.write(cipher.iv); it.write(cipher.doFinal(bytes)) }
        return id
    }
    fun load(id: String): ByteArray {
        require(id.matches(Regex("[a-f0-9-]{36}")))
        val data = File(directory, id).readBytes()
        require(data.isNotEmpty() && data[0].toInt() == 12 && data.size >= 29)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, data.copyOfRange(1, 13))) }
        return cipher.doFinal(data.copyOfRange(13, data.size))
    }
    fun delete(id: String) { require(id.matches(Regex("[a-f0-9-]{36}"))); File(directory, id).delete() }
    fun clear() { directory.listFiles()?.filter { it.isFile && it.name.matches(Regex("[a-f0-9-]{36}")) }?.forEach { check(it.delete()) { "Could not remove a local private file." } } }
}
