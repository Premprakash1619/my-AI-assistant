# Android Mobile Operator Guide

Your Personal AI Assistant works on Android right away as an installable **Progressive Web App (PWA)**, and can be paired with **Tasker** or **Termux** for system-level phone call pickup, mute, and app launching.

## 1. Install the Assistant App on Android
1. Host this folder on HTTPS (e.g. GitHub Pages, Netlify, Cloudflare Pages) or run it on your local network from PC.
2. Open the URL in **Chrome for Android**.
3. Tap **⋮ Menu → Add to Home screen / Install app**.
4. Open **Settings → Biometrics** to enable **Fingerprint / Face Unlock** (WebAuthn works natively over HTTPS).

## 2. Voice-Controlled Phone Calls (Real Telephony)
Browsers cannot answer cellular phone calls directly for OS security reasons. To enable **real cellular auto-answer, pickup, mute, speaker, and decline** on Android:

### Option A: Tasker (No Root Required)
1. Install **Tasker** from Google Play.
2. Create Profile: **Event → Phone → Phone Ringing**.
3. Add Task Actions:
   - Announce Caller (`Say` action using your assistant's language/gender).
   - Start `Get Voice` action and listen for `"pickup"`, `"answer it"`, `"mute"`, `"decline"`.
   - If `%gv_heard ~ *pickup*` or `*answer*` → **Take Call** + **Speakerphone On**.
   - If `%gv_heard ~ *mute*` → **Mic Mute (On)**.
   - If `%gv_heard ~ *decline*` → **End Call**.
   - Optional Auto-Answer: **Wait 5 seconds** → **Take Call** (restrict to Contact Group `VIP`).

### Option B: MacroDroid (Easy Free Alternative)
- Trigger: `Call Incoming` (Select VIP contacts or All)
- Action: `Speak Text` → `Wait 3s` → `Answer Call` → `Speakerphone ON`

## 3. Native App Deep-Links Supported by the Assistant
| App | Deep-Link Scheme |
| --- | --- |
| YouTube | `youtube://` |
| Spotify | `spotify://` |
| WhatsApp | `whatsapp://` |
| Telegram | `tg://` |
| Gmail | `googlegmail://` |
| Google Maps | `geo:0,0` |
| Phone Dialer | `tel:+1234567890` |
| Zoom | `zoommtg://` |
