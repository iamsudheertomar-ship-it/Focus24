package com.focusguardian.app.service

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import com.focusguardian.app.data.db.FocusGuardianDatabase
import com.focusguardian.app.data.integrity.CycleIntegrityGuard
import com.focusguardian.app.worker.WellnessScheduler
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * Restores WorkManager schedules and re-anchors monotonic integrity checks across
 * device restarts, app updates, and manual clock/timezone modifications.
 */
class BootAndPackageReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            try {
                val db = FocusGuardianDatabase.getInstance(context)
                CycleIntegrityGuard.ensureAnchor(context, db)
                WellnessScheduler.scheduleAll(context)
            } finally {
                pending.finish()
            }
        }
    }
}
