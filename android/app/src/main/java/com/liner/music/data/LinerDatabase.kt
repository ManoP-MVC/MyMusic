package com.liner.music.data

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        TrackEntity::class,
        PlaylistEntity::class,
        PlaylistTrackCrossRef::class,
        LyricEntity::class
    ],
    version = 1,
    exportSchema = false
)
abstract class LinerDatabase : RoomDatabase() {
    abstract fun linerDao(): LinerDao

    companion object {
        @Volatile
        private var INSTANCE: LinerDatabase? = null

        fun getInstance(context: Context): LinerDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    LinerDatabase::class.java,
                    "liner_music.db"
                )
                    // Write-ahead logging lets Compose UI read smoothly during background MediaStore scans
                    .setJournalMode(JournalMode.WRITE_AHEAD_LOGGING)
                    .fallbackToDestructiveMigration()
                    .build()
                    .also { INSTANCE = it }
            }
        }
    }
}
