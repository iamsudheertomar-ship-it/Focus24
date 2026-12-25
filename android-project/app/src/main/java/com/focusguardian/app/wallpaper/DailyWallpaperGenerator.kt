package com.focusguardian.app.wallpaper

import android.app.WallpaperManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Shader
import android.graphics.Typeface
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

object DailyWallpaperGenerator {

    enum class Target { HOME, LOCK, LOCK_AND_HOME }

    private val quotes = listOf(
        "Small progress every day leads to big results.",
        "Discipline is choosing what you want most over what you want now.",
        "Protect your attention like it is your most valuable asset.",
        "Quiet hours build loud achievements.",
        "Show up today, even when motivation is absent.",
        "Consistency compounds faster than intensity.",
        "Focus on the work that actually moves your life forward."
    )

    private val themes = mapOf(
        "Misty Pines" to intArrayOf(Color.parseColor("#0B2527"), Color.parseColor("#134E4A"), Color.parseColor("#0F172A")),
        "Calm Ocean" to intArrayOf(Color.parseColor("#082F49"), Color.parseColor("#0F4C5C"), Color.parseColor("#090D16")),
        "Alpine Dusk" to intArrayOf(Color.parseColor("#1E293B"), Color.parseColor("#334155"), Color.parseColor("#0F172A")),
        "Minimal Sand" to intArrayOf(Color.parseColor("#292524"), Color.parseColor("#44403C"), Color.parseColor("#1C1917"))
    )

    fun generateBitmap(dayNumber: Int, streakDays: Int, themeName: String, width: Int = 1080, height: Int = 1920): Bitmap {
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val colors = themes[themeName] ?: themes.values.first()

        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(0f, 0f, 0f, height.toFloat(), colors, null, Shader.TileMode.CLAMP)
        }
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bgPaint)

        val dateLabel = LocalDate.now()
            .format(DateTimeFormatter.ofPattern("dd MMMM yyyy", Locale.ENGLISH))
            .uppercase(Locale.ENGLISH)
        val dayFormatted = dayNumber.toString().padStart(2, '0')
        val quote = quotes[(dayNumber - 1).mod(quotes.size)]

        val kickerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#5EEAD4")
            textSize = 36f
            letterSpacing = 0.18f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.BOLD)
        }
        canvas.drawText("DAY $dayFormatted  ·  STAY CONSISTENT", width / 2f, height * 0.36f, kickerPaint)

        val datePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = 54f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
        }
        canvas.drawText(dateLabel, width / 2f, height * 0.42f, datePaint)

        val quotePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#F1F5F9")
            textSize = 48f
            textAlign = Paint.Align.CENTER
            typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.ITALIC)
        }
        drawWrappedText(canvas, "\"$quote\"", width / 2f, height * 0.56f, width * 0.78f, 68f, quotePaint)

        val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#94A3B8")
            textSize = 34f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText("Your future is created by what you do today.", width / 2f, height * 0.74f, footerPaint)
        canvas.drawText("Streak: $streakDays consecutive days", width / 2f, height * 0.80f, footerPaint)

        return bitmap
    }

    fun generateAndApply(
        context: Context,
        dayNumber: Int,
        streakDays: Int,
        themeName: String,
        target: Target
    ): Boolean {
        val manager = WallpaperManager.getInstance(context)
        if (!manager.isSetWallpaperAllowed) return false
        val bitmap = generateBitmap(dayNumber, streakDays, themeName)
        return runCatching {
            val flag = when (target) {
                Target.HOME -> WallpaperManager.FLAG_SYSTEM
                Target.LOCK -> WallpaperManager.FLAG_LOCK
                Target.LOCK_AND_HOME -> WallpaperManager.FLAG_SYSTEM or WallpaperManager.FLAG_LOCK
            }
            manager.setBitmap(bitmap, null, true, flag)
            true
        }.getOrDefault(false)
    }

    private fun drawWrappedText(
        canvas: Canvas,
        text: String,
        centerX: Float,
        startY: Float,
        maxWidth: Float,
        lineHeight: Float,
        paint: Paint
    ) {
        val words = text.split(" ")
        var line = ""
        var y = startY
        for (word in words) {
            val candidate = if (line.isEmpty()) word else "$line $word"
            if (paint.measureText(candidate) > maxWidth && line.isNotEmpty()) {
                canvas.drawText(line, centerX, y, paint)
                line = word
                y += lineHeight
            } else {
                line = candidate
            }
        }
        if (line.isNotEmpty()) canvas.drawText(line, centerX, y, paint)
    }
}
