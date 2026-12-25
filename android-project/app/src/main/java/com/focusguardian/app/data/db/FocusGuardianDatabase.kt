package com.focusguardian.app.data.db

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        AppLimitEntity::class,
        UsageRecordEntity::class,
        FocusSessionEntity::class,
        StreakDayEntity::class,
        CycleAnchorEntity::class
    ],
    version = 1,
    exportSchema = true
)
abstract class FocusGuardianDatabase : RoomDatabase() {
    abstract fun appLimitDao(): AppLimitDao
    abstract fun usageRecordDao(): UsageRecordDao
    abstract fun focusSessionDao(): FocusSessionDao
    abstract fun streakDayDao(): StreakDayDao
    abstract fun cycleAnchorDao(): CycleAnchorDao

    companion object {
        @Volatile
        private var INSTANCE: FocusGuardianDatabase? = null

        fun getInstance(context: Context): FocusGuardianDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    FocusGuardianDatabase::class.java,
                    "focus_guardian.db"
                ).fallbackToDestructiveMigrationOnDowngrade().build().also { INSTANCE = it }
            }
        }
    }
}
