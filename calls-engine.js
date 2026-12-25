(function () {
  window.AssistantApp = window.AssistantApp || {};
  const Lang = window.AssistantApp.Languages;
  const Voice = window.AssistantApp.Voice;
  const Storage = window.AssistantApp.Storage;

  let activeCall = null; // { id, caller, phone, status, muted, speaker, onHold, startedAt, durationSec, isVip, isSpam, transcript }
  let ringCtx = null;
  let ringTimer = null;
  let autoAnswerTimer = null;
  let durationTimer = null;
  let countdownSec = 0;

  let callbacks = {
    getState: () => ({}),
    onUpdate: () => {},
    onLog: () => {}
  };

  function configure(cb) {
    callbacks = { ...callbacks, ...cb };
  }

  function startRingtone() {
    stopRingtone();
    const playChime = () => {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ringCtx = ringCtx || new AC();
        if (ringCtx.state === 'suspended') ringCtx.resume();
        const now = ringCtx.currentTime;
        const osc1 = ringCtx.createOscillator();
        const osc2 = ringCtx.createOscillator();
        const gain = ringCtx.createGain();
        osc1.frequency.value = 440;
        osc2.frequency.value = 480;
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.14, now + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(ringCtx.destination);
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.95);
        osc2.stop(now + 0.95);
        if (navigator.vibrate) navigator.vibrate([300, 180, 300]);
      } catch {}
    };
    playChime();
    ringTimer = setInterval(playChime, 2600);
  }

  function stopRingtone() {
    if (ringTimer) {
      clearInterval(ringTimer);
      ringTimer = null;
    }
    if (navigator.vibrate) navigator.vibrate(0);
  }

  function clearTimers() {
    stopRingtone();
    if (autoAnswerTimer) {
      clearInterval(autoAnswerTimer);
      autoAnswerTimer = null;
    }
    if (durationTimer) {
      clearInterval(durationTimer);
      durationTimer = null;
    }
    countdownSec = 0;
  }

  function triggerIncomingCall(preset) {
    if (activeCall && activeCall.status !== 'ended') return activeCall;

    const state = callbacks.getState();
    const contacts = state.calls?.contacts || [];
    const contact = preset || contacts[0] || { name: 'Unknown Caller', phone: '+1-555-0123', vip: false, blocked: false };
    const locale = Lang.resolveLocale(state.language?.selected, '');
    const isEmergency = contact.phone && state.profile?.emergencyContactPhone && contact.phone === state.profile.emergencyContactPhone;

    // Spam auto-block check
    if (contact.blocked && state.calls?.blockSpam) {
      const logEntry = {
        id: 'call_' + Date.now(),
        caller: contact.name,
        phone: contact.phone,
        status: 'Blocked (Spam)',
        durationSec: 0,
        at: new Date().toISOString(),
        transcript: 'Auto-blocked by AI Spam Guard.'
      };
      state.calls.logs.unshift(logEntry);
      Storage.saveState(state);
      callbacks.onLog(logEntry);
      Voice.speak(`Blocked suspected spam call from ${contact.name}.`, locale);
      return null;
    }

    // DND check (allow emergency bypass)
    if (state.calls?.dndEnabled && !(state.calls?.emergencyBypass && isEmergency)) {
      const logEntry = {
        id: 'call_' + Date.now(),
        caller: contact.name,
        phone: contact.phone,
        status: 'Silenced (DND)',
        durationSec: 0,
        at: new Date().toISOString(),
        transcript: 'Do Not Disturb active — call silenced.'
      };
      state.calls.logs.unshift(logEntry);
      Storage.saveState(state);
      callbacks.onLog(logEntry);
      return null;
    }

    activeCall = {
      id: 'call_' + Date.now(),
      caller: contact.name,
      phone: contact.phone || 'Unknown',
      relation: contact.relation || (contact.vip ? 'VIP' : 'Unknown'),
      isVip: !!contact.vip,
      isSpam: !!contact.blocked,
      status: 'ringing',
      muted: false,
      speaker: !!state.calls?.autoSpeakerOnAnswer,
      onHold: false,
      startedAt: null,
      durationSec: 0,
      autoAnswerIn: 0,
      transcript: `Incoming call from ${contact.name}. Listening for your voice command...`
    };

    startRingtone();
    callbacks.onUpdate(activeCall);

    // Announce caller & voice options
    const announce = Lang.getPhrase(locale, 'callIncoming', contact.name);
    Voice.speak(announce, locale);

    // Ensure microphone is listening so owner can say "pickup", "answer it", "mute", "decline"
    if (Voice.isSpeechRecognitionSupported() && !Voice.isListening()) {
      Voice.startListening({ singleShot: false, bypassWake: true });
    }

    // Auto-answer rules
    const mode = state.calls?.autoAnswerMode || 'off';
    const shouldAuto =
      mode === 'all' ||
      (mode === 'vip' && activeCall.isVip) ||
      (mode === 'handsfree' && state.assistant?.handsFreeActive);

    if (shouldAuto) {
      countdownSec = Number(state.calls?.autoAnswerDelaySec || 5);
      activeCall.autoAnswerIn = countdownSec;
      callbacks.onUpdate(activeCall);
      autoAnswerTimer = setInterval(() => {
        if (!activeCall || activeCall.status !== 'ringing') {
          clearInterval(autoAnswerTimer);
          autoAnswerTimer = null;
          return;
        }
        countdownSec -= 1;
        activeCall.autoAnswerIn = Math.max(0, countdownSec);
        callbacks.onUpdate(activeCall);
        if (countdownSec <= 0) {
          clearInterval(autoAnswerTimer);
          autoAnswerTimer = null;
          answerCall('auto-answered');
        }
      }, 1000);
    }

    return activeCall;
  }

  function answerCall(reason = 'manual') {
    if (!activeCall || activeCall.status === 'answered') return null;
    const state = callbacks.getState();
    const locale = Lang.resolveLocale(state.language?.selected, '');
    clearTimers();
    activeCall.status = 'answered';
    activeCall.startedAt = new Date().toISOString();
    activeCall.autoAnswerIn = 0;
    activeCall.transcript = reason === 'auto-answered'
      ? `Auto-answered call from ${activeCall.caller} (${activeCall.speaker ? 'Speaker ON' : 'Earpiece'}).`
      : `Connected with ${activeCall.caller}. Say "mute", "hold", "speaker", or "end call".`;

    durationTimer = setInterval(() => {
      if (!activeCall || activeCall.status !== 'answered') return;
      activeCall.durationSec += 1;
      callbacks.onUpdate(activeCall);
    }, 1000);

    callbacks.onUpdate(activeCall);
    const reply = Lang.getPhrase(locale, 'callAnswered', activeCall.caller);
    Voice.speak(reply, locale);
    return reply;
  }

  function toggleMute(forceVal) {
    if (!activeCall) return null;
    const state = callbacks.getState();
    const locale = Lang.resolveLocale(state.language?.selected, '');
    activeCall.muted = typeof forceVal === 'boolean' ? forceVal : !activeCall.muted;
    callbacks.onUpdate(activeCall);
    const reply = Lang.getPhrase(locale, activeCall.muted ? 'callMuted' : 'callUnmuted');
    Voice.speak(reply, locale);
    return reply;
  }

  function toggleSpeaker() {
    if (!activeCall) return null;
    activeCall.speaker = !activeCall.speaker;
    callbacks.onUpdate(activeCall);
    const reply = activeCall.speaker ? 'Speakerphone turned on.' : 'Switched back to earpiece.';
    Voice.speak(reply);
    return reply;
  }

  function toggleHold() {
    if (!activeCall || activeCall.status !== 'answered') return null;
    activeCall.onHold = !activeCall.onHold;
    activeCall.transcript = activeCall.onHold ? 'Call is on hold.' : `Call resumed with ${activeCall.caller}.`;
    callbacks.onUpdate(activeCall);
    const reply = activeCall.onHold ? 'Call placed on hold.' : 'Call resumed.';
    Voice.speak(reply);
    return reply;
  }

  function screenCall() {
    if (!activeCall || activeCall.status !== 'ringing') return null;
    const state = callbacks.getState();
    clearTimers();
    activeCall.status = 'screening';
    const aName = state.assistant?.name || 'Nova';
    const uName = state.profile?.nickname || state.profile?.fullName || 'the owner';
    activeCall.transcript = `AI Screening active: "${aName} speaking on behalf of ${uName}. Please state your name and reason for calling."`;
    callbacks.onUpdate(activeCall);
    Voice.speak(`Hello, this is ${aName}, ${uName}'s AI assistant. Who is calling and how can I help?`);

    // Simulate caller stating purpose after 3s for demo
    setTimeout(() => {
      if (activeCall && activeCall.status === 'screening') {
        activeCall.transcript += `\nCaller: "Hi, calling to confirm your appointment for tomorrow at 10 AM."`;
        callbacks.onUpdate(activeCall);
      }
    }, 3200);
    return 'AI call screening started.';
  }

  function sendQuickSms() {
    if (!activeCall) return null;
    const state = callbacks.getState();
    const msg = state.calls?.quickSmsReply || "I'll call you back soon.";
    declineCall(`Declined with SMS: "${msg}"`);
    return `Declined and sent quick reply: "${msg}"`;
  }

  function declineCall(customStatus = 'Declined') {
    if (!activeCall) return null;
    const state = callbacks.getState();
    const locale = Lang.resolveLocale(state.language?.selected, '');
    const finished = { ...activeCall };
    const wasAnswered = activeCall.status === 'answered';
    clearTimers();

    const logEntry = {
      id: finished.id,
      caller: finished.caller,
      phone: finished.phone,
      status: wasAnswered ? 'Answered' : customStatus,
      durationSec: finished.durationSec,
      at: new Date().toISOString(),
      transcript: finished.transcript
    };
    state.calls.logs = state.calls.logs || [];
    state.calls.logs.unshift(logEntry);
    if (state.calls.logs.length > 50) state.calls.logs.length = 50;
    Storage.saveState(state);
    callbacks.onLog(logEntry);

    activeCall = null;
    callbacks.onUpdate(null);
    const reply = wasAnswered
      ? `Call with ${finished.caller} ended.`
      : Lang.getPhrase(locale, 'callDeclined', finished.caller);
    Voice.speak(reply, locale);
    return reply;
  }

  function handleVoiceCommand(text) {
    if (!activeCall) return null;
    const state = callbacks.getState();
    const lower = (text || '').toLowerCase();

    // Optional owner voice verification check for incoming call pickup
    const verifyIfNeeded = () => {
      if (!state.security?.voiceVerifyCalls || !state.profile?.voiceprintProfile) return { ok: true };
      const res = Voice.matchesVoiceprint(text, state.profile.voiceprintProfile, '');
      return { ok: res.verified, score: res.score };
    };

    if (/\b(pick\s*up|answer|accept|take\s+(?:the\s+)?call|எடு|उठाओ|contestar|répondre|annehmen|رد|接听|応答|받아|ответить|atender)\b/i.test(lower)) {
      const check = verifyIfNeeded();
      if (!check.ok) {
        Voice.speak(`Voice not verified (${check.score}%). Please unlock or tap pickup manually.`);
        return { action: 'verify-failed', reply: `Voice verification failed (${check.score}%). Tap Pickup manually.` };
      }
      const reply = answerCall('voice');
      return { action: 'pickup', reply };
    }
    if (/\b(unmute|turn\s+on\s+mic)\b/i.test(lower)) {
      return { action: 'unmute', reply: toggleMute(false) };
    }
    if (/\b(mute|silence\s+mic|ம்யூட்|म्यूट|silenciar|muet|stumm|كتم|静音)\b/i.test(lower)) {
      return { action: 'mute', reply: toggleMute(true) };
    }
    if (/\b(speaker|loudspeaker)\b/i.test(lower)) {
      return { action: 'speaker', reply: toggleSpeaker() };
    }
    if (/\b(hold|resume\s+call)\b/i.test(lower)) {
      return { action: 'hold', reply: toggleHold() };
    }
    if (/\b(screen|voicemail|ask\s+who)\b/i.test(lower)) {
      return { action: 'screen', reply: screenCall() };
    }
    if (/\b(decline|reject|cut|hang\s*up|end\s+call|disconnect|நிராகரி|काटो|rechazar|refuser|ablehnen|رفض|挂断)\b/i.test(lower)) {
      return { action: 'decline', reply: declineCall() };
    }
    if (/\b(busy|text|reply\s+sms|send\s+message)\b/i.test(lower)) {
      return { action: 'sms', reply: sendQuickSms() };
    }
    return null;
  }

  window.AssistantApp.Calls = {
    configure,
    triggerIncomingCall,
    answerCall,
    toggleMute,
    toggleSpeaker,
    toggleHold,
    screenCall,
    sendQuickSms,
    declineCall,
    handleVoiceCommand,
    getActiveCall: () => activeCall,
    hasActiveOrRingingCall: () => !!(activeCall && activeCall.status !== 'ended')
  };
})();
