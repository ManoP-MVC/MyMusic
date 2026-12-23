package com.liner.music

import android.app.Application
import com.liner.music.data.LinerDatabase

class LinerApplication : Application() {
    val database: LinerDatabase by lazy(LazyThreadSafetyMode.SYNCHRONIZED) {
        LinerDatabase.getInstance(this)
    }
}
