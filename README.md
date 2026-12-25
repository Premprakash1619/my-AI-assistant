# Personal AI Assistant (Mobile, PC & Laptop)

A zero-dependency, privacy-first, multilingual **Personal AI Assistant** built as an installable **Progressive Web App (PWA)** paired with **native PC/Laptop operator bridges** and **Mobile automation guides**.

## Quick Start

### Windows PC / Laptop (Recommended — Enables Full Biometrics & Native App Control)
1. Double-click `operators\windows\start-operator.bat`.
2. Your browser will open `http://127.0.0.1:8787` automatically.
3. Because it runs on `localhost`, **Windows Hello / Biometrics**, **Microphone persistence**, **Offline PWA install**, and **real Windows app launching** (`Calculator`, `Notepad`, `File Explorer`, `VS Code`, `Chrome`, `Spotify`, system volume/media keys) all work out of the box!

### Quick Direct Open (No Server)
- Simply double-click `index.html` in Chrome, Edge, or Safari. (Note: browsers restrict WebAuthn Biometrics on `file://`; use the operator script or HTTPS for biometrics.)

### macOS / Linux PC & Laptop
```bash
bash operators/unix/assistant-operator.sh
```

### Android & iOS Mobile
- Host on HTTPS (or local secure server) and install to your Home Screen from Chrome (Android) or Safari (iOS).
- See `operators/mobile/android-shortcuts.md` and `operators/mobile/ios-shortcuts.md` for OS-level cellular call automation & app deep links.

## Features Included
- **Voice-Guided Registration Wizard**: First-run interactive setup where the assistant speaks and helps register your details, language, voice gender, custom assistant name, distance mode, and optional PIN.
- **Far-Field / Distance Voice Control**: Selectable `Near`, `Room`, and `Far` microphone gain boost with Web Audio compressor, live audio level meter, and continuous wake-word listening.
- **All World Languages (Voice & Typing)**: 100+ world language locales (including Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, Arabic, Urdu, Hebrew, Chinese, Japanese, Korean, Spanish, French, German, Russian, Portuguese, Swahili, and more), auto script detection, automatic RTL layout, and optional Gemini / OpenAI / Ollama LLM API integration.
- **Male & Female Voice Selection**: Instant toggle with automatic locale matching, OS voice picker, pitch/rate/volume sliders, and live preview.
- **Instant Customizable Assistant Name**: Rename anytime via the top bar badge, Settings, or voice command (`"Change your name to Jarvis"`). Keeps a revertible name history.
- **App & Video Operator + Mid-Use Interrupts**: Say `"Open YouTube"`, `"Play video ..."`, or use the built-in Calculator, Notes, Clock, Camera, or Demo Video Player. Say `"Pause"`, `"Stop"`, `"Resume"`, `"Mute"`, or use the floating Mini-HUD right in the middle of watching or using an app!
- **Daily News (All Categories) & Location-Based Weather / Climate**: Live daily news across 11 categories (Top, World, National/Local, Technology, Business, Sports, Science, Health, Entertainment, Politics, Climate) with 12 regional editions, search, bookmarks, and read-aloud headlines; plus GPS/city-based live Weather, Climate Zone, Air Quality (AQI), UV index, 7-day forecast, and smart advice via Open-Meteo (free, no API key required) — try saying `"Daily briefing"`, `"Weather report"`, `"Weather in Chennai"`, or `"Tech news"`.
- **Smart Phone Call Recognition & Auto-Answer**: Live ringtone simulator + auto-answer timer (`Off` / `VIP` / `Hands-Free` / `All`), owner voiceprint verification, `"pickup"` / `"answer it"` / `"mute"` / `"speaker"` / `"hold"` / `"decline"` voice commands, AI Call Screening, Spam Guard, DND with Emergency Bypass, Quick SMS Reply, and Call History logs.
- **Security & Biometrics**: WebAuthn passkeys (Fingerprint / Face ID / Windows Hello), PBKDF2 SHA-256 PIN lock with lockout protection, Auto-Lock timer, Privacy Mode, AES-256-GCM encrypted backup export/import, and Security Audit Log.
- **History, Profile & Settings**: Searchable/filterable/starable history (JSON/CSV export), full user profile + local voiceprint enrollment, Dark/Light/High-Contrast themes, and environment awareness.

## Project Structure
```
index.html                              # Main responsive PWA shell
manifest.json                           # Installable app manifest
sw.js                                   # Offline-first service worker
assets/
  icon.svg                              # App vector icon
  styles.css                            # Responsive design system
js/
  languages.js                          # 100+ world languages, RTL & multilingual phrases
  storage.js                            # State persistence & Web Crypto PBKDF2 / AES-GCM
  security.js                           # WebAuthn biometrics, PIN lock & audit trail
  voice-engine.js                       # Far-field mic gain, wake-word, TTS & voiceprint
  assistant-core.js                     # Intent parser, apps/videos, rename & optional LLM
  calls-engine.js                       # Smart calls, ringtone, auto-answer & AI screening
  app.js                                # UI controller, onboarding & media stage
operators/
  windows/assistant-operator.ps1        # Native Windows PowerShell operator bridge
  windows/start-operator.bat            # One-click Windows launcher
  unix/assistant-operator.sh            # macOS / Linux operator bridge
  mobile/android-shortcuts.md           # Android Tasker/Termux call & app guide
  mobile/ios-shortcuts.md               # iOS Shortcuts & auto-answer guide
```
