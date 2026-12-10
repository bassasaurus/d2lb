# Startup artwork and splash handoff

The native splash and React Native startup screen use the same transparent light/dark PNG assets. Their vector source, colors, and platform canvas widths live in `app/startup/startupConfig.json`.

- iOS uses a 456-point canvas.
- Android uses a 288-dp canvas; the visible mark stays inside Android's 192-dp circular safe area.
- The animated logo begins at that platform's native size, then shrinks to the existing final size.
- The opening frame matches the device's launch appearance. If a saved app preference differs, the background/logo crossfade toward that preference during the animation.

Native auto-hide is prevented at module load. Layout and image decode must both finish, followed by two animation frames, before the native splash is hidden. Animation begins after that handoff; session restoration and network sync are independent. Reduced Motion skips the shrinking animation. Unmounting cancels stale handoffs.

Regenerate committed PNGs after changing the vector with `python scripts/generate-startup-assets.py` in an authoring environment containing ReportLab, Pillow, and Poppler (`pdftoppm`). These tools are not app/build dependencies. App icons are separate and are not changed.

Focused tests: `node --test tests/splashHandoff.test.mjs tests/appVersion.test.mjs tests/updatePresentation.test.mjs tests/theme.test.mjs tests/flightWindow.test.mjs`.

The development simulator can show the JavaScript animation and first-sync UI. Native splash assets require a subsequent native build and cold-launch verification on iOS/Android; reloading Expo does not replace the installed native splash.

References: [Expo splash-screen control](https://docs.expo.dev/versions/latest/sdk/splash-screen/) and [Android splash-screen sizing](https://developer.android.com/develop/ui/views/launch/splash-screen).
