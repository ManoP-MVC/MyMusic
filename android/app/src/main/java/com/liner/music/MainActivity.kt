package com.liner.music

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalView
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import com.liner.music.ui.LinerApp
import com.liner.music.ui.PlayerViewModel
import com.liner.music.ui.theme.LinerColors
import com.liner.music.ui.theme.LinerTheme

class MainActivity : ComponentActivity() {
    private val viewModel: PlayerViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        LinerColors.loadSavedTheme(this)
        enableEdgeToEdge()

        val permission = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            Manifest.permission.READ_MEDIA_AUDIO
        } else {
            Manifest.permission.READ_EXTERNAL_STORAGE
        }

        setContent {
            val activeTheme = LinerColors.activeTheme
            val view = LocalView.current
            SideEffect {
                val controller = WindowCompat.getInsetsController(window, view)
                controller.isAppearanceLightStatusBars = activeTheme.palette.isLight
                controller.isAppearanceLightNavigationBars = activeTheme.palette.isLight
            }

            LinerTheme(preset = activeTheme) {
                var hasPermission by remember {
                    mutableStateOf(
                        ContextCompat.checkSelfPermission(this, permission) ==
                            PackageManager.PERMISSION_GRANTED
                    )
                }
                var askedOnLaunch by rememberSaveable { mutableStateOf(false) }

                val permissionLauncher = rememberLauncherForActivityResult(
                    ActivityResultContracts.RequestPermission()
                ) { granted ->
                    hasPermission = granted
                    if (granted) {
                        viewModel.scanLibrary()
                    }
                }

                val lyricsPicker = rememberLauncherForActivityResult(
                    ActivityResultContracts.OpenDocument()
                ) { uri ->
                    val trackId = viewModel.playback.value.currentTrack?.id
                        ?: return@rememberLauncherForActivityResult
                    if (uri != null) {
                        val text = runCatching {
                            contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }
                        }.getOrNull()
                        if (!text.isNullOrBlank()) {
                            viewModel.saveLyrics(trackId, text, 0L)
                        }
                    }
                }

                // Automatically request permission on fresh install and scan device audio on every app launch
                LaunchedEffect(Unit) {
                    if (hasPermission) {
                        viewModel.scanLibrary()
                    } else if (!askedOnLaunch) {
                        askedOnLaunch = true
                        permissionLauncher.launch(permission)
                    }
                }

                LinerApp(
                    viewModel = viewModel,
                    hasAudioPermission = hasPermission,
                    onRequestPermission = { permissionLauncher.launch(permission) },
                    onImportLyricsClick = { lyricsPicker.launch(arrayOf("text/*", "application/octet-stream")) }
                )
            }
        }
    }
}
