package com.focusguardian.app.data.integrity

import android.os.SystemClock
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/**
 * Verifies the 3-factor lock vault (PIN + Pattern + Password) required to disable or
 * reset the Adult Website Blocker setting.
 *
 * Security design:
 * - Each factor uses its own random 16-byte salt and PBKDF2WithHmacSHA256 (120,000 rounds).
 * - Plaintext credentials are never persisted or logged.
 * - Constant-time byte comparison via MessageDigest.isEqual.
 * - Strictly enforces a maximum of 5 consecutive attempts before triggering a 24-hour lockout
 *   anchored with SystemClock.elapsedRealtime() so clock rollbacks cannot reset attempts.
 */
object ProtectionLockManager {
    const val MAX_ATTEMPTS = 5
    const val LOCKOUT_DURATION_MS = 24L * 60L * 60L * 1000L
    private const val ITERATIONS = 120_000
    private const val KEY_BITS = 256

    data class HashedFactor(val saltBase64: String, val hashBase64: String)

    data class VaultState(
        val pinSalt: String = "",
        val pinHash: String = "",
        val patternSalt: String = "",
        val patternHash: String = "",
        val passwordSalt: String = "",
        val passwordHash: String = "",
        val failedAttempts: Int = 0,
        val lockoutUntilEpochMs: Long = 0L,
        val lockoutUntilElapsedMs: Long = 0L
    ) {
        val isConfigured: Boolean
            get() = pinHash.isNotEmpty() && patternHash.isNotEmpty() && passwordHash.isNotEmpty()
    }

    sealed class UnlockResult {
        data object Success : UnlockResult()
        data class Failed(val remainingAttempts: Int) : UnlockResult()
        data class LockedOut(val remainingMs: Long) : UnlockResult()
    }

    fun isValidPin(pin: String): Boolean = pin.length in 4..8 && pin.all { it.isDigit() }
    fun isValidPattern(patternDots: List<Int>): Boolean = patternDots.size >= 4 && patternDots.distinct().size == patternDots.size
    fun isValidPassword(password: String): Boolean = password.length >= 6

    fun hashFactor(secret: String): HashedFactor {
        val salt = ByteArray(16).apply { SecureRandom().nextBytes(this) }
        val hash = pbkdf2(secret, salt)
        return HashedFactor(
            saltBase64 = Base64.getEncoder().encodeToString(salt),
            hashBase64 = Base64.getEncoder().encodeToString(hash)
        )
    }

    fun verifyFactor(secret: String, saltBase64: String, expectedHashBase64: String): Boolean {
        if (saltBase64.isEmpty() || expectedHashBase64.isEmpty()) return false
        val salt = runCatching { Base64.getDecoder().decode(saltBase64) }.getOrNull() ?: return false
        val expected = runCatching { Base64.getDecoder().decode(expectedHashBase64) }.getOrNull() ?: return false
        val actual = pbkdf2(secret, salt)
        return MessageDigest.isEqual(actual, expected)
    }

    fun lockoutRemainingMs(vault: VaultState, nowEpochMs: Long = System.currentTimeMillis()): Long {
        if (vault.lockoutUntilEpochMs <= 0L) return 0L
        val byEpoch = (vault.lockoutUntilEpochMs - nowEpochMs).coerceAtLeast(0L)
        val byElapsed = if (vault.lockoutUntilElapsedMs > 0L) {
            (vault.lockoutUntilElapsedMs - SystemClock.elapsedRealtime()).coerceAtLeast(0L)
        } else 0L
        return maxOf(byEpoch, byElapsed)
    }

    fun attemptUnlock(
        vault: VaultState,
        pin: String,
        patternDots: List<Int>,
        password: String
    ): Pair<UnlockResult, VaultState> {
        val nowEpoch = System.currentTimeMillis()
        val remainingLock = lockoutRemainingMs(vault, nowEpoch)
        if (remainingLock > 0L) {
            return UnlockResult.LockedOut(remainingLock) to vault
        }

        // Require all three factors (PIN + Pattern + Password) to match simultaneously.
        val pinOk = verifyFactor(pin, vault.pinSalt, vault.pinHash)
        val patternOk = verifyFactor(patternDots.joinToString("-"), vault.patternSalt, vault.patternHash)
        val passwordOk = verifyFactor(password, vault.passwordSalt, vault.passwordHash)

        if (pinOk && patternOk && passwordOk) {
            val cleared = vault.copy(failedAttempts = 0, lockoutUntilEpochMs = 0L, lockoutUntilElapsedMs = 0L)
            return UnlockResult.Success to cleared
        }

        val nextAttempts = vault.failedAttempts + 1
        return if (nextAttempts >= MAX_ATTEMPTS) {
            val locked = vault.copy(
                failedAttempts = MAX_ATTEMPTS,
                lockoutUntilEpochMs = nowEpoch + LOCKOUT_DURATION_MS,
                lockoutUntilElapsedMs = SystemClock.elapsedRealtime() + LOCKOUT_DURATION_MS
            )
            UnlockResult.LockedOut(LOCKOUT_DURATION_MS) to locked
        } else {
            val updated = vault.copy(failedAttempts = nextAttempts)
            UnlockResult.Failed(MAX_ATTEMPTS - nextAttempts) to updated
        }
    }

    private fun pbkdf2(secret: String, salt: ByteArray): ByteArray {
        val spec = PBEKeySpec(secret.toCharArray(), salt, ITERATIONS, KEY_BITS)
        return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
    }
}
