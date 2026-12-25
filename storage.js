(function () {
  window.AssistantApp = window.AssistantApp || {};

  const STORAGE_KEY = 'personal_ai_assistant_state_v1';

  const DEFAULT_APPS = [
    { id: 'youtube', name: 'YouTube', icon: '▶️', category: 'Video', webUrl: 'https://www.youtube.com', mobileScheme: 'youtube://', winCmd: 'https://www.youtube.com' },
    { id: 'spotify', name: 'Spotify', icon: '🎵', category: 'Music', webUrl: 'https://open.spotify.com', mobileScheme: 'spotify://', winCmd: 'spotify:' },
    { id: 'whatsapp', name: 'WhatsApp', icon: '💬', category: 'Chat', webUrl: 'https://web.whatsapp.com', mobileScheme: 'whatsapp://', winCmd: 'whatsapp:' },
    { id: 'gmail', name: 'Gmail', icon: '📧', category: 'Email', webUrl: 'https://mail.google.com', mobileScheme: 'googlegmail://', winCmd: 'https://mail.google.com' },
    { id: 'maps', name: 'Google Maps', icon: '🗺️', category: 'Travel', webUrl: 'https://maps.google.com', mobileScheme: 'geo:0,0', winCmd: 'https://maps.google.com' },
    { id: 'netflix', name: 'Netflix', icon: '🎬', category: 'Video', webUrl: 'https://www.netflix.com', mobileScheme: 'nflx://', winCmd: 'https://www.netflix.com' },
    { id: 'calendar', name: 'Calendar', icon: '📅', category: 'Work', webUrl: 'https://calendar.google.com', mobileScheme: 'calshow://', winCmd: 'outlookcal:' },
    { id: 'calculator', name: 'Calculator', icon: '🧮', category: 'Utility', internal: 'calculator', winCmd: 'calc.exe' },
    { id: 'notes', name: 'Notes', icon: '📝', category: 'Utility', internal: 'notes', winCmd: 'notepad.exe' },
    { id: 'camera', name: 'Camera', icon: '📷', category: 'Device', internal: 'camera', winCmd: 'microsoft.windows.camera:' },
    { id: 'clock', name: 'Clock & Timer', icon: '⏱️', category: 'Utility', internal: 'clock', winCmd: 'ms-clock:' },
    { id: 'files', name: 'File Explorer', icon: '📁', category: 'System', webUrl: null, winCmd: 'explorer.exe' },
    { id: 'vscode', name: 'VS Code', icon: '💻', category: 'Dev', mobileScheme: 'vscode://', webUrl: 'https://vscode.dev', winCmd: 'code' },
    { id: 'zoom', name: 'Zoom', icon: '📹', category: 'Meeting', mobileScheme: 'zoommtg://', webUrl: 'https://zoom.us/join', winCmd: 'zoommtg:' },
    { id: 'telegram', name: 'Telegram', icon: '✈️', category: 'Chat', mobileScheme: 'tg://', webUrl: 'https://web.telegram.org', winCmd: 'tg:' },
    { id: 'browser', name: 'Chrome / Web', icon: '🌐', category: 'System', webUrl: 'https://www.google.com', winCmd: 'msedge' }
  ];

  const DEFAULT_CONTACTS = [
    { id: 'c1', name: 'Mom', phone: '+1-555-0101', relation: 'Family', vip: true, blocked: false },
    { id: 'c2', name: 'Manager (Alex)', phone: '+1-555-0142', relation: 'Work', vip: true, blocked: false },
    { id: 'c3', name: 'Delivery Partner', phone: '+1-555-0199', relation: 'Service', vip: false, blocked: false },
    { id: 'c4', name: 'Suspected Spam', phone: '+1-800-555-0188', relation: 'Spam', vip: false, blocked: true }
  ];

  function getDefaultState() {
    return {
      version: 1,
      onboardingComplete: false,
      assistant: {
        name: 'Nova',
        nameHistory: [{ name: 'Nova', changedAt: new Date().toISOString() }],
        wakeWordEnabled: false,
        voiceGender: 'female', // 'female' | 'male'
        voiceURI: '',
        rate: 1.0,
        pitch: 1.0,
        volume: 1.0,
        distanceMode: 'room', // 'near' | 'room' | 'far'
        autoSpeak: true,
        duckAudioOnSpeak: true,
        handsFreeActive: false
      },
      language: {
        selected: 'en-US',
        autoDetect: true
      },
      profile: {
        fullName: '',
        nickname: '',
        email: '',
        phone: '',
        dob: '',
        city: '',
        profession: '',
        emergencyContactName: '',
        emergencyContactPhone: '',
        greetingStyle: 'friendly',
        voicePassphrase: 'my voice unlock',
        voiceprintProfile: null // { meanPitch, meanEnergy, sampleCount, enrolledAt }
      },
      security: {
        pinHash: null,
        pinSalt: null,
        biometricEnabled: false,
        biometricCredentialId: null,
        requireUnlockOnStart: false,
        autoLockMinutes: 0,
        privacyMode: false,
        voiceVerifyCalls: false,
        failedAttempts: 0,
        lockedUntil: 0,
        auditLog: []
      },
      calls: {
        autoAnswerMode: 'off', // 'off' | 'vip' | 'all' | 'handsfree'
        autoAnswerDelaySec: 5,
        autoSpeakerOnAnswer: true,
        screenUnknownCallers: true,
        blockSpam: true,
        dndEnabled: false,
        emergencyBypass: true,
        quickSmsReply: "Hi, I'm busy right now. I'll call you back soon!",
        contacts: DEFAULT_CONTACTS,
        logs: []
      },
      ai: {
        provider: 'local', // 'local' | 'gemini' | 'openai' | 'ollama'
        apiKey: '',
        model: '',
        endpoint: ''
      },
      operator: {
        bridgeUrl: 'http://127.0.0.1:8787',
        enabled: true,
        token: ''
      },
      ui: {
        theme: 'dark',
        themeId: 'midnight',
        customPrimary: '',
        customAccent: '',
        wallpaperDataUrl: '',
        wallpaperBlur: 6,
        wallpaperDim: 0.45,
        highContrast: false,
        fontScale: 1
      },
      weather: {
        unit: 'C',
        savedCity: '',
        lastReport: null
      },
      news: {
        category: 'top',
        edition: 'IN-en',
        savedArticles: [],
        lastArticles: [],
        lastFetchedAt: null
      },
      notes: '',
      history: [],
      customApps: []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return getDefaultState();
      const parsed = JSON.parse(raw);
      return deepMerge(getDefaultState(), parsed);
    } catch {
      return getDefaultState();
    }
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      console.error('Failed to save state:', err);
      return false;
    }
  }

  function deepMerge(base, patch) {
    if (!patch || typeof patch !== 'object') return base;
    const out = Array.isArray(base) ? [...base] : { ...base };
    for (const key of Object.keys(patch)) {
      if (
        patch[key] &&
        typeof patch[key] === 'object' &&
        !Array.isArray(patch[key]) &&
        base[key] &&
        typeof base[key] === 'object' &&
        !Array.isArray(base[key])
      ) {
        out[key] = deepMerge(base[key], patch[key]);
      } else {
        out[key] = patch[key];
      }
    }
    return out;
  }

  // ---- Web Crypto Helpers ----
  function bufToBase64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToBuf(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  async function hashSecret(secret, saltBase64) {
    const enc = new TextEncoder();
    const salt = saltBase64 ? new Uint8Array(base64ToBuf(saltBase64)) : crypto.getRandomValues(new Uint8Array(16));
    if (window.crypto && crypto.subtle) {
      const keyMat = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' },
        keyMat,
        256
      );
      return { hash: bufToBase64(bits), salt: bufToBase64(salt) };
    }
    // Fallback only if subtle crypto is unavailable (e.g. non-secure HTTP)
    let h = 2166136261;
    const str = secret + ':' + bufToBase64(salt);
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return { hash: 'fb_' + (h >>> 0).toString(16), salt: bufToBase64(salt) };
  }

  async function deriveAesKey(password, saltBytes) {
    const enc = new TextEncoder();
    const keyMat = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: saltBytes, iterations: 120000, hash: 'SHA-256' },
      keyMat,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function exportEncryptedBackup(state, password) {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), state });
    if (!window.crypto || !crypto.subtle || !password) {
      return JSON.stringify({ encrypted: false, exportedAt: new Date().toISOString(), state }, null, 2);
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(password, salt);
    const enc = new TextEncoder().encode(payload);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc);
    return JSON.stringify({
      encrypted: true,
      cipher: 'AES-256-GCM',
      salt: bufToBase64(salt),
      iv: bufToBase64(iv),
      data: bufToBase64(cipher)
    }, null, 2);
  }

  async function importEncryptedBackup(rawJson, password) {
    const parsed = JSON.parse(rawJson);
    if (!parsed.encrypted) {
      if (!parsed.state) throw new Error('Invalid backup format');
      return deepMerge(getDefaultState(), parsed.state);
    }
    if (!password) throw new Error('Password required for encrypted backup');
    const key = await deriveAesKey(password, new Uint8Array(base64ToBuf(parsed.salt)));
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(base64ToBuf(parsed.iv)) },
      key,
      base64ToBuf(parsed.data)
    );
    const decoded = JSON.parse(new TextDecoder().decode(plain));
    return deepMerge(getDefaultState(), decoded.state);
  }

  function resetAll() {
    localStorage.removeItem(STORAGE_KEY);
    return getDefaultState();
  }

  window.AssistantApp.Storage = {
    STORAGE_KEY,
    DEFAULT_APPS,
    DEFAULT_CONTACTS,
    getDefaultState,
    loadState,
    saveState,
    resetAll,
    hashSecret,
    exportEncryptedBackup,
    importEncryptedBackup,
    bufToBase64,
    base64ToBuf
  };
})();
