# TurboBrowser for Windows v2.0 (Standalone Desktop App)

This folder is **100% independent** from the Android APK (`android-project/`). You can push this folder + `.github/workflows/build-windows-exe.yml` directly to GitHub to build and download Windows `.exe` files automatically.

## What's New in v2.0
- **Downloads Manager (`Ctrl+J`)**: Real download progress, speed/size, Pause/Resume/Cancel, Open File, and Show in Folder.
- **Right-Click Context Menu**: Open links in same tab, new tab, or Private tab; Copy/Paste/Cut; Save Image; Copy Link; Inspect Element.
- **Find in Page (`Ctrl+F`)**: Instant floating search bar with live match count, Previous/Next, and Escape to close.
- **Fullscreen Video Mode (`F11` & HTML5 Fullscreen)**: Auto-hides the top bar when watching YouTube or videos in fullscreen.
- **Per-Tab Zoom (`Ctrl+=` / `Ctrl+-` / `Ctrl+0`) & Audio Mute (`Ctrl+M`)** with visual indicators.
- **Single-Instance Window Lock**: Double-clicking the shortcut focuses the existing window instead of spawning duplicates.
- **Upgraded Ad & Tracker Shield (60+ networks)** with live blocked-request counter.
- **Home Screen Wallpaper Themes**: Midnight Aurora, Deep Space, Ocean Glass, and Carbon Minimal.
- **Per-Space Cookie Clear**: Wipe cookies/storage for one Account Space without affecting others.
- **Friendly Offline/Load Error Page** with one-click Reload.

## Build & Download `.exe` (GitHub Actions)
1. Push this repo (with `windows-desktop/` and `.github/workflows/build-windows-exe.yml`) to GitHub.
2. Open **Actions → Build TurboBrowser Windows EXE → Run workflow**.
   - Choose `both`, `installer`, or `portable`.
   - Keep **Publish direct EXE download links to GitHub Releases** checked.
3. Download directly from:
   - **Releases → `windows-latest`** (direct `.exe` download links), or
   - **Actions → Run → Artifacts → `TurboBrowser-Windows-EXE`** (90-day retention, includes `SHA256SUMS.txt`).

## Run or Build Locally
```bash
cd windows-desktop
npm install
npm start            # Run TurboBrowser locally
npm run build:win    # Build Setup + Portable .exe into dist/
```
