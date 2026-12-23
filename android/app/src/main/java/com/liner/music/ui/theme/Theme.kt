package com.liner.music.ui.theme

import android.content.Context
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color

@Immutable
data class AppPalette(
    val canvas: Color,
    val surface: Color,
    val surfaceElevated: Color,
    val hairline: Color,
    val ink: Color,
    val inkMuted: Color,
    val inkSubtle: Color,
    val amber: Color,
    val onAmber: Color,
    val isLight: Boolean
)

enum class AppThemePreset(
    val id: String,
    val label: String,
    val subtitle: String,
    val palette: AppPalette
) {
    STUDIO_AMBER(
        id = "studio_amber",
        label = "Studio Amber",
        subtitle = "Obsidian & warm gold",
        palette = AppPalette(
            canvas = Color(0xFF0D0D0F),
            surface = Color(0xFF141417),
            surfaceElevated = Color(0xFF1C1C21),
            hairline = Color(0x14FFFFFF),
            ink = Color(0xFFF2F0EB),
            inkMuted = Color(0xFF9A9994),
            inkSubtle = Color(0xFF666561),
            amber = Color(0xFFE5A93C),
            onAmber = Color(0xFF0D0D0F),
            isLight = false
        )
    ),
    CRIMSON_VELVET(
        id = "crimson_velvet",
        label = "Crimson Velvet",
        subtitle = "Deep wine & rose",
        palette = AppPalette(
            canvas = Color(0xFF12090B),
            surface = Color(0xFF1D0E12),
            surfaceElevated = Color(0xFF29141A),
            hairline = Color(0x18FFFFFF),
            ink = Color(0xFFF6EFF0),
            inkMuted = Color(0xFFB3989E),
            inkSubtle = Color(0xFF7B6268),
            amber = Color(0xFFE85D75),
            onAmber = Color(0xFFFFFFFF),
            isLight = false
        )
    ),
    MIDNIGHT_OCEAN(
        id = "midnight_ocean",
        label = "Midnight Ocean",
        subtitle = "Slate navy & azure",
        palette = AppPalette(
            canvas = Color(0xFF090F17),
            surface = Color(0xFF101926),
            surfaceElevated = Color(0xFF182436),
            hairline = Color(0x16FFFFFF),
            ink = Color(0xFFEEF3FA),
            inkMuted = Color(0xFF8FA3BA),
            inkSubtle = Color(0xFF5D7086),
            amber = Color(0xFF54A8FF),
            onAmber = Color(0xFF08121E),
            isLight = false
        )
    ),
    EMERALD_PINE(
        id = "emerald_pine",
        label = "Emerald Pine",
        subtitle = "Forest night & mint",
        palette = AppPalette(
            canvas = Color(0xFF09120E),
            surface = Color(0xFF101D17),
            surfaceElevated = Color(0xFF172921),
            hairline = Color(0x16FFFFFF),
            ink = Color(0xFFEDF5F1),
            inkMuted = Color(0xFF8EABA0),
            inkSubtle = Color(0xFF5B766C),
            amber = Color(0xFF3CCB8C),
            onAmber = Color(0xFF081711),
            isLight = false
        )
    ),
    PARCHMENT_LIGHT(
        id = "parchment_light",
        label = "Parchment Light",
        subtitle = "Warm ivory & bronze",
        palette = AppPalette(
            canvas = Color(0xFFF6F3EC),
            surface = Color(0xFFFFFFFF),
            surfaceElevated = Color(0xFFECE7DC),
            hairline = Color(0x181B1917),
            ink = Color(0xFF1B1917),
            inkMuted = Color(0xFF5F5A52),
            inkSubtle = Color(0xFF8B857B),
            amber = Color(0xFFB87814),
            onAmber = Color(0xFFFFFFFF),
            isLight = true
        )
    );

    companion object {
        fun fromId(id: String?): AppThemePreset {
            return entries.firstOrNull { it.id == id } ?: STUDIO_AMBER
        }
    }
}

object LinerColors {
    var activeTheme by mutableStateOf(AppThemePreset.STUDIO_AMBER)
        private set

    fun selectTheme(preset: AppThemePreset, context: Context? = null) {
        activeTheme = preset
        context?.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            ?.edit()
            ?.putString(KEY_THEME, preset.id)
            ?.apply()
    }

    fun loadSavedTheme(context: Context) {
        val saved = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_THEME, null)
        activeTheme = AppThemePreset.fromId(saved)
    }

    val Canvas: Color get() = activeTheme.palette.canvas
    val Surface: Color get() = activeTheme.palette.surface
    val SurfaceElevated: Color get() = activeTheme.palette.surfaceElevated
    val Hairline: Color get() = activeTheme.palette.hairline
    val Ink: Color get() = activeTheme.palette.ink
    val InkMuted: Color get() = activeTheme.palette.inkMuted
    val InkSubtle: Color get() = activeTheme.palette.inkSubtle
    val Amber: Color get() = activeTheme.palette.amber
    val OnAmber: Color get() = activeTheme.palette.onAmber

    private const val PREFS_NAME = "mymusic_prefs"
    private const val KEY_THEME = "selected_theme"
}

@Composable
fun LinerTheme(
    preset: AppThemePreset = LinerColors.activeTheme,
    content: @Composable () -> Unit
) {
    val p = preset.palette
    val colorScheme = if (p.isLight) {
        lightColorScheme(
            primary = p.amber,
            onPrimary = p.onAmber,
            background = p.canvas,
            onBackground = p.ink,
            surface = p.surface,
            onSurface = p.ink,
            surfaceVariant = p.surfaceElevated,
            onSurfaceVariant = p.inkMuted,
            outline = p.hairline
        )
    } else {
        darkColorScheme(
            primary = p.amber,
            onPrimary = p.onAmber,
            background = p.canvas,
            onBackground = p.ink,
            surface = p.surface,
            onSurface = p.ink,
            surfaceVariant = p.surfaceElevated,
            onSurfaceVariant = p.inkMuted,
            outline = p.hairline
        )
    }

    MaterialTheme(
        colorScheme = colorScheme,
        content = content
    )
}
