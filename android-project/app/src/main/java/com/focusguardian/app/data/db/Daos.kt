package com.focusguardian.app.data.db

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface AppLimitDao {
    @Query("SELECT * FROM app_limits ORDER BY isRestricted DESC, appName ASC")
    fun observeAll(): Flow<List<AppLimitEntity>>

    @Query("SELECT * FROM app_limits WHERE packageName = :packageName LIMIT 1")
    suspend fun getByPackage(packageName: String): AppLimitEntity?

    @Query("SELECT * FROM app_limits WHERE isRestricted = 1")
    suspend fun getRestrictedSync(): List<AppLimitEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: AppLimitEntity)

    @Query("UPDATE app_limits SET usedMinutesInCycle = :usedMinutes, lockedUntilEpochMs = :lockedUntilEpoch, lockedUntilElapsedMs = :lockedUntilElapsed WHERE packageName = :pkg")
    suspend fun updateUsageAndLock(pkg: String, usedMinutes: Int, lockedUntilEpoch: Long, lockedUntilElapsed: Long)

    @Query("UPDATE app_limits SET cycleStartEpochMs = :cycleEpoch, cycleStartElapsedMs = :cycleElapsed, usedMinutesInCycle = 0, lockedUntilEpochMs = 0, lockedUntilElapsedMs = 0 WHERE lockedUntilEpochMs <= :nowEpoch")
    suspend fun rolloverExpiredCycles(nowEpoch: Long, cycleEpoch: Long, cycleElapsed: Long)
}

@Dao
interface UsageRecordDao {
    @Query("SELECT * FROM usage_records WHERE dateIso = :dateIso ORDER BY durationMinutes DESC")
    fun observeByDate(dateIso: String): Flow<List<UsageRecordEntity>>

    @Query("SELECT * FROM usage_records WHERE dateIso BETWEEN :startIso AND :endIso ORDER BY dateIso ASC")
    fun observeRange(startIso: String, endIso: String): Flow<List<UsageRecordEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(records: List<UsageRecordEntity>)
}

@Dao
interface FocusSessionDao {
    @Query("SELECT * FROM focus_sessions ORDER BY startEpochMs DESC LIMIT 50")
    fun observeRecent(): Flow<List<FocusSessionEntity>>

    @Query("SELECT COALESCE(SUM(completedMinutes), 0) FROM focus_sessions WHERE completed = 1")
    fun observeTotalFocusedMinutes(): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(session: FocusSessionEntity): Long
}

@Dao
interface StreakDayDao {
    @Query("SELECT * FROM streak_days ORDER BY dateIso DESC LIMIT 60")
    fun observeRecent(): Flow<List<StreakDayEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(day: StreakDayEntity)
}

@Dao
interface CycleAnchorDao {
    @Query("SELECT * FROM cycle_anchor WHERE id = 1 LIMIT 1")
    fun observeAnchor(): Flow<CycleAnchorEntity?>

    @Query("SELECT * FROM cycle_anchor WHERE id = 1 LIMIT 1")
    suspend fun getAnchorSync(): CycleAnchorEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(anchor: CycleAnchorEntity)
}
