# Installing PaceFlow on Android (your own build)

Expo Go is great for trying the app, but it can't track GPS with the screen locked.
Your own build of PaceFlow can. It's free with an Expo account, and the build runs
in Expo's cloud, so you don't need Android Studio.

## One-time setup

1. Create a free account at <https://expo.dev/signup>.
2. In PowerShell, inside the project folder:

   ```powershell
   cd D:\PaceFlow\PaceFlow-app
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   `init` links the project to your Expo account (it adds a project ID to `app.json`;
   commit that change).

## Build an installable APK

```powershell
npx eas-cli@latest build --platform android --profile preview
```

- The build takes about 10–20 minutes in the cloud (free tier builds may queue).
- When it finishes you get a link and a QR code. Open it on your phone, download the
  APK and install it. Android will ask you to allow installing from your browser.
- The **preview** build works on its own, with no computer or dev server needed. Rebuild it to
  get new phases.

### Optional: development build

For day-to-day development with instant reloads:

```powershell
npx eas-cli@latest build --platform android --profile development
```

Install it once, then run `npx expo start` and open the project from the installed
PaceFlow dev app instead of Expo Go.

## Maps

Without a key, Android builds use **OpenStreetMap** automatically. To use Google Maps:

1. In Google Cloud Console, create a project, enable **Maps SDK for Android** and
   create an API key. Restrict it to Android apps with package `com.paceflow.app` and
   your build's SHA-1 fingerprint (shown by `npx eas-cli credentials`).
2. Add it as an EAS environment variable (never commit it):

   ```powershell
   npx eas-cli@latest env:create --name GOOGLE_MAPS_ANDROID_API_KEY --value YOUR_KEY --environment preview --visibility sensitive
   ```

   For local builds, put it in `.env` instead (see `.env.example`).
3. Rebuild.

## First run on the phone

- When asked for location, choose **While using the app**, then on the GPS activity
  screen tap **Allow background location** and choose **Allow all the time**.
- Allow notifications (interval alerts and the "recording" notification).
- Samsung, Xiaomi, Oppo, OnePlus and similar phones aggressively stop background
  apps: Settings → Apps → PaceFlow → Battery → **Unrestricted**.

## Troubleshooting

### The app closes immediately when opened

Release builds are compiled differently from Expo Go. PaceFlow disables R8 code shrinking
(`expo-build-properties` in `app.json`) because shrinking can strip classes that native
libraries load at startup. If a build still closes on launch, capture the crash log:

1. On the phone: Settings → About phone → tap **Build number** 7 times, then
   Settings → System → Developer options → enable **USB debugging**.
2. On the PC: download **SDK Platform-Tools for Windows**
   (<https://developer.android.com/tools/releases/platform-tools>), unzip to `D:\platform-tools`,
   connect the phone by USB and accept the debugging prompt.
3. In PowerShell:

   ```powershell
   cd D:\platform-tools
   .\adb logcat -c
   # open PaceFlow on the phone and let it close, then:
   .\adb logcat -d -b crash > D:\paceflow-crash.txt
   ```

`D:\paceflow-crash.txt` names the exact failing component.
