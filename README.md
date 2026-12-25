# Personal AI Assistant — Native Android App (APK)

This is a **real native Android (Kotlin) app** that embeds your Personal AI Assistant **offline inside the app** (no browser link required!) and adds real OS-level incoming call control:

- **Works without any website link** (`file:///android_asset/www/index.html`).
- **Announces incoming callers aloud** using Android `TextToSpeech` (male/female voice + 100+ languages).
- **Voice commands during incoming calls:** say **`"lift"`**, **`"pickup"`**, **`"answer"`**, **`"mute"`**, **`"speaker"`**, or **`"decline"`** / **`"cut"`** to control real cellular calls (`TelecomManager.acceptRingingCall()` / `endCall()` / `AudioManager`).
- **Auto-answer mode** (syncs with your in-app Smart Calls settings: delay timer, auto-speaker, assistant name, language, voice gender).
- **Opens real installed Android apps** (YouTube, Spotify, WhatsApp, Telegram, Gmail, Maps, Netflix, Zoom, Chrome, Calculator, or any app by name).
- **Notification controls:** Lift / Answer, Mute, Decline, and Stop buttons directly in the notification shade.

---

## Easiest Way to Get Your `.apk` (Free Cloud Build via GitHub Actions)

You do **not** need Android Studio or Java on your PC!

1. Upload the **`android-app`** folder and **`.github/workflows/build-apk.yml`** to your GitHub repository (`my-AI-assistant`).
2. On your GitHub repository page, click the **Actions** tab at the top.
3. Click **Build Android APK** → wait ~2–4 minutes until the green checkmark ✅ appears.
4. Click the finished workflow run → scroll to **Artifacts** → download **`Personal-AI-Assistant-APK`**.
5. Unzip it on your phone to get **`app-debug.apk`** → tap to install (allow *"Install unknown apps"* when prompted).

---

## First-Time Android Setup After Installing

1. Open **Personal AI Assistant** from your app drawer.
2. Tap **Allow** on the permission prompts:
   - **Microphone** (voice commands & call pickup)
   - **Phone / Call Logs** (detect incoming calls & lift/decline)
   - **Contacts** (announce caller's saved name instead of only number)
   - **Location** (local Weather & Climate report)
   - **Notifications** (keeps background call assistant active)
3. **Important (Battery Optimization):** Go to **Settings → Apps → Personal AI Assistant → Battery → Unrestricted** so Android doesn't put the call listener to sleep.
4. If Android 13/14 blocks any permission for a sideloaded APK: **Settings → Apps → Personal AI Assistant → ⋮ (top right) → Allow restricted settings**.

---

## Build Locally in Android Studio (Optional)
Open the `android-app/` folder in **Android Studio**, let Gradle sync, and click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
