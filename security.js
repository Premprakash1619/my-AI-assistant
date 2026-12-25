(function () {
  window.AssistantApp = window.AssistantApp || {};
  const Storage = window.AssistantApp.Storage;

  let idleTimer = null;
  let onLockCallback = null;

  function addAudit(state, event, level = 'info') {
    state.security.auditLog = state.security.auditLog || [];
    state.security.auditLog.unshift({
      id: Date.now() + Math.random().toString(16).slice(2, 6),
      event,
      level,
      at: new Date().toISOString()
    });
    if (state.security.auditLog.length > 60) state.security.auditLog.length = 60;
    Storage.saveState(state);
  }

  function isBiometricSupported() {
    return !!(window.isSecureContext && window.PublicKeyCredential && navigator.credentials);
  }

  async function registerBiometric(state) {
    if (!isBiometricSupported()) {
      throw new Error('Biometric WebAuthn requires HTTPS or localhost (e.g., via the Windows PC operator server).');
    }
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const displayName = state.profile.fullName || 'Assistant Owner';
    const userName = state.profile.email || 'owner@local.assistant';

    const credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: `${state.assistant.name} Personal AI` },
        user: { id: userId, name: userName, displayName },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },  // ES256
          { type: 'public-key', alg: -257 } // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required'
        },
        timeout: 60000
      }
    });

    state.security.biometricEnabled = true;
    state.security.biometricCredentialId = Storage.bufToBase64(credential.rawId);
    addAudit(state, 'Biometric passkey registered (Fingerprint / Face ID / Hello)', 'success');
    return true;
  }

  async function verifyBiometric(state) {
    if (!isBiometricSupported() || !state.security.biometricCredentialId) {
      throw new Error('No biometric passkey registered on this device.');
    }
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const credId = Storage.base64ToBuf(state.security.biometricCredentialId);
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ id: credId, type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    if (!assertion) throw new Error('Biometric verification failed.');
    state.security.failedAttempts = 0;
    state.security.lockedUntil = 0;
    addAudit(state, 'Unlocked via biometric verification', 'success');
    return true;
  }

  async function setPin(state, pin) {
    if (!pin || pin.length < 4) throw new Error('PIN must be at least 4 digits/characters.');
    const { hash, salt } = await Storage.hashSecret(String(pin));
    state.security.pinHash = hash;
    state.security.pinSalt = salt;
    addAudit(state, 'Security PIN updated (PBKDF2 SHA-256)', 'success');
    return true;
  }

  async function verifyPin(state, pin) {
    const now = Date.now();
    if (state.security.lockedUntil && now < state.security.lockedUntil) {
      const secs = Math.ceil((state.security.lockedUntil - now) / 1000);
      throw new Error(`Too many failed attempts. Try again in ${secs}s.`);
    }
    if (!state.security.pinHash) return true;
    const { hash } = await Storage.hashSecret(String(pin), state.security.pinSalt);
    if (hash === state.security.pinHash) {
      state.security.failedAttempts = 0;
      state.security.lockedUntil = 0;
      addAudit(state, 'Unlocked via PIN', 'success');
      return true;
    }
    state.security.failedAttempts = (state.security.failedAttempts || 0) + 1;
    if (state.security.failedAttempts >= 5) {
      state.security.lockedUntil = now + 30000;
      addAudit(state, 'Temporary 30s lockout after 5 failed PIN attempts', 'danger');
    } else {
      addAudit(state, `Failed PIN attempt (${state.security.failedAttempts}/5)`, 'warning');
    }
    Storage.saveState(state);
    return false;
  }

  function startAutoLockWatcher(getState, lockFn) {
    onLockCallback = lockFn;
    const reset = () => {
      if (idleTimer) clearTimeout(idleTimer);
      const st = getState();
      const mins = Number(st.security.autoLockMinutes || 0);
      const hasLock = st.security.pinHash || st.security.biometricEnabled;
      if (mins > 0 && hasLock) {
        idleTimer = setTimeout(() => {
          if (onLockCallback) onLockCallback('Auto-locked after inactivity');
        }, mins * 60 * 1000);
      }
    };
    ['pointerdown', 'keydown', 'touchstart', 'mousemove'].forEach((ev) => {
      window.addEventListener(ev, reset, { passive: true });
    });
    reset();
  }

  function getSecurityScore(state) {
    let score = 20; // Base local isolation
    const items = [];
    if (state.security.pinHash) {
      score += 25;
      items.push({ label: 'Hashed PIN Lock (PBKDF2 SHA-256)', ok: true });
    } else {
      items.push({ label: 'PIN Lock not configured', ok: false });
    }
    if (state.security.biometricEnabled) {
      score += 25;
      items.push({ label: 'Biometric Passkey (WebAuthn)', ok: true });
    } else {
      items.push({ label: isBiometricSupported() ? 'Biometric ready — not enabled' : 'Biometric needs HTTPS/localhost', ok: false });
    }
    if (state.profile.voiceprintProfile) {
      score += 15;
      items.push({ label: 'Owner Voiceprint Enrolled', ok: true });
    } else {
      items.push({ label: 'Voiceprint not enrolled', ok: false });
    }
    if (window.isSecureContext) {
      score += 10;
      items.push({ label: 'Secure Browser Context (HTTPS/localhost)', ok: true });
    } else {
      items.push({ label: 'Opened via file:// or HTTP (run operator server for full WebAuthn)', ok: false });
    }
    if (state.security.autoLockMinutes > 0) {
      score += 5;
      items.push({ label: `Auto-lock enabled (${state.security.autoLockMinutes} min)`, ok: true });
    }
    return { score: Math.min(100, score), items };
  }

  window.AssistantApp.Security = {
    addAudit,
    isBiometricSupported,
    registerBiometric,
    verifyBiometric,
    setPin,
    verifyPin,
    startAutoLockWatcher,
    getSecurityScore
  };
})();
