package com.liner.music.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object LinerColors {
    val Canvas = Color(0xFF0D0D0F)
    val Surface = Color(0xFF141417)
    val SurfaceElevated = Color(0xFF1C1C21)
    val Hairline = Color(0x14FFFFFF)
    val Ink = Color(0xFFF2F0EB)
    val InkMuted = Color(0xFF9A9994)
    val InkSubtle = Color(0xFF666561)
    val Amber = Color(0xFFE5A93C)
    val OnAmber = Color(0xFF0D0D0F)
}

private val LinerDarkScheme = darkColorScheme(
    primary = LinerColors.Amber,
    onPrimary = LinerColors.OnAmber,
    background = LinerColors.Canvas,
    onBackground = LinerColors.Ink,
    surface = LinerColors.Surface,
    onSurface = LinerColors.Ink,
    surfaceVariant = LinerColors.SurfaceElevated,
    onSurfaceVariant = LinerColors.InkMuted,
    outline = LinerColors.Hairline
)

@Composable
fun LinerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = LinerDarkScheme,
        content = content
    )
}
