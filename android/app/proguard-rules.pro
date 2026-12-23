# Preserve Room entities & generated classes
-keep class * extends androidx.room.RoomDatabase
-keep @androidx.room.Entity class * { *; }

# Preserve Media3 ExoPlayer classes used via reflection
-keep class androidx.media3.** { *; }
-dontwarn androidx.media3.**

# Keep Kotlin Coroutines debug metadata off for smaller release binary
-assumenosideeffects class kotlinx.coroutines.internal.SystemPropsKt {
    boolean getDEBUG();
}
