# Build PoseFit as an Android APK

PoseFit builds as a static React + Vite single-page application (SPA). `npm run build` emits a fully static `dist/` folder that Capacitor bundles inside the Android APK. Supabase (authentication and workout persistence) is reached over HTTPS at runtime.

## Prerequisites

1. [Android Studio](https://developer.android.com/studio) (includes Android SDK and Java 21 / 17).
2. [Node.js 20+](https://nodejs.org) and npm.
3. A configured Supabase project with `.env` populated from `.env.example` (see `README.md`).

## Build the Debug APK

```bash
npm install
npm run build                    # emits dist/ (static SPA bundle)
npx cap sync android             # copies dist/ into the Android project
cd android
./gradlew assembleDebug          # Windows: .\gradlew.bat assembleDebug
```

The installable APK is generated at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Transfer it to your Android device (or install via `adb install android/app/build/outputs/apk/debug/app-debug.apk`).

## Rebuilding After Code Changes

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug          # Windows: .\gradlew.bat assembleDebug
```

## Notes

- **Authentication & data** require an active internet connection and valid Supabase configuration.
- **Pose detection** loads the MediaPipe PoseLandmarker WASM runtime and model from a CDN on first workout launch; internet access is required the first time a device loads the model.
- **Camera permission** is requested by Android on the first workout launch. If denied, re-enable it under Android Settings → Apps → PoseFit → Permissions.
- **Release builds**: Use `assembleRelease` and sign the APK/AAB with your own release keystore (do not commit `.jks`/`.keystore` files to Git).
