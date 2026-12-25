package com.focusguardian.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import com.focusguardian.app.worker.WellnessScheduler

class FocusGuardianApp : Application() {
    override fun onCreate() {
        super.onCreate()
        createNotificationChannels()
        WellnessScheduler.scheduleAll(this)
    }

    private fun createNotificationChannels() {
        val manager = getSystemService(NotificationManager::class.java)

        val alerts = NotificationChannel(
            CHANNEL_ALERTS,
            getString(R.string.channel_alerts_name),
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Alerts when daily app usage limits or focus sessions are active."
        }

        val motivation = NotificationChannel(
            CHANNEL_MOTIVATION,
            getString(R.string.channel_motivation_name),
            NotificationManager.IMPORTANCE_DEFAULT
        ).apply {
            description = "Morning goals, evening wellness summary, and daily streak reminders."
            lockscreenVisibility = android.app.Notification.VISIBILITY_PUBLIC
        }

        val overlay = NotificationChannel(
            CHANNEL_OVERLAY,
            getString(R.string.channel_overlay_name),
            NotificationManager.IMPORTANCE_HIGH
        ).apply {
            description = "Accessible screen-time indicator used if floating overlay permission is disabled."
        }

        manager.createNotificationChannels(listOf(alerts, motivation, overlay))
    }

    companion object {
        const val CHANNEL_ALERTS = "fg_alerts"
        const val CHANNEL_MOTIVATION = "fg_motivation"
        const val CHANNEL_OVERLAY = "fg_overlay_fallback"
    }
}
