# iOS (iPhone / iPad) Mobile Operator Guide

Your Personal AI Assistant installs directly on iPhone & iPad as a **Progressive Web App (PWA)** with full **Face ID / Touch ID** biometric unlock over HTTPS.

## 1. Install on iPhone / iPad
1. Open the hosted HTTPS URL of this app in **Safari**.
2. Tap the **Share** button → **Add to Home Screen**.
3. Launch it from your Home Screen for a full-screen native app experience.
4. Enable **Face ID / Touch ID** in the **Security** tab (requires HTTPS).

## 2. Voice App Launching with iOS Shortcuts
1. Open the **Shortcuts** app on iPhone.
2. Create a shortcut named after your custom assistant name (e.g. `"Hey Nova"`).
3. Add actions:
   - `Open URL`: your hosted assistant URL.
   - Or trigger native apps: `Open App → YouTube / Spotify / WhatsApp / Maps`.

## 3. Auto-Answer & Phone Call Announcements (Built-in iOS)
Apple iOS restricts third-party apps from silently picking up or muting cellular calls for privacy. You can combine this assistant with built-in iOS accessibility features:
- **Announce Calls**: `Settings → Phone → Announce Calls → Always` (speaks caller name aloud).
- **Auto-Answer Calls**: `Settings → Accessibility → Touch → Call Audio Routing → Auto-Answer Calls` (choose delay, e.g. 5 seconds, and default routing to **Speaker**).
- **Siri Voice Pickup**: Say *"Answer the call"* or *"Decline"* when wearing AirPods/hands-free.
