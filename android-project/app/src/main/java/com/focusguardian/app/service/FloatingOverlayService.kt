package com.focusguardian.app.service

import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import com.focusguardian.app.FocusGuardianApp
import com.focusguardian.app.R

/**
 * Displays a compact, non-intrusive floating screen-time indicator when a monitored
 * app opens and automatically removes it after 4.5 seconds.
 */
class FloatingOverlayService : Service() {

    private var windowManager: WindowManager? = null
    private var overlayView: View? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private val dismissRunnable = Runnable { stopSelf() }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val appName = intent?.getStringExtra(EXTRA_APP_NAME) ?: "App"
        val usedMins = intent?.getIntExtra(EXTRA_USED_MINUTES, 0) ?: 0
        val remainingMins = intent?.getIntExtra(EXTRA_REMAINING_MINUTES, 0) ?: 0

        if (!Settings.canDrawOverlays(this)) {
            postAccessibleFallbackNotification(this, appName, usedMins, remainingMins)
            stopSelf()
            return START_NOT_STICKY
        }

        showOverlay(appName, usedMins, remainingMins)
        mainHandler.removeCallbacks(dismissRunnable)
        mainHandler.postDelayed(dismissRunnable, AUTO_DISMISS_MS)
        return START_NOT_STICKY
    }

    private fun showOverlay(appName: String, usedMins: Int, remainingMins: Int) {
        removeOverlay()
        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            val padH = dp(16)
            val padV = dp(12)
            setPadding(padH, padV, padH, padV)
            background = GradientDrawable().apply {
                setColor(Color.parseColor("#EE0F172A"))
                cornerRadius = dp(16).toFloat()
                setStroke(dp(1), Color.parseColor("#33FFFFFF"))
            }
        }

        val title = TextView(this).apply {
            text = appName
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            paint.isFakeBoldText = true
        }
        val stats = TextView(this).apply {
            text = "Used today: ${usedMins}m  ·  Remaining: ${remainingMins}m"
            setTextColor(Color.parseColor("#CBD5E1"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            setPadding(0, dp(3), 0, dp(3))
        }
        val reminder = TextView(this).apply {
            text = if (remainingMins <= 5) "Almost at your daily limit. Stay focused!" else "Stay focused!"
            setTextColor(if (remainingMins <= 5) Color.parseColor("#FBBF24") else Color.parseColor("#5EEAD4"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
        }

        container.addView(title)
        container.addView(stats)
        container.addView(reminder)

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = dp(48)
        }

        overlayView = container
        runCatching { windowManager?.addView(container, params) }
    }

    private fun removeOverlay() {
        overlayView?.let { v ->
            runCatching { windowManager?.removeView(v) }
        }
        overlayView = null
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()

    override fun onDestroy() {
        mainHandler.removeCallbacks(dismissRunnable)
        removeOverlay()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    companion object {
        const val EXTRA_APP_NAME = "extra_app_name"
        const val EXTRA_USED_MINUTES = "extra_used_minutes"
        const val EXTRA_REMAINING_MINUTES = "extra_remaining_minutes"
        const val EXTRA_HAS_OVERLAY_PERM = "extra_has_overlay_perm"
        private const val AUTO_DISMISS_MS = 4_500L
        private const val FALLBACK_NOTIFICATION_ID = 4102

        fun postAccessibleFallbackNotification(
            context: Context,
            appName: String,
            usedMins: Int,
            remainingMins: Int
        ) {
            val notification = NotificationCompat.Builder(context, FocusGuardianApp.CHANNEL_OVERLAY)
                .setSmallIcon(R.drawable.ic_guardian_shield)
                .setContentTitle("$appName · Stay focused!")
                .setContentText("Used today: ${usedMins}m · Remaining: ${remainingMins}m")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setTimeoutAfter(5_000L)
                .setAutoCancel(true)
                .build()
            val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            manager.notify(FALLBACK_NOTIFICATION_ID, notification)
        }
    }
}
