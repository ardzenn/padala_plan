# PadalaPlan by ZENYX — Mobile Release Guide (Android & iOS via Capacitor)

PadalaPlan is already configured with Capacitor (`capacitor.config.ts`, `appId: "com.zenyx.padalaplan"`, `appName: "PadalaPlan"`, `webDir: "dist"`) and both native projects (`android/` and `ios/`) are generated and synced.

---

## Before Building a Production Native Binary

1. **Point the native app at your HTTPS backend API:**
   In local dev, the web app uses same-origin `/api/*`. For a standalone Android or iOS binary talking to your hosted backend, build with `VITE_API_BASE`:
   ```bash
   VITE_API_BASE=https://api.your-domain.com npm run cap:sync
   ```
   (Leave `VITE_API_BASE` unset if you want a 100% offline local-only mobile build.)

2. **Add your production domain to `CORS_ORIGINS`** on the backend if needed (`capacitor://localhost`, `http://localhost`, and `https://localhost` are already allowed by default).

---

## Part A — Android Release (Google Play Store / APK)

### Prerequisites
- **Android Studio** (Ladybug or newer) with Android SDK & JDK 17+ installed.

### Steps
1. Sync the latest web bundle into `android/`:
   ```bash
   npm run cap:sync
   ```
2. Open the native Android project in Android Studio:
   ```bash
   npx cap open android
   ```
   *(Or open the `android/` folder directly from Android Studio.)*
3. Wait for Gradle sync to finish, then test on an Android Emulator or USB device with **Run ▶**.
4. **Generate a Signed Release Bundle (AAB) for Google Play:**
   - In Android Studio, click **Build → Generate Signed App Bundle / APK…**
   - Choose **Android App Bundle** (required for Google Play) or **APK** (for direct sideload testing).
   - Click **Create new…** to generate a release keystore (`.jks`) — store the keystore file and passwords in 1Password; never commit them to git.
   - Select the **release** build variant and finish.
   - Output lands at `android/app/release/app-release.aab`.
5. **Upload to Google Play Console:**
   - Create app **PadalaPlan** (`com.zenyx.padalaplan`) in Google Play Console.
   - Complete Data Safety (no bank logins; optional email/budget sync), Privacy Policy URL, screenshots, and upload `app-release.aab` to Internal Testing → Production.

---

## Part B — iOS Release (TestFlight & Apple App Store)

### Prerequisites
- A **Mac running macOS** with **Xcode 15+**, **CocoaPods** or **Swift Package Manager** (Capacitor iOS is configured with SPM), and an **Apple Developer Program** account.

### Steps
1. Sync the latest web bundle into `ios/`:
   ```bash
   npm run cap:sync
   ```
2. Open the native iOS project in Xcode on your Mac:
   ```bash
   npx cap open ios
   ```
   *(Or open `ios/App/App.xcodeproj` directly in Xcode.)*
3. **Configure Signing & Bundle ID:**
   - Select the **App** target → **Signing & Capabilities**.
   - Pick your Apple Developer **Team** and confirm Bundle Identifier is `com.zenyx.padalaplan` (or your chosen reverse-domain ID).
4. **Test on Simulator or iPhone:**
   - Select an iPhone simulator or connected iPhone and press **⌘R**.
5. **Archive & Upload to App Store Connect / TestFlight:**
   - Set destination to **Any iOS Device (arm64)**.
   - Click **Product → Archive**.
   - In the Organizer window, click **Distribute App → App Store Connect → Upload**.
   - Once processed in App Store Connect, invite family testers via **TestFlight** or submit for App Review.
