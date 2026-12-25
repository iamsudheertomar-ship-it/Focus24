package com.focusguardian.app.data.db

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * Persistent restriction rule per installed app.
 * Locked state is tied to a 24-hour cycle anchor and cannot be manually reset mid-cycle.
 */
@Entity(tableName = "app_limits")
data class AppLimitEntity(
    @PrimaryKey val packageName: String,
    val appName: String,
    val dailyLimitMinutes: Int,
    val isRestricted: Boolean = true,
    val isDistracting: Boolean = true,
    val cycleStartEpochMs: Long = System.currentTimeMillis(),
    val cycleStartElapsedMs: Long = 0L,
    val lockedUntilEpochMs: Long = 0L,
    val lockedUntilElapsedMs: Long = 0L,
    val usedMinutesInCycle: Int = 0
)

@Entity(tableName = "usage_records", primaryKeys = ["dateIso", "packageName"])
data class UsageRecordEntity(
    val dateIso: String,
    val packageName: String,
    val appName: String,
    val durationMinutes: Int,
    val isDistracting: Boolean,
    val launchCount: Int
)

@Entity(tableName = "focus_sessions")
data class FocusSessionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val label: String,
    val plannedMinutes: Int,
    val completedMinutes: Int,
    val startEpochMs: Long,
    val endEpochMs: Long,
    val blockedPackagesCsv: String,
    val completed: Boolean
)

@Entity(tableName = "streak_days")
data class StreakDayEntity(
    @PrimaryKey val dateIso: String,
    val dayNumber: Int,
    val goalMinutes: Int,
    val actualDistractingMinutes: Int,
    val focusMinutesCompleted: Int,
    val succeeded: Boolean
)

@Entity(tableName = "cycle_anchor")
data class CycleAnchorEntity(
    @PrimaryKey val id: Int = 1,
    val currentCycleStartEpochMs: Long,
    val currentCycleStartElapsedMs: Long,
    val bootCount: Int,
    val activeFocusEndEpochMs: Long = 0L,
    val activeFocusEndElapsedMs: Long = 0L,
    val activeFocusLabel: String = "",
    val activeFocusPackagesCsv: String = "",
    val clockTamperDetected: Boolean = false
)
