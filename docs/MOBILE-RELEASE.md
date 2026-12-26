# PadalaPlan by ZENYX — Mobile Release Guide (Android & iOS via Capacitor)

> **Not needed for the free version.** People can install PadalaPlan from the browser at no cost. Google Play and Apple
> both charge developer fees. The native apps have also not been tested with the no-server version: file downloads
> (backup and CSV) and the share sheet need checking inside the Capacitor WebView first.

PadalaPlan is already configured with Capacitor (`capacitor.config.ts`, `appId: "com.zenyx.padalaplan"`, `appName: "PadalaPlan"`, `webDir: "dist"`) and both native projects (`android/` and `ios/`) are generated and synced.

---

## Before Building a Production Native Binary

Shared links must point to a public website. Set its address when building:
```bash
VITE_PUBLIC_URL=https://your-site.pages.dev npm run cap:sync
```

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
   - Complete Data Safety (records stay on the device; users may share them by link), Privacy Policy URL, screenshots, and upload `app-release.aab` to Internal Testing → Production.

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
