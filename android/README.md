# MyMusic — Native Kotlin Android Music Player

A fast, zero-copy local audio player built with **Kotlin 2.1**, **Jetpack Compose**, **AndroidX Media3 (ExoPlayer)**, **Room (WAL mode)**, and **Coil 3**.

## Features & icon
- **Adaptive Play + Lyric Lines icon** (`#E5A93C` amber mark on `#0D0D0F` obsidian canvas, with monochrome Android 13+ themed icon support).
- **Auto-scan on install & launch** across device `MediaStore` audio files with sidecar `.lrc` lyric discovery.
- **Library views**: Songs, Albums (grid & detail), **Artists** (grid & detail), Favorites, **Most Played**, Recent, and Playlists — with multi-field sorting and cross-search.
- **Now Playing controls**: synchronized click-to-seek lyrics with offset nudge, **Playback Speed** (`0.5×–2.0×`), **A–B Loop repeater**, and **Sleep Timer** (`15/30/45/60m` with live countdown).

## Performance highlights
- **Zero-copy `MediaStore` scanner** reads audio files straight off device storage without duplicating bytes.
- **Media3 ExoPlayer with audio offload** & tuned low-latency buffers for instant seeking, gapless transitions, and low battery draw.
- **Room database with Write-Ahead Logging (WAL)** + indexed columns for responsive reads while scanning thousands of tracks.
- **O(log n) binary-search LRC lyrics engine** paired with `derivedStateOf` and stable `LazyColumn` keys (`@Immutable` entities) for smooth 60/120Hz scrolling.
- **R8 minification & resource shrinking** enabled in `release` builds, plus `profileinstaller` for faster cold starts.

## Build & Run
1. Open the `android/` folder in **Android Studio Ladybug (or newer)**.
2. Let Gradle sync (JDK 17, Android SDK 35).
3. Run on a device/emulator, or build a release APK:
   ```bash
   ./gradlew assembleRelease
   ```

## Codemagic CI (APK Builder)
A root `codemagic.yaml` is included configured for `mac_mini_m2` with Java 17 and automatic Android SDK 35 / Gradle 8.10.2 setup:
- **MyMusic Android APK (Debug)**: builds an immediately installable APK (`android/app/build/outputs/apk/debug/*.apk`).
- **MyMusic Android APK (Release)**: builds an R8-shrunk release APK (unsigned by default; attach an Android keystore in Codemagic and uncomment `android_signing` to sign it automatically).
