# R2Y2 Fast Portal — Native Android Source Project

Package Name: `com.r2y2.fastportal`  
App Name: `R2Y2 Fast Portal`  
Target SDK: `34` | Min SDK: `24` | Language: `Kotlin` (AndroidX + Chrome Custom Tabs + `WebViewAssetLoader`)

This is a **standalone native Android browser project** — not a Chrome shortcut, not a PWA/WebAPK, and not a remote web-link wrapper. Compiled web UI assets are bundled offline inside `app/src/main/assets/www/` and served via `WebViewAssetLoader` from `https://appassets.androidplatform.net/`.

## Project Structure

```text
R2Y2-Fast-Portal-Android/
├── .github/workflows/build-apk.yml
├── app/
│   ├── build.gradle.kts
│   ├── proguard-rules.pro
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── assets/www/                 # Offline bundled UI assets
│       ├── java/com/r2y2/fastportal/
│       │   └── MainActivity.kt
│       └── res/
│           ├── layout/activity_main.xml
│           ├── mipmap-*/ic_launcher*.png
│           ├── values/{colors,strings,themes}.xml
│           └── xml/network_security_config.xml
├── gradle/wrapper/
│   ├── gradle-wrapper.jar
│   └── gradle-wrapper.properties
├── build.gradle.kts
├── settings.gradle.kts
├── gradle.properties
├── gradlew
└── gradlew.bat
```

## Option 1: Build APK automatically with GitHub Actions (No PC setup required)

1. Download **R2Y2-Fast-Portal-Android-Source.zip** from the app's Software Hub (or export from AI Studio) and unzip it.
2. Create a new repository on GitHub with default branch **`main`**.
3. Push the unzipped project files (making sure `.github/workflows/build-apk.yml` and `gradlew` are at the root of the repository).
4. Go to your GitHub repo → **Actions** tab → select **Build Android APK**.
5. The workflow runs automatically on push to `main` (or click **Run workflow** manually via `workflow_dispatch`).
6. Once the build finishes with a green checkmark, scroll to **Artifacts** and click **`R2Y2-Fast-Portal-APK`** to download `app-debug.apk`.

## Option 2: Build APK locally in Android Studio

1. Open **Android Studio** (JDK 17 bundled).
2. Click **File → Open** and choose this unzipped project folder.
3. Wait for Gradle Sync to finish.
4. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. Click **locate** in the notification, or find the APK at:
   `app/build/outputs/apk/debug/app-debug.apk`
