(function () {
  window.AssistantApp = window.AssistantApp || {};
  const Lang = window.AssistantApp.Languages;

  const FEMALE_HINTS = /female|zira|hazel|susan|samantha|victoria|karen|moira|tessa|fiona|veena|aria|jenny|libby|neerja|pallavi|heera|kalpana|priya|shruti|swara|lekha|meera|sonia|natasha|catherine|claire|amelie|anna|katja|monica|paulina|lucia|elsa|kyoko|haruka|yuna|tingting|mei|siri.*f|woman|girl/i;
  const MALE_HINTS = /male|david|mark|george|daniel|alex|fred|thomas|oliver|ryan|guy|prabhat|valluvar|madhur|rishi|aaron|arthur|gordon|lee|maged|yuri|stefan|jorge|diego|luca|otoya|ichiro|kangkang|yunxi|man|boy/i;

  const DISTANCE_GAINS = {
    near: 1.0,
    room: 2.0,
    far: 3.4
  };

  const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  let audioUnlocked = false;
  let mobilePulseTimer = null;
  let restartCount = 0;

  let recognition = null;
  let recognizing = false;
  let continuousEnabled = false;
  let audioCtx = null;
  let micStream = null;
  let gainNode = null;
  let analyser = null;
  let meterRaf = null;
  let currentLevel = 0;
  let currentPitchHz = 0;
  let voicesCache = [];
  let isSpeaking = false;
  let wakeActiveUntil = 0; // Window after wake word is heard

  let handlers = {
    getState: () => ({}),
    onTranscript: () => {},
    onCommand: () => {},
    onLevel: () => {},
    onStatus: () => {},
    onDuck: () => {}
  };

  function configure(nextHandlers) {
    handlers = { ...handlers, ...nextHandlers };
  }

  function refreshVoices() {
    if (!('speechSynthesis' in window)) return [];
    voicesCache = window.speechSynthesis.getVoices() || [];
    return voicesCache;
  }

  if ('speechSynthesis' in window) {
    refreshVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      refreshVoices();
      handlers.onStatus('voices-updated');
    };
  }

  function classifyVoice(v) {
    if (FEMALE_HINTS.test(v.name)) return 'female';
    if (MALE_HINTS.test(v.name)) return 'male';
    return 'neutral';
  }

  function pickVoice(locale, gender, preferredURI) {
    const voices = voicesCache.length ? voicesCache : refreshVoices();
    if (!voices.length) return null;

    if (preferredURI) {
      const exact = voices.find((v) => v.voiceURI === preferredURI);
      if (exact) return exact;
    }

    const base = (locale || 'en-US').split('-')[0].toLowerCase();
    const localeExact = voices.filter((v) => v.lang.toLowerCase() === (locale || '').toLowerCase());
    const localeBase = voices.filter((v) => v.lang.toLowerCase().startsWith(base));
    const pools = [localeExact, localeBase, voices];

    for (const pool of pools) {
      if (!pool.length) continue;
      const genderMatch = pool.find((v) => classifyVoice(v) === gender);
      if (genderMatch) return genderMatch;
    }
    return localeExact[0] || localeBase[0] || voices[0];
  }

  function speak(text, overrideLocale) {
    return new Promise((resolve) => {
      if (!text || !('speechSynthesis' in window)) {
        resolve(false);
        return;
      }
      const state = handlers.getState();
      if (state.assistant && state.assistant.autoSpeak === false && !overrideLocale) {
        resolve(false);
        return;
      }

      const locale = overrideLocale || Lang.resolveLocale(state.language?.selected, text);
      const gender = state.assistant?.voiceGender || 'female';
      const voice = pickVoice(locale, gender, state.assistant?.voiceURI);

      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = voice ? voice.lang : locale;
      if (voice) utter.voice = voice;

      // Distinct pitch shaping so Male vs Female sounds clear even when OS only provides one voice
      const baseRate = Number(state.assistant?.rate ?? 1.0);
      const basePitch = Number(state.assistant?.pitch ?? 1.0);
      const voiceClass = voice ? classifyVoice(voice) : 'neutral';
      let pitchAdj = 0;
      if (gender === 'male' && voiceClass !== 'male') pitchAdj = -0.22;
      if (gender === 'female' && voiceClass !== 'female') pitchAdj = 0.22;

      utter.rate = Math.max(0.6, Math.min(1.6, baseRate));
      utter.pitch = Math.max(0.5, Math.min(1.8, basePitch + pitchAdj));
      utter.volume = Math.max(0.1, Math.min(1.0, Number(state.assistant?.volume ?? 1.0)));

      isSpeaking = true;
      handlers.onDuck(true);
      handlers.onStatus('speaking');

      let settled = false;
      const safetyMs = Math.min(25000, Math.max(4500, text.length * 110));
      let safetyTimer = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        if (safetyTimer) clearTimeout(safetyTimer);
        isSpeaking = false;
        handlers.onDuck(false);
        handlers.onStatus(recognizing ? 'listening' : 'idle');
        if (continuousEnabled && !recognizing && restartCount <= 3) {
          setTimeout(() => {
            if (continuousEnabled && !recognizing && !isSpeaking) {
              startListening({ singleShot: false });
            }
          }, 450);
        }
        resolve(true);
      };

      safetyTimer = setTimeout(finish, safetyMs);
      utter.onend = finish;
      utter.onerror = finish;
      try {
        if (window.speechSynthesis.paused) window.speechSynthesis.resume();
        window.speechSynthesis.speak(utter);
      } catch {
        finish();
      }
    });
  }

  function stopSpeaking() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    isSpeaking = false;
    handlers.onDuck(false);
    handlers.onStatus(recognizing ? 'listening' : 'idle');
  }

  // ---- Far-field Audio Pipeline & Live Level Meter ----
  function estimatePitch(buf, sampleRate) {
    let size = buf.length;
    let rms = 0;
    for (let i = 0; i < size; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / size);
    if (rms < 0.015) return 0;

    let bestOffset = -1;
    let bestCorr = 0;
    const maxSamples = Math.floor(size / 2);
    const minOffset = Math.floor(sampleRate / 450); // ~450 Hz max human voice F0
    const maxOffset = Math.floor(sampleRate / 70);  // ~70 Hz min human voice F0

    for (let offset = minOffset; offset <= Math.min(maxOffset, maxSamples); offset++) {
      let corr = 0;
      for (let i = 0; i < maxSamples; i++) {
        corr += Math.abs(buf[i] - buf[i + offset]);
      }
      corr = 1 - corr / maxSamples;
      if (corr > bestCorr) {
        bestCorr = corr;
        bestOffset = offset;
      }
    }
    if (bestCorr > 0.85 && bestOffset > 0) {
      return sampleRate / bestOffset;
    }
    return 0;
  }

  async function startAudioMeter(distanceMode) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
    try {
      if (!micStream) {
        micStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
      }
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') await audioCtx.resume();

      const source = audioCtx.createMediaStreamSource(micStream);
      gainNode = audioCtx.createGain();
      gainNode.gain.value = DISTANCE_GAINS[distanceMode] || 2.0;

      const compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.value = -36;
      compressor.knee.value = 30;
      compressor.ratio.value = 6;

      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(gainNode);
      gainNode.connect(compressor);
      compressor.connect(analyser);

      const timeData = new Float32Array(analyser.fftSize);
      const tick = () => {
        if (!analyser) return;
        analyser.getFloatTimeDomainData(timeData);
        let sum = 0;
        for (let i = 0; i < timeData.length; i++) sum += timeData[i] * timeData[i];
        const rms = Math.sqrt(sum / timeData.length);
        currentLevel = Math.min(100, Math.round(rms * 320));
        const pitch = estimatePitch(timeData, audioCtx.sampleRate);
        if (pitch > 0) currentPitchHz = pitch;
        handlers.onLevel(currentLevel, currentPitchHz);
        meterRaf = requestAnimationFrame(tick);
      };
      if (meterRaf) cancelAnimationFrame(meterRaf);
      tick();
      return true;
    } catch {
      return false;
    }
  }

  function updateDistanceGain(distanceMode) {
    if (gainNode) {
      gainNode.gain.value = DISTANCE_GAINS[distanceMode] || 2.0;
    }
  }

  function stopAudioMeter() {
    if (meterRaf) {
      cancelAnimationFrame(meterRaf);
      meterRaf = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((t) => t.stop());
      micStream = null;
    }
    analyser = null;
    gainNode = null;
    currentLevel = 0;
    handlers.onLevel(0, 0);
  }

  function startMobileLevelPulse() {
    stopMobileLevelPulse();
    let phase = 0;
    mobilePulseTimer = setInterval(() => {
      if (!recognizing) {
        stopMobileLevelPulse();
        handlers.onLevel(0, 0);
        return;
      }
      phase += 0.45;
      const simulated = Math.round(24 + 34 * Math.abs(Math.sin(phase)));
      handlers.onLevel(simulated, 0);
    }, 140);
  }

  function stopMobileLevelPulse() {
    if (mobilePulseTimer) {
      clearInterval(mobilePulseTimer);
      mobilePulseTimer = null;
    }
  }

  function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    try {
      if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance('');
        u.volume = 0;
        window.speechSynthesis.speak(u);
      }
    } catch {}
    try {
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
    } catch {}
  }

  // ---- Voiceprint Enrollment (Local Spectral Pitch + Energy) ----
  async function sampleVoiceprint(durationMs = 2600) {
    // Pause SpeechRecognition first so mobile hardware mic is free for enrollment
    if (recognizing || recognition) stopListening();
    const ok = await startAudioMeter('room');
    if (!ok) throw new Error('Microphone permission required to enroll voiceprint.');
    const pitches = [];
    const energies = [];
    const start = Date.now();
    await new Promise((resolve) => {
      const id = setInterval(() => {
        if (currentLevel > 8) {
          energies.push(currentLevel);
          if (currentPitchHz > 65 && currentPitchHz < 420) pitches.push(currentPitchHz);
        }
        if (Date.now() - start >= durationMs) {
          clearInterval(id);
          resolve();
        }
      }, 100);
    });
    if (energies.length < 3) {
      throw new Error('Could not hear your voice clearly. Speak a bit closer and try again.');
    }
    const meanEnergy = energies.reduce((a, b) => a + b, 0) / energies.length;
    const meanPitch = pitches.length
      ? pitches.reduce((a, b) => a + b, 0) / pitches.length
      : 160;
    return {
      meanPitch: Math.round(meanPitch),
      meanEnergy: Math.round(meanEnergy),
      sampleCount: pitches.length,
      enrolledAt: new Date().toISOString()
    };
  }

  function matchesVoiceprint(spokenText, profile, passphrase) {
    if (!profile) return { verified: true, score: 100, reason: 'No voiceprint enrolled' };
    const cleanSpoken = (spokenText || '').toLowerCase().trim();
    const cleanPhrase = (passphrase || '').toLowerCase().trim();
    let score = 55;
    if (cleanPhrase && cleanSpoken.includes(cleanPhrase)) score += 35;
    if (currentPitchHz > 60 && profile.meanPitch > 60) {
      const diff = Math.abs(currentPitchHz - profile.meanPitch);
      if (diff <= 45) score += 20;
      else if (diff <= 75) score += 10;
      else score -= 18;
    }
    return {
      verified: score >= 60,
      score: Math.max(0, Math.min(100, score)),
      pitchDelta: currentPitchHz ? Math.round(Math.abs(currentPitchHz - profile.meanPitch)) : null
    };
  }

  // ---- Wake-word & Speech Recognition ----
  function checkWakeWord(text, assistantName) {
    const clean = text.toLowerCase().trim();
    const name = (assistantName || 'nova').toLowerCase().trim();
    if (!name) return { matched: true, command: text };

    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^(?:hey|hi|ok|okay|hello|yo)?\\s*${escaped}[,\\s.!]*`, 'i');
    if (regex.test(clean)) {
      return { matched: true, command: text.replace(regex, '').trim() };
    }
    // Also detect wake name anywhere inside a far-field utterance
    const idx = clean.indexOf(name);
    if (idx !== -1 && idx < 20) {
      return { matched: true, command: text.slice(idx + name.length).replace(/^[,.\s!]+/, '').trim() };
    }
    return { matched: false, command: text };
  }

  function isSpeechRecognitionSupported() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }

  function startListening(options = {}) {
    const { singleShot = false, bypassWake = false } = options;
    unlockAudio();
    if (!isSpeechRecognitionSupported()) {
      handlers.onStatus('unsupported');
      return false;
    }

    const state = handlers.getState();
    if (!singleShot) continuousEnabled = true;
    // Direct tap on Orb / Listen button opens a 15s command window so user isn't forced to repeat wake word
    wakeActiveUntil = Date.now() + 15000;
    let lastInterim = '';
    let gotFinalThisSession = false;

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (recognition) {
      try { recognition.abort(); } catch {}
    }

    recognition = new SpeechRec();
    const recLang = state.language?.selected === 'auto'
      ? (navigator.language || 'en-US')
      : (state.language?.selected || 'en-US');

    recognition.lang = recLang;
    // Mobile Chrome & iOS Safari handle single-utterance sessions far more reliably than continuous=true
    recognition.continuous = IS_MOBILE ? false : !singleShot;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      recognizing = true;
      restartCount = 0;
      handlers.onStatus('listening');
      // Avoid opening a parallel getUserMedia stream on mobile (it steals the mic from SpeechRecognition!)
      if (IS_MOBILE) {
        startMobileLevelPulse();
      } else {
        startAudioMeter(state.assistant?.distanceMode || 'room');
      }
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const transcript = res[0].transcript.trim();
        if (!res.isFinal) {
          interim += transcript + ' ';
          lastInterim = interim.trim();
          handlers.onTranscript(lastInterim, false);
        } else {
          gotFinalThisSession = true;
          lastInterim = '';
          handlers.onTranscript(transcript, true);
          // Avoid echoing the assistant's own voice
          if (isSpeaking && !/stop|pause|quiet|shut up|mute|cancel|நிறுத்து|रुको/i.test(transcript)) {
            continue;
          }

          const currentState = handlers.getState();
          const wakeRequired = !singleShot && !bypassWake && currentState.assistant?.wakeWordEnabled;
          const callActive = window.AssistantApp.Calls && window.AssistantApp.Calls.hasActiveOrRingingCall();
          const alwaysDirect = /^(stop|pause|resume|start|play|open|weather|news|daily|theme|mute|unmute|pickup|answer|decline|reject|hold|hang up|end call|hello|hi|hey|time|date|நிறுத்து|தொடங்கு|எடு|வானிலை|செய்தி|रुको|उठाओ|मौसम|समाचार)/i.test(transcript);

          if (!wakeRequired || callActive || alwaysDirect || Date.now() < wakeActiveUntil) {
            wakeActiveUntil = Date.now() + 12000;
            const checked = checkWakeWord(transcript, currentState.assistant?.name);
            const cmd = checked.matched ? (checked.command || transcript) : transcript;
            handlers.onCommand(cmd, transcript, 'voice');
          } else {
            const checked = checkWakeWord(transcript, currentState.assistant?.name);
            if (checked.matched) {
              wakeActiveUntil = Date.now() + 15000;
              if (checked.command) {
                handlers.onCommand(checked.command, transcript, 'voice');
              } else {
                const userName = currentState.profile?.nickname || currentState.profile?.fullName || 'friend';
                speak(`Yes ${userName}, I'm listening.`);
              }
            } else {
              handlers.onTranscript(`(Say "Hey ${currentState.assistant?.name || 'Nova'} ${transcript}" or disable Wake Word in Settings)`, true);
            }
          }
        }
      }
    };

    recognition.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        continuousEnabled = false;
        recognizing = false;
        stopMobileLevelPulse();
        handlers.onStatus('mic-denied');
      } else if (e.error === 'audio-capture') {
        continuousEnabled = false;
        recognizing = false;
        stopMobileLevelPulse();
        handlers.onStatus('mic-denied');
      } else if (e.error === 'network' || e.error === 'aborted') {
        restartCount += 1;
        if (restartCount > 3) continuousEnabled = false;
      }
    };

    recognition.onend = () => {
      recognizing = false;
      stopMobileLevelPulse();
      // If mobile/desktop ended before emitting isFinal, still dispatch captured interim command
      if (!gotFinalThisSession && lastInterim && lastInterim.length >= 2) {
        const pending = lastInterim;
        lastInterim = '';
        handlers.onTranscript(pending, true);
        const currentState = handlers.getState();
        const checked = checkWakeWord(pending, currentState.assistant?.name);
        handlers.onCommand(checked.matched ? (checked.command || pending) : pending, pending, 'voice');
      }
      const delay = IS_MOBILE ? 750 : 350;
      if (continuousEnabled && !singleShot && !isSpeaking && restartCount <= 3) {
        setTimeout(() => {
          if (continuousEnabled && !isSpeaking) startListening({ singleShot: false });
        }, delay);
      } else {
        stopAudioMeter();
        handlers.onStatus('idle');
      }
    };

    try {
      recognition.start();
      return true;
    } catch {
      return false;
    }
  }

  function stopListening() {
    continuousEnabled = false;
    stopMobileLevelPulse();
    if (recognition) {
      try { recognition.abort(); } catch {}
      recognition = null;
    }
    recognizing = false;
    stopAudioMeter();
    handlers.onStatus('idle');
  }

  window.AssistantApp.Voice = {
    configure,
    unlockAudio,
    refreshVoices,
    getVoices: () => (voicesCache.length ? voicesCache : refreshVoices()),
    classifyVoice,
    pickVoice,
    speak,
    stopSpeaking,
    startListening,
    stopListening,
    startAudioMeter,
    stopAudioMeter,
    updateDistanceGain,
    sampleVoiceprint,
    matchesVoiceprint,
    isSpeechRecognitionSupported,
    isListening: () => recognizing,
    isSpeaking: () => isSpeaking
  };
})();
