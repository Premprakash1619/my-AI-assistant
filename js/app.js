(function () {
  const { Languages: Lang, Storage, Security, Voice, Core, Calls, NewsWeather: NW, Themes } = window.AssistantApp;

  let state = Storage.loadState();
  let mediaEl = null; // active <video> or demo controller
  let demoVideoState = null; // { raf, ctx, playing, muted, volume, phase }
  let activeMediaTitle = '';
  let assistantPaused = false;
  let obStep = 0;
  let deferredInstallPrompt = null;
  let viewingSavedNews = false;
  let newsCompactMode = false;
  let currentNewsList = [];
  let activeReaderIdx = -1;
  let themeFilter = 'all';

  const $ = (id) => document.getElementById(id);

  // ---------- Toast ----------
  function toast(msg, type = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    $('toast-container').appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  // ---------- Persistence & History ----------
  function persist() {
    Storage.saveState(state);
  }

  function addHistory(entry) {
    state.history = state.history || [];
    state.history.unshift({
      id: 'h_' + Date.now() + '_' + Math.random().toString(16).slice(2, 6),
      text: entry.text,
      reply: entry.reply || '',
      category: entry.category || 'text',
      locale: entry.locale || state.language.selected,
      starred: false,
      at: new Date().toISOString()
    });
    if (state.history.length > 300) state.history.length = 300;
    persist();
    renderHistory();
  }

  // ---------- Theme & RTL ----------
  function applyUI() {
    const activeTheme = Themes ? Themes.applyThemeToDOM(state.ui) : null;
    if (activeTheme) {
      state.ui.theme = activeTheme.mode;
      if ($('custom-primary-picker')) $('custom-primary-picker').value = state.ui.customPrimary || activeTheme.vars['--primary'];
      if ($('custom-accent-picker')) $('custom-accent-picker').value = state.ui.customAccent || activeTheme.vars['--accent'];
    } else {
      document.documentElement.setAttribute('data-theme', state.ui.theme || 'dark');
      document.documentElement.setAttribute('data-contrast', state.ui.highContrast ? 'high' : 'normal');
      document.documentElement.style.setProperty('--font-scale', String(state.ui.fontScale || 1));
    }
    if ($('wp-blur-range')) $('wp-blur-range').value = String(state.ui.wallpaperBlur ?? 6);
    if ($('val-wp-blur')) $('val-wp-blur').textContent = `${state.ui.wallpaperBlur ?? 6}px`;
    if ($('wp-dim-range')) $('wp-dim-range').value = String(Math.round((state.ui.wallpaperDim ?? 0.45) * 100));
    if ($('val-wp-dim')) $('val-wp-dim').textContent = `${Math.round((state.ui.wallpaperDim ?? 0.45) * 100)}%`;
    if ($('wallpaper-preview-box')) {
      if (state.ui.wallpaperDataUrl) {
        $('wallpaper-preview-box').style.backgroundImage = `url("${state.ui.wallpaperDataUrl}")`;
        $('wallpaper-preview-box').textContent = '';
      } else {
        $('wallpaper-preview-box').style.backgroundImage = 'none';
        $('wallpaper-preview-box').textContent = 'No custom photo selected';
      }
    }

    const langInfo = Lang.getLanguageInfo(state.language.selected);
    document.documentElement.dir = langInfo.rtl ? 'rtl' : 'ltr';
    document.title = `${state.assistant.name} — Personal AI Assistant`;

    const name = state.assistant.name || 'Nova';
    $('sidebar-name').textContent = name;
    $('topbar-assistant-name').textContent = name;
    $('orb-title').textContent = `Hi${state.profile.nickname || state.profile.fullName ? ', ' + (state.profile.nickname || state.profile.fullName) : ''}! I'm ${name}`;
    $('orb-wake-hint').textContent = `Say "Hey ${name}" from near or far distance`;
    $('chat-title').textContent = `Conversation with ${name}`;

    const isMale = state.assistant.voiceGender === 'male';
    $('topbar-voice-toggle').textContent = isMale ? '♂️ Male' : '♀️ Female';
    $('btn-voice-male').classList.toggle('primary', isMale);
    $('btn-voice-female').classList.toggle('primary', !isMale);

    const hf = !!state.assistant.handsFreeActive;
    $('topbar-handsfree-btn').classList.toggle('primary', hf);
    $('topbar-handsfree-btn').textContent = hf ? '🎧 Hands-Free ON' : '🎧 Hands-Free';

    $('quick-distance').value = state.assistant.distanceMode || 'room';
    $('quick-lang').value = state.language.selected || 'en-US';
    $('set-lang').value = state.language.selected || 'en-US';
    $('set-assistant-name').value = name;
    $('set-wake-enabled').checked = !!state.assistant.wakeWordEnabled;
    $('set-rate').value = state.assistant.rate;
    $('set-pitch').value = state.assistant.pitch;
    $('set-vol').value = state.assistant.volume;
    $('val-rate').textContent = Number(state.assistant.rate).toFixed(2);
    $('val-pitch').textContent = Number(state.assistant.pitch).toFixed(2);
    $('val-vol').textContent = Number(state.assistant.volume).toFixed(2);
    $('set-autospeak').checked = state.assistant.autoSpeak !== false;
    $('set-duck-audio').checked = state.assistant.duckAudioOnSpeak !== false;
    $('set-lang-autodetect').checked = state.language.autoDetect !== false;
    $('set-theme').value = state.ui.theme || 'dark';
    $('set-contrast').value = state.ui.highContrast ? 'high' : 'normal';
    $('set-font-scale').value = String(state.ui.fontScale || 1);
    $('set-ai-provider').value = state.ai.provider || 'local';
    $('set-ai-key').value = state.ai.apiKey || '';
    $('set-ai-model').value = state.ai.model || '';
    $('set-ai-endpoint').value = state.ai.endpoint || '';
    $('op-bridge-url').value = state.operator.bridgeUrl || 'http://127.0.0.1:8787';
    $('op-bridge-token').value = state.operator.token || '';

    renderNameHistory();
    renderEnvironment();
  }

  function setStatus(status) {
    const orb = $('voice-orb');
    const dot = $('status-dot');
    const label = $('status-label');
    const emoji = $('orb-emoji');
    const orbLabel = $('orb-label');
    const listenBtn = $('btn-listen-toggle');

    orb.classList.remove('listening', 'speaking', 'paused', 'calling');
    dot.className = 'dot';

    if (Calls.hasActiveOrRingingCall()) {
      orb.classList.add('calling');
      dot.classList.add('danger');
      label.textContent = 'Call Active';
      emoji.textContent = '📞';
      orbLabel.textContent = 'In Call';
      return;
    }
    if (assistantPaused) {
      orb.classList.add('paused');
      dot.classList.add('warning');
      label.textContent = 'Paused';
      emoji.textContent = '⏸';
      orbLabel.textContent = 'Paused';
      return;
    }
    if (status === 'listening') {
      orb.classList.add('listening');
      dot.classList.add('listening');
      label.textContent = 'Listening';
      emoji.textContent = '👂';
      orbLabel.textContent = 'Listening...';
      listenBtn.textContent = '⏹ Stop Listening';
    } else if (status === 'speaking') {
      orb.classList.add('speaking');
      dot.classList.add('online');
      label.textContent = 'Speaking';
      emoji.textContent = '🔊';
      orbLabel.textContent = 'Speaking';
    } else if (status === 'unsupported') {
      dot.classList.add('warning');
      label.textContent = 'Typing Mode';
      emoji.textContent = '⌨️';
      orbLabel.textContent = 'Use Chat';
      toast('Speech Recognition works best in Chrome, Edge, or Safari.', 'warning');
    } else if (status === 'mic-denied') {
      dot.classList.add('danger');
      label.textContent = 'Mic Blocked';
      emoji.textContent = '🔇';
      orbLabel.textContent = 'Mic Denied';
      toast('Microphone permission was denied. Enable it in browser settings.', 'danger');
    } else if (status === 'voices-updated') {
      populateVoiceSelect();
    } else {
      dot.classList.add('online');
      label.textContent = 'Ready';
      emoji.textContent = '🎙️';
      orbLabel.textContent = 'Tap to Talk';
      listenBtn.textContent = '🎙️ Start Listening';
    }
  }

  // ---------- Populate Languages & Voices ----------
  function populateLanguages() {
    const html = Lang.WORLD_LANGUAGES.map(
      (l) => `<option value="${l.code}">${l.name}${l.native !== l.name ? ' — ' + l.native : ''}</option>`
    ).join('');
    $('quick-lang').innerHTML = html;
    $('set-lang').innerHTML = html;
  }

  function populateVoiceSelect() {
    const voices = Voice.getVoices();
    const sel = $('set-voice-uri');
    const options = ['<option value="">Auto (match language &amp; Male/Female choice)</option>'];
    voices.forEach((v) => {
      const tag = Voice.classifyVoice(v);
      options.push(`<option value="${v.voiceURI}">${v.name} (${v.lang}${tag !== 'neutral' ? ' · ' + tag : ''})</option>`);
    });
    sel.innerHTML = options.join('');
    sel.value = state.assistant.voiceURI || '';
  }

  // ---------- Navigation ----------
  function switchView(viewId) {
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${viewId}`));
    document.querySelectorAll('#sidebar-nav .nav-item, #mobile-nav button').forEach((b) => {
      b.classList.toggle('active', b.dataset.view === viewId);
    });
  }

  // ---------- Chat Rendering ----------
  function appendMessage(role, text, meta = '') {
    const box = $('chat-messages');
    const div = document.createElement('div');
    div.className = `msg ${role}`;
    div.textContent = text;
    if (meta) {
      const m = document.createElement('div');
      m.className = 'msg-meta';
      m.textContent = meta;
      div.appendChild(m);
    }
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  // ---------- Instant Rename ----------
  function renameAssistant(newName) {
    const clean = (newName || '').trim().slice(0, 24);
    if (!clean || clean === state.assistant.name) return;
    state.assistant.name = clean;
    state.assistant.nameHistory = state.assistant.nameHistory || [];
    state.assistant.nameHistory.unshift({ name: clean, changedAt: new Date().toISOString() });
    if (state.assistant.nameHistory.length > 10) state.assistant.nameHistory.length = 10;
    persist();
    applyUI();
    Security.addAudit(state, `Assistant renamed to "${clean}"`, 'info');
    toast(`Assistant name updated to "${clean}"`, 'success');
  }

  function renderNameHistory() {
    const wrap = $('name-history-chips');
    const items = state.assistant.nameHistory || [];
    wrap.innerHTML = items.map(
      (it) => `<button type="button" class="chip" data-revert-name="${it.name}">${it.name}</button>`
    ).join('');
    wrap.querySelectorAll('[data-revert-name]').forEach((btn) => {
      btn.onclick = () => renameAssistant(btn.dataset.revertName);
    });
  }

  // ---------- Core Command Execution ----------
  async function handleUserInput(rawText, source = 'text') {
    const text = (rawText || '').trim();
    if (!text) return;

    appendMessage('user', text, `${source === 'voice' ? '🎙️ Voice' : '⌨️ Typed'} • ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`);

    const hooks = {
      onRename: (name) => renameAssistant(name),
      onVoiceGender: (gender) => {
        state.assistant.voiceGender = gender;
        state.assistant.voiceURI = '';
        persist();
        applyUI();
      },
      onLanguage: (code) => {
        state.language.selected = code;
        persist();
        applyUI();
      },
      onOpenApp: (app) => openApp(app),
      onOpenVideo: (query) => openVideo(query),
      onOpenUri: (uri) => { try { window.open(uri, '_blank', 'noopener'); } catch {} },
      onMediaControl: (action) => controlMedia(action),
      onSimulateCall: () => Calls.triggerIncomingCall(),
      onLock: (reason) => lockApp(reason),
      onWeather: async (city) => {
        switchView('news');
        const rep = await refreshWeather({ city, useGps: !city });
        return NW.buildWeatherSpeech(rep, state.weather.unit || 'C', state.profile.nickname || state.profile.fullName || '');
      },
      onNews: async (catId, fullMode = true) => {
        switchView('news');
        const res = await refreshNews({ category: catId });
        const catObj = NW.NEWS_CATEGORIES.find((c) => c.id === catId) || NW.NEWS_CATEGORIES[0];
        return NW.buildNewsSpeech(res.articles, catObj.label, fullMode ? 3 : 5, fullMode);
      },
      onDailyBriefing: async () => {
        switchView('news');
        const [rep, newsRes] = await Promise.all([
          refreshWeather({ useGps: !state.weather.savedCity, city: state.weather.savedCity || '' }),
          refreshNews({ category: 'top' })
        ]);
        const wSpeech = NW.buildWeatherSpeech(rep, state.weather.unit || 'C', state.profile.nickname || state.profile.fullName || '');
        const nSpeech = NW.buildNewsSpeech(newsRes.articles, 'Top News', 3, true);
        return `${wSpeech} ${nSpeech}`;
      },
      onOpenThemes: () => switchView('themes'),
      onSelectTheme: (themeId) => selectTheme(themeId),
      onSwitchView: (viewId) => switchView(viewId)
    };

    let result = null;
    try {
      result = await Core.processInput(state, text, source, hooks);
    } catch (err) {
      console.error('Command error:', err);
      toast('Command error: ' + (err.message || err), 'danger');
      result = {
        reply: `Sorry, something went wrong while running "${text}". Please try again.`,
        category: 'system',
        locale: state.language.selected
      };
    }
    if (!result) return;

    appendMessage('assistant', result.reply, `${state.assistant.name} • ${result.locale}${result.llm ? ' • AI' : ''}`);
    addHistory({ text, reply: result.reply, category: result.category || source, locale: result.locale });

    if (result.action === 'pause') assistantPaused = true;
    if (result.action === 'resume') assistantPaused = false;
    setStatus(Voice.isListening() ? 'listening' : 'idle');

    if (state.assistant.autoSpeak !== false) {
      Voice.speak(result.reply, result.locale);
    }
  }

  // ---------- Apps & Media Operator ----------
  function renderApps(filter = '') {
    const q = filter.toLowerCase();
    const apps = [...Storage.DEFAULT_APPS, ...(state.customApps || [])].filter(
      (a) => !q || a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
    );
    $('app-grid').innerHTML = apps.map((a) => `
      <button class="app-tile" data-app-id="${a.id}">
        <div class="app-tile-icon">${a.icon || '📱'}</div>
        <div class="app-tile-name">${a.name}</div>
        <div class="app-tile-cat">${a.category || 'App'}</div>
      </button>
    `).join('');
    $('app-grid').querySelectorAll('.app-tile').forEach((btn) => {
      btn.onclick = () => {
        const app = apps.find((x) => x.id === btn.dataset.appId);
        if (app) {
          openApp(app);
          const msg = Lang.getPhrase(state.language.selected, 'opening', app.name, state.profile.nickname || state.profile.fullName || 'friend');
          appendMessage('assistant', msg, '🚀 App Operator');
          addHistory({ text: `Open ${app.name}`, reply: msg, category: 'apps' });
          Voice.speak(msg);
        }
      };
    });
  }

  async function openApp(app) {
    switchView('apps');
    showHud(`App: ${app.name}`);

    // 1. Internal built-in app (works 100% offline everywhere)
    if (app.internal) {
      openInternalApp(app.internal, app.name);
      return;
    }

    // 2. Try native PC/Laptop bridge first if connected
    const bridge = await Core.callOperatorBridge(state, 'open-app', {
      name: app.name,
      command: app.winCmd || app.webUrl
    });
    if (bridge.ok) {
      toast(`Launched ${app.name} natively on your PC/Laptop!`, 'success');
      return;
    }

    // 3. Mobile deep-link or web URL fallback
    const env = Core.detectEnvironment();
    const targetUrl = (env.device === 'Mobile' && app.mobileScheme) ? app.mobileScheme : app.webUrl;
    if (targetUrl) {
      window.open(targetUrl, '_blank', 'noopener');
      toast(`Opened ${app.name}`, 'info');
    } else {
      toast(`Start the PC Operator Bridge to launch ${app.name} natively.`, 'warning');
    }
  }

  function openInternalApp(kind, title) {
    const stage = $('internal-app-stage');
    const body = $('internal-app-body');
    $('internal-app-title').textContent = title;
    stage.classList.remove('hidden');

    if (kind === 'notes') {
      body.innerHTML = `<textarea class="textarea" id="quick-notes-area" style="min-height:160px;" placeholder="Write notes here (auto-saved)..."></textarea>`;
      const area = $('quick-notes-area');
      area.value = state.notes || '';
      area.oninput = () => { state.notes = area.value; persist(); };
    } else if (kind === 'calculator') {
      body.innerHTML = `
        <div class="row">
          <input class="input" id="calc-expr" placeholder="e.g. (125 * 4) + 80" style="flex:1;" />
          <button class="icon-btn primary" id="calc-go">=</button>
        </div>
        <div id="calc-result" class="mt-2" style="font-size:1.5rem;font-weight:700;">—</div>
      `;
      $('calc-go').onclick = () => {
        const expr = $('calc-expr').value.replace(/[^0-9+\-*/().%\s]/g, '');
        try {
          const val = Function(`"use strict";return (${expr})`)();
          $('calc-result').textContent = String(val);
          Voice.speak(`The answer is ${val}`);
        } catch {
          $('calc-result').textContent = 'Invalid expression';
        }
      };
    } else if (kind === 'clock') {
      body.innerHTML = `<div style="font-size:2.4rem;font-weight:800;text-align:center;" id="live-clock-display">--:--:--</div>`;
      const update = () => {
        const el = $('live-clock-display');
        if (!el) return;
        el.textContent = new Date().toLocaleTimeString();
        setTimeout(update, 1000);
      };
      update();
    } else if (kind === 'camera') {
      body.innerHTML = `<video id="cam-preview" autoplay playsinline style="width:100%;max-height:280px;border-radius:12px;background:#000;"></video>`;
      navigator.mediaDevices?.getUserMedia({ video: true }).then((stream) => {
        const v = $('cam-preview');
        if (v) v.srcObject = stream;
      }).catch(() => {
        body.innerHTML = `<div class="text-muted">Camera permission denied or unavailable.</div>`;
      });
    }
  }

  function showHud(label) {
    $('hud-label').textContent = label;
    $('floating-hud').classList.remove('hidden');
  }

  function hideHud() {
    $('floating-hud').classList.add('hidden');
  }

  function stopDemoVideo() {
    if (demoVideoState) {
      if (demoVideoState.raf) cancelAnimationFrame(demoVideoState.raf);
      demoVideoState = null;
    }
  }

  function playDemoVideo(title = 'Ambient AI Visualizer (Demo Video)') {
    stopDemoVideo();
    mediaEl = null;
    activeMediaTitle = title;
    switchView('apps');
    $('media-title').textContent = title;
    $('media-status').textContent = 'Playing — say "pause", "stop", "mute", or talk to me anytime!';
    $('media-viewport').innerHTML = `<canvas id="demo-canvas" width="960" height="540"></canvas>`;
    const canvas = $('demo-canvas');
    const ctx = canvas.getContext('2d');
    demoVideoState = { playing: true, muted: false, volume: 1, phase: 0, raf: null };

    const draw = () => {
      if (!demoVideoState) return;
      if (demoVideoState.playing) demoVideoState.phase += 0.035;
      const t = demoVideoState.phase;
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#090d16');
      grad.addColorStop(0.5, '#1e1b4b');
      grad.addColorStop(1, '#083344');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Animated wave bars
      const bars = 36;
      const barW = canvas.width / bars;
      for (let i = 0; i < bars; i++) {
        const amp = demoVideoState.muted ? 14 : (45 + 115 * Math.abs(Math.sin(t + i * 0.32)) * demoVideoState.volume);
        ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#818cf8';
        ctx.globalAlpha = demoVideoState.playing ? 0.85 : 0.3;
        ctx.fillRect(i * barW + 4, (canvas.height - amp) / 2, barW - 8, amp);
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 28px system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(title, canvas.width / 2, 74);
      ctx.font = '18px system-ui';
      ctx.fillStyle = demoVideoState.playing ? '#34d399' : '#fbbf24';
      ctx.fillText(demoVideoState.playing ? '● PLAYING (Say "Pause" or "Stop" anytime)' : '⏸ PAUSED (Say "Resume" or "Start")', canvas.width / 2, canvas.height - 46);
      demoVideoState.raf = requestAnimationFrame(draw);
    };
    draw();
    showHud(`🎬 ${title}`);
    $('media-pause-btn').textContent = '⏸ Pause';
  }

  function openVideo(input) {
    const clean = (input || '').trim();
    if (!clean) return;
    switchView('apps');
    stopDemoVideo();

    // Direct YouTube link
    const ytMatch = clean.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    if (ytMatch) {
      activeMediaTitle = 'YouTube Video';
      $('media-title').textContent = activeMediaTitle;
      $('media-status').textContent = 'Playing YouTube embed';
      $('media-viewport').innerHTML = `<iframe src="https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
      showHud('▶️ YouTube Video');
      return;
    }

    // Direct MP4/WebM URL
    if (/^https?:\/\/.*\.(mp4|webm|ogg)(\?.*)?$/i.test(clean)) {
      loadVideoElement(clean, clean.split('/').pop());
      return;
    }

    // Query -> open YouTube search + play offline visualizer stage so user still has live media control
    playDemoVideo(clean);
    if (!/ambient|demo|relax/i.test(clean)) {
      window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(clean)}`, '_blank', 'noopener');
    }
  }

  function loadVideoElement(src, title) {
    stopDemoVideo();
    activeMediaTitle = title;
    $('media-title').textContent = title;
    $('media-status').textContent = 'Playing — voice commands active!';
    $('media-viewport').innerHTML = `<video id="active-video-el" src="${src}" controls autoplay playsinline></video>`;
    mediaEl = $('active-video-el');
    showHud(`🎬 ${title}`);
    $('media-pause-btn').textContent = '⏸ Pause';
  }

  function controlMedia(action) {
    if (action === 'pause') {
      if (mediaEl) mediaEl.pause();
      if (demoVideoState) demoVideoState.playing = false;
      $('media-pause-btn').textContent = '▶️ Resume';
      $('hud-pause-btn').textContent = '▶️';
      $('media-status').textContent = 'Paused by assistant';
    } else if (action === 'resume') {
      if (mediaEl) mediaEl.play().catch(() => {});
      if (demoVideoState) demoVideoState.playing = true;
      $('media-pause-btn').textContent = '⏸ Pause';
      $('hud-pause-btn').textContent = '⏸';
      $('media-status').textContent = 'Playing';
    } else if (action === 'stop') {
      stopDemoVideo();
      if (mediaEl) { mediaEl.pause(); mediaEl.src = ''; mediaEl = null; }
      $('media-title').textContent = 'No Video Playing';
      $('media-status').textContent = 'Stopped';
      $('media-viewport').innerHTML = `<div class="media-placeholder"><div style="font-size:2.4rem;">🎬</div><div>Playback stopped. Say "Play video ..." to start again.</div></div>`;
      $('internal-app-stage').classList.add('hidden');
      hideHud();
    } else if (action === 'mute') {
      if (mediaEl) mediaEl.muted = true;
      if (demoVideoState) demoVideoState.muted = true;
      $('media-mute-btn').textContent = '🔇 Unmute';
    } else if (action === 'unmute') {
      if (mediaEl) mediaEl.muted = false;
      if (demoVideoState) demoVideoState.muted = false;
      $('media-mute-btn').textContent = '🔊 Mute';
    } else if (action === 'vol-up') {
      if (mediaEl) mediaEl.volume = Math.min(1, mediaEl.volume + 0.2);
      if (demoVideoState) demoVideoState.volume = Math.min(1, demoVideoState.volume + 0.2);
    } else if (action === 'vol-down') {
      if (mediaEl) mediaEl.volume = Math.max(0.1, mediaEl.volume - 0.2);
      if (demoVideoState) demoVideoState.volume = Math.max(0.1, demoVideoState.volume - 0.2);
    }
  }

  function duckMedia(shouldDuck) {
    if (!state.assistant.duckAudioOnSpeak) return;
    if (mediaEl) mediaEl.volume = shouldDuck ? 0.2 : 1.0;
    if (demoVideoState) demoVideoState.volume = shouldDuck ? 0.25 : 1.0;
  }

  // ---------- News, Weather & Climate ----------
  function renderNewsControls() {
    if (!NW) return;
    $('news-edition-select').innerHTML = NW.NEWS_EDITIONS.map(
      (e) => `<option value="${e.code}">${e.label}</option>`
    ).join('');
    $('news-edition-select').value = state.news.edition || NW.detectEditionForLocale(state.language.selected);
    $('saved-news-count').textContent = String((state.news.savedArticles || []).length);

    $('news-categories').innerHTML = NW.NEWS_CATEGORIES.map((c) => `
      <button type="button" class="news-cat-btn ${!viewingSavedNews && state.news.category === c.id ? 'active' : ''}" data-news-cat="${c.id}">
        ${c.icon} ${c.label}
      </button>
    `).join('');
    $('news-categories').querySelectorAll('[data-news-cat]').forEach((btn) => {
      btn.onclick = () => {
        viewingSavedNews = false;
        refreshNews({ category: btn.dataset.newsCat });
      };
    });
  }

  function renderWeatherReport(report) {
    if (!report || !NW) return;
    const unit = state.weather.unit || 'C';
    const c = report.current;
    const loc = report.location;

    $('weather-icon').textContent = c.icon || '🌤️';
    $('weather-temp').textContent = NW.formatTemp(c.tempC, unit);
    $('weather-condition').textContent = `${c.condition} (Feels like ${NW.formatTemp(c.feelsLikeC, unit)})`;
    $('weather-location-label').textContent = [loc.city, loc.region, loc.country].filter(Boolean).join(', ');
    $('weather-updated').textContent = `Updated ${new Date(report.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • ${report.timezone}`;
    $('weather-climate-zone').textContent = report.climateZone?.name || 'Climate Zone';
    $('weather-climate-desc').textContent = report.climateZone?.desc || '';

    const aqiInfo = NW.getAqiLabel(c.aqi);
    const aqiBadge = $('weather-aqi-badge');
    aqiBadge.textContent = `AQI: ${aqiInfo.label}`;
    aqiBadge.className = `badge ${aqiInfo.cls}`;

    const sunrise = c.sunrise ? c.sunrise.split('T')[1] || c.sunrise : '--';
    const sunset = c.sunset ? c.sunset.split('T')[1] || c.sunset : '--';
    $('weather-metrics').innerHTML = [
      { lbl: 'Humidity', val: `${c.humidity}%` },
      { lbl: 'Wind', val: `${Math.round(c.windKmh)} km/h` },
      { lbl: 'Rain Chance', val: `${c.rainProb}%` },
      { lbl: 'UV Index Max', val: `${c.uvMax}` },
      { lbl: 'Pressure', val: `${Math.round(c.pressureHpa || 0)} hPa` },
      { lbl: 'Sunrise / Sunset', val: `${sunrise} / ${sunset}` }
    ].map((m) => `
      <div class="weather-metric">
        <div class="weather-metric-val">${m.val}</div>
        <div class="weather-metric-lbl">${m.lbl}</div>
      </div>
    `).join('');

    $('weather-advice').innerHTML = (report.advice || []).map(
      (t) => `<div class="advice-item">💡 ${t}</div>`
    ).join('');

    $('weather-forecast').innerHTML = (report.forecast || []).map((d) => {
      const dayName = new Date(d.date + 'T00:00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric' });
      return `
        <div class="forecast-day">
          <div class="f-day">${dayName}</div>
          <div class="f-icon">${d.icon}</div>
          <div class="f-temp">${NW.formatTemp(d.maxC, unit)} / ${NW.formatTemp(d.minC, unit)}</div>
          <div class="f-rain">💧 ${d.rainProb}%</div>
        </div>
      `;
    }).join('');
  }

  async function refreshWeather({ city = '', useGps = false } = {}) {
    if (!NW) return null;
    $('weather-updated').textContent = 'Fetching live weather & climate report...';
    try {
      const rep = await NW.fetchWeather({
        city: city || '',
        useGps,
        fallbackCity: state.weather.savedCity || state.profile.city || ''
      });
      state.weather.lastReport = rep;
      if (city) state.weather.savedCity = city;
      else if (rep.location?.city) state.weather.savedCity = rep.location.city;
      persist();
      renderWeatherReport(rep);
      return rep;
    } catch (err) {
      toast(err.message || 'Unable to load weather.', 'warning');
      if (state.weather.lastReport) {
        renderWeatherReport(state.weather.lastReport);
        $('weather-updated').textContent = 'Offline — showing last cached report.';
      } else {
        $('weather-updated').textContent = 'Could not fetch weather. Check internet or search a city.';
      }
      return state.weather.lastReport;
    }
  }

  function renderNewsArticles(articles, isLive = true) {
    currentNewsList = articles || [];
    const savedIds = new Set((state.news.savedArticles || []).map((a) => a.id || a.link));
    const catObj = NW.NEWS_CATEGORIES.find((c) => c.id === state.news.category) || NW.NEWS_CATEGORIES[0];
    $('news-status-text').textContent = viewingSavedNews
      ? `Showing ${currentNewsList.length} saved full report(s)`
      : `${isLive ? 'Live' : 'Offline detailed sample'} • ${catObj.label} • ${currentNewsList.length} stories (${newsCompactMode ? 'Compact' : 'Full Pin-to-Pin'})`;

    const grid = $('news-grid');
    grid.classList.toggle('compact', newsCompactMode);
    $('btn-news-view-mode').textContent = newsCompactMode ? '≡ Compact' : '📌 Pin-to-Pin';

    grid.innerHTML = currentNewsList.length ? currentNewsList.map((a, idx) => {
      const key = a.id || a.link;
      const isSaved = savedIds.has(key);
      const when = a.pubDate ? new Date(a.pubDate).toLocaleString([], { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
      const points = NW.buildKeyPoints(a);
      const imgHtml = (!newsCompactMode && a.image) ? `<img class="news-card-img" src="${a.image}" alt="" loading="lazy" onerror="this.remove()" />` : '';
      const bulletsHtml = (!newsCompactMode && points.length)
        ? `<ul class="news-key-bullets">${points.slice(0, 3).map((p) => `<li>${p}</li>`).join('')}</ul>`
        : '';
      const summaryText = newsCompactMode ? '' : (a.summary || (a.fullText || '').slice(0, 260));
      return `
        <article class="news-card">
          <div class="row space-between">
            <div class="row" style="gap:6px;">
              <span class="badge">${a.source || 'News'}</span>
              ${a.author && a.author !== a.source ? `<span class="text-small text-muted">by ${a.author}</span>` : ''}
            </div>
            <span class="text-small text-muted">${when}</span>
          </div>
          ${imgHtml}
          <a class="news-card-title" href="#" data-open-idx="${idx}">${a.title}</a>
          ${summaryText ? `<div class="news-card-summary">${summaryText}</div>` : ''}
          ${bulletsHtml}
          <div class="news-card-actions">
            <button type="button" class="icon-btn primary" data-open-idx="${idx}" style="height:28px;padding:0 10px;font-size:0.74rem;">📖 Read Full</button>
            <button type="button" class="icon-btn" data-read-idx="${idx}" style="height:28px;padding:0 10px;font-size:0.74rem;">🔊 Listen Full</button>
            <button type="button" class="icon-btn ${isSaved ? 'primary' : ''}" data-save-idx="${idx}" style="height:28px;padding:0 10px;font-size:0.74rem;">${isSaved ? '★ Saved' : '☆ Save'}</button>
            ${a.link ? `<a class="icon-btn" href="${a.link}" target="_blank" rel="noopener" style="height:28px;padding:0 10px;font-size:0.74rem;">↗ Source</a>` : ''}
          </div>
        </article>
      `;
    }).join('') : '<div class="text-muted text-small">No stories found. Try another category or search term.</div>';

    grid.querySelectorAll('[data-open-idx]').forEach((el) => {
      el.onclick = (e) => {
        e.preventDefault();
        openNewsReader(Number(el.dataset.openIdx));
      };
    });
    grid.querySelectorAll('[data-read-idx]').forEach((b) => {
      b.onclick = async () => {
        let art = currentNewsList[Number(b.dataset.readIdx)];
        if (!art) return;
        toast('Preparing full voice news report...');
        art = await NW.fetchFullArticle(art);
        Voice.speak(NW.buildFullNewsSpeech(art));
      };
    });
    grid.querySelectorAll('[data-save-idx]').forEach((b) => {
      b.onclick = () => {
        const art = currentNewsList[Number(b.dataset.saveIdx)];
        if (!art) return;
        toggleSaveArticle(art);
        renderNewsArticles(viewingSavedNews ? state.news.savedArticles : currentNewsList, isLive);
      };
    });
  }

  function toggleSaveArticle(art) {
    const key = art.id || art.link;
    state.news.savedArticles = state.news.savedArticles || [];
    const existingIdx = state.news.savedArticles.findIndex((x) => (x.id || x.link) === key);
    if (existingIdx >= 0) {
      state.news.savedArticles.splice(existingIdx, 1);
      toast('Removed from saved news.');
      persist();
      $('saved-news-count').textContent = String(state.news.savedArticles.length);
      return false;
    } else {
      state.news.savedArticles.unshift(art);
      toast('Full article saved!', 'success');
      persist();
      $('saved-news-count').textContent = String(state.news.savedArticles.length);
      return true;
    }
  }

  function populateReaderContent(art) {
    const catLabel = NW.getCategoryLabel(art.category);
    const when = art.pubDate
      ? new Date(art.pubDate).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : 'Today';
    const wordCount = (art.fullText || art.summary || '').split(/\s+/).filter(Boolean).length;
    const readMins = Math.max(1, Math.round(wordCount / 190));

    $('nr-cat-badge').textContent = catLabel;
    $('nr-source-badge').textContent = art.source || 'News';
    $('nr-title').textContent = art.title;
    $('nr-meta-line').textContent = `Published: ${when} • Author: ${art.author || art.source || 'Editorial Desk'}`;

    const hero = $('nr-hero-img');
    if (art.image) {
      hero.src = art.image;
      hero.classList.remove('hidden');
    } else {
      hero.classList.add('hidden');
    }

    $('nr-pin-kv').innerHTML = [
      { l: 'Category', v: catLabel },
      { l: 'Source', v: art.source || 'News Desk' },
      { l: 'Author / Desk', v: art.author || art.source || 'Staff' },
      { l: 'Location / Edition', v: art.location || art.edition || 'Global' },
      { l: 'Published', v: when },
      { l: 'Read Time', v: `~${readMins} min (${wordCount} words)` }
    ].map((kv) => `<div class="pin-kv"><div class="pin-kv-label">${kv.l}</div><div class="pin-kv-val">${kv.v}</div></div>`).join('');

    const pts = NW.buildKeyPoints(art);
    $('nr-highlights-list').innerHTML = pts.map((p) => `<li>${p}</li>`).join('');

    const bodyRaw = art.fullText || art.summary || 'Full text unavailable for this story. Click Original to open the publisher page.';
    const paras = bodyRaw.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
    $('nr-body').innerHTML = paras.map((p) => `<p>${p.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>`).join('');

    if (art.impact) {
      $('nr-impact-box').innerHTML = `<strong>🎯 Why It Matters / Impact:</strong> ${art.impact}`;
      $('nr-impact-box').classList.remove('hidden');
    } else {
      $('nr-impact-box').classList.add('hidden');
    }

    if (art.related && art.related.length) {
      $('nr-related-list').innerHTML = art.related.map((r) => `<a class="chip" href="${r.url}" target="_blank" rel="noopener">${r.title}</a>`).join('');
      $('nr-related-wrap').classList.remove('hidden');
    } else {
      $('nr-related-wrap').classList.add('hidden');
    }

    $('nr-source-link').href = art.link || '#';
    const isSaved = (state.news.savedArticles || []).some((x) => (x.id || x.link) === (art.id || art.link));
    $('nr-save-btn').textContent = isSaved ? '★ Saved' : '☆ Save';
    $('nr-prev-btn').disabled = activeReaderIdx <= 0;
    $('nr-next-btn').disabled = activeReaderIdx >= currentNewsList.length - 1;
  }

  async function openNewsReader(idx) {
    const art = currentNewsList[idx];
    if (!art) return;
    activeReaderIdx = idx;
    $('news-reader-overlay').classList.add('open');
    $('nr-extract-status').textContent = art.fetchedFull || art.id?.startsWith('off_') ? 'Complete report' : 'Loading full article text...';
    populateReaderContent(art);

    if (!art.fetchedFull && art.link && !art.id?.startsWith('off_')) {
      const updated = await NW.fetchFullArticle(art);
      if (activeReaderIdx === idx) {
        populateReaderContent(updated);
        $('nr-extract-status').textContent = updated.fullText.length > 420 ? 'Full report extracted' : 'Publisher summary shown (tap Original for full site)';
      }
      persist();
    }
  }

  async function refreshNews({ category, edition, query = '' } = {}) {
    if (!NW) return { articles: [], live: false };
    if (category) state.news.category = category;
    if (edition) state.news.edition = edition;
    renderNewsControls();
    $('news-status-text').textContent = 'Loading daily headlines...';
    const res = await NW.fetchNews({
      category: state.news.category || 'top',
      edition: state.news.edition || 'IN-en',
      query
    });
    state.news.lastArticles = res.articles;
    state.news.lastFetchedAt = res.fetchedAt;
    persist();
    renderNewsArticles(res.articles, res.live);
    return res;
  }

  // ---------- Color Theme & Wallpaper Gallery ----------
  function selectTheme(themeId) {
    if (!Themes) return;
    const t = Themes.getThemeById(themeId);
    state.ui.themeId = t.id;
    state.ui.theme = t.mode;
    state.ui.customPrimary = '';
    state.ui.customAccent = '';
    persist();
    applyUI();
    renderThemeGallery();
    toast(`Theme changed to ${t.name}`, 'success');
  }

  function renderThemeGallery() {
    if (!Themes || !$('theme-gallery-grid')) return;
    const currentId = state.ui.themeId || (state.ui.theme === 'light' ? 'cloud' : 'midnight');
    const items = Themes.COLOR_THEMES.filter((t) => themeFilter === 'all' || t.mode === themeFilter);

    $('theme-gallery-grid').innerHTML = items.map((t) => {
      const active = t.id === currentId;
      return `
        <button type="button" class="theme-card ${active ? 'active' : ''}" data-pick-theme="${t.id}" data-mode="${t.mode}">
          <div class="theme-preview" style="background:${t.previewBg};">
            ${active ? '<span class="theme-active-check">✓ Active</span>' : `<span class="theme-active-check">${t.tag}</span>`}
            <div class="theme-preview-mock">
              <div class="theme-mock-orb" style="background:radial-gradient(circle at 35% 35%, #fff, ${t.vars['--primary']} 45%, ${t.vars['--accent']} 100%);"></div>
              <div class="theme-mock-lines">
                <div class="theme-mock-bar"></div>
                <div class="theme-mock-bar short"></div>
                <div class="theme-mock-bar" style="width:80%;opacity:0.5;"></div>
              </div>
            </div>
          </div>
          <div class="theme-card-body">
            <div class="theme-card-title">
              <span>${t.name}</span>
              <span class="badge">${t.mode === 'light' ? '☀️ Light' : '🌙 Dark'}</span>
            </div>
            <div class="theme-card-desc">${t.desc}</div>
            <div class="theme-swatches">
              ${t.swatches.map((s) => `<span class="theme-swatch" style="background:${s};" title="${s}"></span>`).join('')}
            </div>
          </div>
        </button>
      `;
    }).join('');

    $('theme-gallery-grid').querySelectorAll('[data-pick-theme]').forEach((card) => {
      card.onclick = () => selectTheme(card.dataset.pickTheme);
    });

    ['all', 'dark', 'light'].forEach((f) => {
      const el = $(`theme-filter-${f}`);
      if (el) el.classList.toggle('primary', themeFilter === f);
    });
  }

  // ---------- Smart Calls UI ----------
  function renderCallsPanel() {
    const contacts = state.calls.contacts || [];
    $('call-presets').innerHTML = contacts.map((c) => `
      <button class="icon-btn" data-sim-contact="${c.id}" style="justify-content:flex-start;">
        <span>${c.blocked ? '🚫' : c.vip ? '⭐' : '📞'}</span>
        <span>${c.name}</span>
      </button>
    `).join('');
    $('call-presets').querySelectorAll('[data-sim-contact]').forEach((b) => {
      b.onclick = () => {
        const c = contacts.find((x) => x.id === b.dataset.simContact);
        Calls.triggerIncomingCall(c);
      };
    });

    $('call-auto-mode').value = state.calls.autoAnswerMode || 'off';
    $('call-auto-delay').value = state.calls.autoAnswerDelaySec || 5;
    $('call-delay-val').textContent = `${state.calls.autoAnswerDelaySec || 5}s`;
    $('call-auto-speaker').checked = !!state.calls.autoSpeakerOnAnswer;
    $('call-voice-verify').checked = !!state.security.voiceVerifyCalls;
    $('call-block-spam').checked = !!state.calls.blockSpam;
    $('call-dnd').checked = !!state.calls.dndEnabled;
    $('call-quick-sms').value = state.calls.quickSmsReply || '';

    $('contacts-list').innerHTML = contacts.map((c) => `
      <div class="list-item">
        <div class="list-item-main">
          <div class="list-item-title">${c.name} ${c.vip ? '<span class="badge success">VIP</span>' : ''} ${c.blocked ? '<span class="badge danger">Blocked</span>' : ''}</div>
          <div class="list-item-sub">${c.phone} • ${c.relation || 'Contact'}</div>
        </div>
        <button class="icon-btn" data-toggle-vip="${c.id}">${c.vip ? 'Un-VIP' : 'VIP'}</button>
        <button class="icon-btn danger" data-toggle-block="${c.id}">${c.blocked ? 'Unblock' : 'Block'}</button>
      </div>
    `).join('');
    $('contacts-list').querySelectorAll('[data-toggle-vip]').forEach((b) => {
      b.onclick = () => {
        const c = state.calls.contacts.find((x) => x.id === b.dataset.toggleVip);
        if (c) { c.vip = !c.vip; c.blocked = false; persist(); renderCallsPanel(); }
      };
    });
    $('contacts-list').querySelectorAll('[data-toggle-block]').forEach((b) => {
      b.onclick = () => {
        const c = state.calls.contacts.find((x) => x.id === b.dataset.toggleBlock);
        if (c) { c.blocked = !c.blocked; c.vip = false; persist(); renderCallsPanel(); }
      };
    });

    const logs = state.calls.logs || [];
    $('call-logs-list').innerHTML = logs.length ? logs.map((l) => `
      <div class="list-item">
        <div class="list-item-main">
          <div class="list-item-title">${l.caller} <span class="badge">${l.status}</span></div>
          <div class="list-item-sub">${l.phone} • ${formatTime(l.durationSec || 0)} • ${new Date(l.at).toLocaleString()}</div>
          ${l.transcript ? `<div class="text-small text-muted mt-1">${l.transcript}</div>` : ''}
        </div>
      </div>
    `).join('') : '<div class="text-muted text-small">No calls recorded yet. Try simulating an incoming call above!</div>';
  }

  function renderCallOverlay(call) {
    const overlay = $('call-overlay');
    const navBadge = $('call-nav-badge');
    if (!call) {
      overlay.classList.remove('open');
      navBadge.classList.add('hidden');
      setStatus(Voice.isListening() ? 'listening' : 'idle');
      return;
    }

    overlay.classList.add('open');
    navBadge.classList.remove('hidden');
    setStatus('calling');

    $('call-caller-name').textContent = call.caller;
    $('call-caller-phone').textContent = call.phone;
    $('call-badge').textContent = call.isVip ? '⭐ VIP Incoming Call' : call.relation || 'Call';
    $('call-transcript').textContent = call.transcript || '';

    const avatar = $('call-avatar');
    avatar.classList.toggle('ringing', call.status === 'ringing');

    if (call.status === 'ringing') {
      $('call-timer').textContent = call.autoAnswerIn > 0
        ? `Auto-answering in ${call.autoAnswerIn}s...`
        : 'Ringing... Say "pickup" or "answer it"';
      $('call-actions').innerHTML = `
        <button class="call-btn pickup" id="ca-pickup"><span class="emoji">📞</span><span>Pickup</span></button>
        <button class="call-btn" id="ca-screen"><span class="emoji">🤖</span><span>AI Screen</span></button>
        <button class="call-btn decline" id="ca-decline"><span class="emoji">📵</span><span>Decline</span></button>
        <button class="call-btn" id="ca-sms" style="grid-column:span 3;"><span class="emoji">💬</span><span>Decline &amp; Send Quick SMS</span></button>
      `;
      $('ca-pickup').onclick = () => Calls.answerCall('manual');
      $('ca-screen').onclick = () => Calls.screenCall();
      $('ca-decline').onclick = () => Calls.declineCall();
      $('ca-sms').onclick = () => Calls.sendQuickSms();
    } else if (call.status === 'screening') {
      $('call-timer').textContent = 'AI Assistant Screening Call...';
      $('call-actions').innerHTML = `
        <button class="call-btn pickup" id="ca-pickup"><span class="emoji">📞</span><span>Take Over</span></button>
        <button class="call-btn decline" id="ca-decline" style="grid-column:span 2;"><span class="emoji">📵</span><span>End Call</span></button>
      `;
      $('ca-pickup').onclick = () => Calls.answerCall('takeover');
      $('ca-decline').onclick = () => Calls.declineCall('Screened & Ended');
    } else {
      $('call-timer').textContent = call.onHold ? `ON HOLD • ${formatTime(call.durationSec)}` : `Connected • ${formatTime(call.durationSec)}`;
      $('call-actions').innerHTML = `
        <button class="call-btn ${call.muted ? 'active' : ''}" id="ca-mute"><span class="emoji">${call.muted ? '🔇' : '🎙️'}</span><span>${call.muted ? 'Unmute' : 'Mute'}</span></button>
        <button class="call-btn ${call.speaker ? 'active' : ''}" id="ca-speaker"><span class="emoji">🔊</span><span>Speaker</span></button>
        <button class="call-btn ${call.onHold ? 'active' : ''}" id="ca-hold"><span class="emoji">⏸</span><span>Hold</span></button>
        <button class="call-btn decline" id="ca-decline" style="grid-column:span 3;"><span class="emoji">📵</span><span>End Call</span></button>
      `;
      $('ca-mute').onclick = () => Calls.toggleMute();
      $('ca-speaker').onclick = () => Calls.toggleSpeaker();
      $('ca-hold').onclick = () => Calls.toggleHold();
      $('ca-decline').onclick = () => Calls.declineCall();
    }
  }

  // ---------- History ----------
  function renderHistory() {
    const q = ($('history-search').value || '').toLowerCase();
    const filter = $('history-filter').value || 'all';
    const masked = !!state.security.privacyMode;
    const list = (state.history || []).filter((h) => {
      if (filter === 'starred' && !h.starred) return false;
      if (filter !== 'all' && filter !== 'starred' && h.category !== filter) return false;
      if (q && !(`${h.text} ${h.reply}`).toLowerCase().includes(q)) return false;
      return true;
    });

    $('history-list').innerHTML = list.length ? list.map((h) => `
      <div class="list-item">
        <div class="list-item-main">
          <div class="list-item-title">
            <span class="badge">${h.category}</span>
            <span style="margin-left:6px;">${masked ? '••••••••••••' : h.text}</span>
          </div>
          ${h.reply ? `<div class="list-item-sub">${masked ? 'Privacy Mode enabled' : h.reply}</div>` : ''}
          <div class="list-item-sub">${new Date(h.at).toLocaleString()} • ${h.locale}</div>
        </div>
        <button class="icon-btn" data-star="${h.id}">${h.starred ? '★' : '☆'}</button>
      </div>
    `).join('') : '<div class="text-muted text-small">No matching history entries yet.</div>';

    $('history-list').querySelectorAll('[data-star]').forEach((b) => {
      b.onclick = () => {
        const it = state.history.find((x) => x.id === b.dataset.star);
        if (it) { it.starred = !it.starred; persist(); renderHistory(); }
      };
    });
  }

  // ---------- Profile ----------
  function renderProfile() {
    const p = state.profile;
    $('prof-fullname').value = p.fullName || '';
    $('prof-nickname').value = p.nickname || '';
    $('prof-email').value = p.email || '';
    $('prof-phone').value = p.phone || '';
    $('prof-dob').value = p.dob || '';
    $('prof-city').value = p.city || '';
    $('prof-profession').value = p.profession || '';
    $('prof-greeting').value = p.greetingStyle || 'friendly';
    $('prof-emerg-name').value = p.emergencyContactName || '';
    $('prof-emerg-phone').value = p.emergencyContactPhone || '';
    $('prof-passphrase').value = p.voicePassphrase || '';
    $('voiceprint-status').textContent = p.voiceprintProfile
      ? `✅ Enrolled • Pitch ~${p.voiceprintProfile.meanPitch} Hz • ${new Date(p.voiceprintProfile.enrolledAt).toLocaleDateString()}`
      : 'Not enrolled yet. Click below and speak for 3 seconds.';
  }

  // ---------- Security ----------
  function renderSecurity() {
    const audit = Security.getSecurityScore(state);
    $('sec-score').textContent = `${audit.score}%`;
    $('sec-bio-state').textContent = state.security.biometricEnabled ? 'Enabled' : (Security.isBiometricSupported() ? 'Ready' : 'Needs HTTPS');
    $('sec-pin-state').textContent = state.security.pinHash ? 'Active' : 'Not Set';
    $('sec-autolock').value = String(state.security.autoLockMinutes || 0);
    $('sec-lock-on-start').checked = !!state.security.requireUnlockOnStart;
    $('sec-privacy-mode').checked = !!state.security.privacyMode;

    $('sec-checklist').innerHTML = audit.items.map((it) => `
      <div class="list-item" style="padding:8px 10px;">
        <span>${it.ok ? '✅' : '⚠️'} ${it.label}</span>
      </div>
    `).join('');

    const logs = state.security.auditLog || [];
    $('sec-audit-log').innerHTML = logs.length ? logs.map((l) => `
      <div class="list-item" style="padding:7px 10px;">
        <div class="list-item-main">
          <div class="text-small"><strong>${l.event}</strong></div>
          <div class="text-small text-muted">${new Date(l.at).toLocaleString()}</div>
        </div>
      </div>
    `).join('') : '<div class="text-muted text-small">No security events yet.</div>';
  }

  function lockApp(reason = 'Locked for your security') {
    if (!state.security.pinHash && !state.security.biometricEnabled) {
      toast('Set a PIN or enable Biometrics in Security first.', 'warning');
      switchView('security');
      return;
    }
    $('lock-reason').textContent = reason;
    $('lock-error').textContent = '';
    $('lock-pin-input').value = '';
    $('lock-bio-btn').classList.toggle('hidden', !state.security.biometricEnabled);
    $('lock-overlay').classList.add('open');
  }

  // ---------- Environment & Bridge ----------
  function renderEnvironment() {
    const env = Core.detectEnvironment();
    $('env-summary').textContent = `${env.device} • ${env.online ? 'Online' : 'Offline'}`;
    $('net-dot').className = `dot ${env.online ? 'online' : 'warning'}`;
    $('env-device').textContent = env.device;
    $('env-os').textContent = env.os;
    $('env-secure').textContent = window.isSecureContext ? 'HTTPS / Local' : 'Limited';

    if (navigator.getBattery) {
      navigator.getBattery().then((b) => {
        $('env-battery').textContent = `${Math.round(b.level * 100)}%${b.charging ? ' ⚡' : ''}`;
      }).catch(() => { $('env-battery').textContent = 'N/A'; });
    } else {
      $('env-battery').textContent = 'AC / N/A';
    }
  }

  async function pingBridge() {
    const dot = $('bridge-dot');
    const txt = $('bridge-status-text');
    const isLocalHost = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
    const env = Core.detectEnvironment();
    // Skip localhost HTTP ping on HTTPS mobile sites to avoid mixed-content errors
    if (env.device === 'Mobile' || (location.protocol === 'https:' && !isLocalHost && /^http:\/\/(127\.0\.0\.1|localhost)/i.test(state.operator.bridgeUrl || ''))) {
      dot.className = 'dot';
      txt.textContent = 'PC Bridge: Desktop only';
      return;
    }
    const res = await Core.callOperatorBridge(state, 'ping');
    if (res.ok) {
      dot.className = 'dot online';
      txt.textContent = `PC Bridge: Connected`;
    } else {
      dot.className = 'dot';
      txt.textContent = `PC Bridge: Standby`;
    }
  }

  // ---------- Voice-Guided Onboarding Registration Wizard ----------
  function renderOnboardingStep() {
    const dots = $('ob-dots').querySelectorAll('.step-dot');
    dots.forEach((d, i) => {
      d.classList.toggle('active', i === obStep);
      d.classList.toggle('done', i < obStep);
    });
    $('ob-prev').disabled = obStep === 0;
    $('ob-next').textContent = obStep === 3 ? 'Finish & Start 🚀' : 'Next →';

    const content = $('ob-content');
    if (obStep === 0) {
      content.innerHTML = `
        <h2 style="margin:0 0 6px;">👋 Welcome! Let's personalize your assistant</h2>
        <p class="text-muted text-small">Choose any name for your assistant. You can change it anytime instantly by voice or inside the app.</p>
        <div class="field mt-2">
          <label>Assistant Name</label>
          <input class="input" id="ob-asst-name" value="${state.assistant.name}" placeholder="e.g. Nova, Aria, Jarvis, Kavi" />
        </div>
        <div class="quick-chips" style="justify-content:flex-start;">
          ${['Nova', 'Aria', 'Jarvis', 'Kavi', 'Friday'].map((n) => `<button type="button" class="chip" data-ob-name="${n}">${n}</button>`).join('')}
        </div>
      `;
      content.querySelectorAll('[data-ob-name]').forEach((b) => {
        b.onclick = () => { $('ob-asst-name').value = b.dataset.obName; };
      });
      Voice.speak(`Welcome! I'm excited to be your personal AI assistant. Please choose a name for me and click next.`);
    } else if (obStep === 1) {
      const langOpts = Lang.WORLD_LANGUAGES.map((l) => `<option value="${l.code}" ${l.code === state.language.selected ? 'selected' : ''}>${l.name}</option>`).join('');
      content.innerHTML = `
        <h2 style="margin:0 0 6px;">🌍 Choose Language &amp; Voice</h2>
        <p class="text-muted text-small">Your assistant communicates by voice and typing in all world languages.</p>
        <div class="field mt-2"><label>Preferred Language</label><select class="select" id="ob-lang">${langOpts}</select></div>
        <div class="field"><label>Assistant Voice Gender</label>
          <div class="row">
            <button type="button" class="icon-btn ${state.assistant.voiceGender === 'female' ? 'primary' : ''}" id="ob-vf" style="flex:1;">♀️ Female Voice</button>
            <button type="button" class="icon-btn ${state.assistant.voiceGender === 'male' ? 'primary' : ''}" id="ob-vm" style="flex:1;">♂️ Male Voice</button>
          </div>
        </div>
      `;
      $('ob-vf').onclick = () => {
        if ($('ob-lang')) state.language.selected = $('ob-lang').value;
        state.assistant.voiceGender = 'female';
        renderOnboardingStep();
        Voice.speak(`Hi! I am ${state.assistant.name}, using my female voice.`, state.language.selected);
      };
      $('ob-vm').onclick = () => {
        if ($('ob-lang')) state.language.selected = $('ob-lang').value;
        state.assistant.voiceGender = 'male';
        renderOnboardingStep();
        Voice.speak(`Hi! I am ${state.assistant.name}, using my male voice.`, state.language.selected);
      };
    } else if (obStep === 2) {
      content.innerHTML = `
        <h2 style="margin:0 0 6px;">👤 Register Your Profile Details</h2>
        <p class="text-muted text-small">This helps ${state.assistant.name} greet you properly and handle emergency calls.</p>
        <div class="grid-2 mt-2">
          <div class="field"><label>Full Name</label><input class="input" id="ob-fullname" value="${state.profile.fullName}" placeholder="Your name" /></div>
          <div class="field"><label>Nickname (how I call you)</label><input class="input" id="ob-nickname" value="${state.profile.nickname}" placeholder="Short name" /></div>
          <div class="field"><label>Phone Number</label><input class="input" id="ob-phone" value="${state.profile.phone}" placeholder="+1 ..." /></div>
          <div class="field"><label>City</label><input class="input" id="ob-city" value="${state.profile.city}" placeholder="Your city" /></div>
          <div class="field"><label>Email</label><input class="input" id="ob-email" value="${state.profile.email}" placeholder="you@example.com" /></div>
          <div class="field"><label>Emergency Contact Phone</label><input class="input" id="ob-emerg" value="${state.profile.emergencyContactPhone}" placeholder="Trusted contact" /></div>
        </div>
      `;
      Voice.speak(`Please enter your name and contact details so I can address you properly and protect your calls.`);
    } else if (obStep === 3) {
      content.innerHTML = `
        <h2 style="margin:0 0 6px;">🛡️ Distance Mode &amp; Security</h2>
        <p class="text-muted text-small">Set microphone sensitivity and an optional PIN lock to protect your assistant.</p>
        <div class="field mt-2">
          <label>Voice Distance Sensitivity</label>
          <select class="select" id="ob-dist">
            <option value="near">Near (close to device)</option>
            <option value="room" selected>Room Distance (1–3 meters)</option>
            <option value="far">Far Field (3–6 meters boost)</option>
          </select>
        </div>
        <div class="field">
          <label>Optional Security PIN (4+ digits)</label>
          <input class="input" type="password" inputmode="numeric" id="ob-pin" placeholder="Leave blank to set later" />
        </div>
        <div class="text-small text-muted">You can enable Fingerprint / Face ID / Windows Hello anytime in the Security tab.</div>
      `;
      Voice.speak(`Last step! Choose your microphone distance sensitivity and an optional security PIN.`);
    }
  }

  function saveOnboardingStep() {
    if (obStep === 0) {
      const n = ($('ob-asst-name')?.value || '').trim();
      if (n) renameAssistant(n);
    } else if (obStep === 1) {
      if ($('ob-lang')) state.language.selected = $('ob-lang').value;
    } else if (obStep === 2) {
      state.profile.fullName = ($('ob-fullname')?.value || '').trim();
      state.profile.nickname = ($('ob-nickname')?.value || '').trim();
      state.profile.phone = ($('ob-phone')?.value || '').trim();
      state.profile.city = ($('ob-city')?.value || '').trim();
      state.profile.email = ($('ob-email')?.value || '').trim();
      state.profile.emergencyContactPhone = ($('ob-emerg')?.value || '').trim();
    } else if (obStep === 3) {
      if ($('ob-dist')) state.assistant.distanceMode = $('ob-dist').value;
    }
    persist();
  }

  // ---------- Event Bindings ----------
  function bindEvents() {
    // Navigation
    document.querySelectorAll('#sidebar-nav .nav-item, #mobile-nav button').forEach((btn) => {
      btn.onclick = () => switchView(btn.dataset.view);
    });

    // Topbar actions
    $('open-rename-btn').onclick = () => {
      $('modal-rename-input').value = state.assistant.name;
      $('rename-overlay').classList.add('open');
      setTimeout(() => $('modal-rename-input').focus(), 50);
    };
    $('modal-rename-cancel').onclick = () => $('rename-overlay').classList.remove('open');
    document.querySelectorAll('[data-preset-name]').forEach((b) => {
      b.onclick = () => { $('modal-rename-input').value = b.dataset.presetName; };
    });
    $('modal-rename-form').onsubmit = (e) => {
      e.preventDefault();
      renameAssistant($('modal-rename-input').value);
      $('rename-overlay').classList.remove('open');
      Voice.speak(Lang.getPhrase(state.language.selected, 'renamed', state.assistant.name));
    };

    $('topbar-themes-btn').onclick = () => switchView('themes');
    $('btn-open-theme-gallery').onclick = () => switchView('themes');
    document.querySelectorAll('[data-theme-filter]').forEach((btn) => {
      btn.onclick = () => {
        themeFilter = btn.dataset.themeFilter;
        renderThemeGallery();
      };
    });
    $('wallpaper-file-input').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f || !Themes) return;
      try {
        const dataUrl = await Themes.compressWallpaperFile(f, 1440, 0.78);
        state.ui.wallpaperDataUrl = dataUrl;
        persist();
        applyUI();
        toast('Custom wallpaper photo applied!', 'success');
      } catch (err) {
        toast(err.message || 'Could not load image.', 'danger');
      }
    };
    $('btn-clear-wallpaper').onclick = () => {
      state.ui.wallpaperDataUrl = '';
      persist();
      applyUI();
      toast('Custom wallpaper removed.');
    };
    $('wp-blur-range').oninput = (e) => {
      state.ui.wallpaperBlur = Number(e.target.value);
      $('val-wp-blur').textContent = `${e.target.value}px`;
      applyUI();
      persist();
    };
    $('wp-dim-range').oninput = (e) => {
      state.ui.wallpaperDim = Number(e.target.value) / 100;
      $('val-wp-dim').textContent = `${e.target.value}%`;
      applyUI();
      persist();
    };
    $('btn-apply-custom-colors').onclick = () => {
      state.ui.customPrimary = $('custom-primary-picker').value;
      state.ui.customAccent = $('custom-accent-picker').value;
      persist();
      applyUI();
      toast('Custom accent colors applied!', 'success');
    };
    $('btn-reset-custom-colors').onclick = () => {
      state.ui.customPrimary = '';
      state.ui.customAccent = '';
      persist();
      applyUI();
      toast('Reset to theme default colors.');
    };

    $('topbar-voice-toggle').onclick = () => {
      state.assistant.voiceGender = state.assistant.voiceGender === 'male' ? 'female' : 'male';
      state.assistant.voiceURI = '';
      persist();
      applyUI();
      Voice.speak(`Switched to ${state.assistant.voiceGender} voice.`);
    };
    $('topbar-handsfree-btn').onclick = () => {
      state.assistant.handsFreeActive = !state.assistant.handsFreeActive;
      persist();
      applyUI();
      if (state.assistant.handsFreeActive) {
        Voice.startListening({ singleShot: false });
        toast('Hands-Free mode enabled — listening continuously.', 'success');
      } else {
        Voice.stopListening();
        toast('Hands-Free mode paused.');
      }
    };
    $('topbar-stop-btn').onclick = () => {
      Voice.stopSpeaking();
      controlMedia('pause');
      toast('Stopped speaking & paused active media.');
    };
    $('topbar-lock-btn').onclick = () => lockApp('Manually locked');

    // Orb & Voice Hub
    const toggleListen = () => {
      if (Voice.isListening()) {
        Voice.stopListening();
      } else {
        assistantPaused = false;
        Voice.startListening({ singleShot: false });
      }
    };
    $('voice-orb').onclick = toggleListen;
    $('btn-listen-toggle').onclick = toggleListen;
    $('btn-pause-resume').onclick = () => {
      assistantPaused = !assistantPaused;
      if (assistantPaused) {
        Voice.stopSpeaking();
        controlMedia('pause');
        $('btn-pause-resume').textContent = '▶️ Resume';
        Voice.speak(Lang.getPhrase(state.language.selected, 'paused', state.assistant.name));
      } else {
        controlMedia('resume');
        $('btn-pause-resume').textContent = '⏸ Pause';
        Voice.speak(Lang.getPhrase(state.language.selected, 'resumed', state.assistant.name));
      }
      setStatus(Voice.isListening() ? 'listening' : 'idle');
    };
    $('btn-sim-call-quick').onclick = () => Calls.triggerIncomingCall();
    $('btn-sim-call-main').onclick = () => Calls.triggerIncomingCall();

    $('quick-distance').onchange = (e) => {
      state.assistant.distanceMode = e.target.value;
      Voice.updateDistanceGain(e.target.value);
      persist();
      toast(`Microphone sensitivity set to ${e.target.value.toUpperCase()}`, 'success');
    };
    $('quick-lang').onchange = (e) => {
      state.language.selected = e.target.value;
      persist();
      applyUI();
      const info = Lang.getLanguageInfo(e.target.value);
      toast(`Language switched to ${info.name}`, 'success');
    };

    document.querySelectorAll('.chip[data-cmd]').forEach((c) => {
      c.onclick = () => handleUserInput(c.dataset.cmd, 'text');
    });

    // Chat
    $('chat-form').onsubmit = (e) => {
      e.preventDefault();
      const v = $('chat-input').value;
      $('chat-input').value = '';
      handleUserInput(v, 'text');
    };
    $('btn-mic-once').onclick = () => {
      assistantPaused = false;
      Voice.startListening({ singleShot: true, bypassWake: true });
    };
    $('btn-greet').onclick = () => {
      const msg = Lang.getPhrase(state.language.selected, 'hello', state.profile.nickname || state.profile.fullName || 'friend', state.assistant.name);
      appendMessage('assistant', msg);
      Voice.speak(msg);
    };
    $('btn-clear-chat').onclick = () => { $('chat-messages').innerHTML = ''; };

    // Apps & Media
    $('app-search').oninput = (e) => renderApps(e.target.value);
    $('btn-play-demo-video').onclick = () => {
      playDemoVideo('Ambient AI Visualizer (Demo Video)');
      Voice.speak(Lang.getPhrase(state.language.selected, 'openingVideo', 'Ambient AI Visualizer'));
    };
    $('local-video-input').onchange = (e) => {
      const f = e.target.files?.[0];
      if (f) {
        const url = URL.createObjectURL(f);
        loadVideoElement(url, f.name);
        Voice.speak(Lang.getPhrase(state.language.selected, 'openingVideo', f.name));
      }
    };
    $('video-url-form').onsubmit = (e) => {
      e.preventDefault();
      const q = $('video-url-input').value;
      $('video-url-input').value = '';
      openVideo(q);
      Voice.speak(Lang.getPhrase(state.language.selected, 'openingVideo', q));
    };
    $('media-pause-btn').onclick = () => {
      const paused = $('media-pause-btn').textContent.includes('Resume');
      controlMedia(paused ? 'resume' : 'pause');
    };
    $('media-mute-btn').onclick = () => {
      const muted = $('media-mute-btn').textContent.includes('Unmute');
      controlMedia(muted ? 'unmute' : 'mute');
    };
    $('media-close-btn').onclick = () => controlMedia('stop');
    $('internal-app-close').onclick = () => {
      $('internal-app-stage').classList.add('hidden');
      hideHud();
    };
    $('custom-app-form').onsubmit = (e) => {
      e.preventDefault();
      state.customApps = state.customApps || [];
      state.customApps.push({
        id: 'custom_' + Date.now(),
        name: $('capp-name').value.trim(),
        icon: '🧩',
        category: 'Custom',
        webUrl: $('capp-url').value.trim(),
        winCmd: $('capp-win').value.trim()
      });
      persist();
      renderApps();
      e.target.reset();
      toast('Custom app added!', 'success');
    };

    // Floating HUD
    $('hud-pause-btn').onclick = () => $('media-pause-btn').click();
    $('hud-talk-btn').onclick = () => Voice.startListening({ singleShot: true, bypassWake: true });
    $('hud-stop-btn').onclick = () => controlMedia('stop');

    // News, Weather & Climate
    $('btn-weather-gps').onclick = () => refreshWeather({ useGps: true });
    $('btn-weather-unit').onclick = () => {
      state.weather.unit = state.weather.unit === 'F' ? 'C' : 'F';
      persist();
      if (state.weather.lastReport) renderWeatherReport(state.weather.lastReport);
      toast(`Temperature unit switched to °${state.weather.unit}`);
    };
    $('btn-weather-speak').onclick = async () => {
      const rep = state.weather.lastReport || await refreshWeather({ useGps: !state.weather.savedCity, city: state.weather.savedCity });
      Voice.speak(NW.buildWeatherSpeech(rep, state.weather.unit || 'C', state.profile.nickname || state.profile.fullName || ''));
    };
    $('weather-search-form').onsubmit = (e) => {
      e.preventDefault();
      const city = $('weather-city-input').value.trim();
      if (city) refreshWeather({ city });
    };
    $('news-edition-select').onchange = (e) => {
      viewingSavedNews = false;
      refreshNews({ edition: e.target.value });
    };
    $('news-search-form').onsubmit = (e) => {
      e.preventDefault();
      viewingSavedNews = false;
      refreshNews({ query: $('news-search-input').value.trim() });
    };
    $('btn-news-speak-full').onclick = () => {
      const list = viewingSavedNews ? (state.news.savedArticles || []) : (state.news.lastArticles || []);
      const catObj = NW.NEWS_CATEGORIES.find((c) => c.id === state.news.category) || NW.NEWS_CATEGORIES[0];
      Voice.speak(NW.buildNewsSpeech(list, viewingSavedNews ? 'Saved News' : catObj.label, 3, true));
    };
    $('btn-news-speak').onclick = () => {
      const list = viewingSavedNews ? (state.news.savedArticles || []) : (state.news.lastArticles || []);
      const catObj = NW.NEWS_CATEGORIES.find((c) => c.id === state.news.category) || NW.NEWS_CATEGORIES[0];
      Voice.speak(NW.buildNewsSpeech(list, viewingSavedNews ? 'Saved News' : catObj.label, 5, false));
    };
    $('btn-news-view-mode').onclick = () => {
      newsCompactMode = !newsCompactMode;
      renderNewsArticles(viewingSavedNews ? (state.news.savedArticles || []) : (state.news.lastArticles || []), true);
    };
    // Full Pin-to-Pin News Reader Modal Controls
    $('nr-close-btn').onclick = () => {
      $('news-reader-overlay').classList.remove('open');
      Voice.stopSpeaking();
    };
    $('nr-listen-btn').onclick = () => {
      const art = currentNewsList[activeReaderIdx];
      if (art) Voice.speak(NW.buildFullNewsSpeech(art));
    };
    $('nr-stop-btn').onclick = () => Voice.stopSpeaking();
    $('nr-save-btn').onclick = () => {
      const art = currentNewsList[activeReaderIdx];
      if (!art) return;
      const saved = toggleSaveArticle(art);
      $('nr-save-btn').textContent = saved ? '★ Saved' : '☆ Save';
      renderNewsArticles(viewingSavedNews ? state.news.savedArticles : currentNewsList, true);
    };
    $('nr-copy-btn').onclick = async () => {
      const art = currentNewsList[activeReaderIdx];
      if (!art) return;
      const text = `${art.title}\nSource: ${art.source} | ${art.pubDate || ''}\n\nKey Highlights:\n${NW.buildKeyPoints(art).map((p) => '• ' + p).join('\n')}\n\n${art.fullText || art.summary || ''}\n\nLink: ${art.link || ''}`;
      try {
        await navigator.clipboard.writeText(text);
        toast('Full Pin-to-Pin news copied!', 'success');
      } catch {
        toast('Copy blocked by browser — select text manually.', 'warning');
      }
    };
    $('nr-prev-btn').onclick = () => { if (activeReaderIdx > 0) openNewsReader(activeReaderIdx - 1); };
    $('nr-next-btn').onclick = () => { if (activeReaderIdx < currentNewsList.length - 1) openNewsReader(activeReaderIdx + 1); };
    $('btn-news-saved').onclick = () => {
      viewingSavedNews = !viewingSavedNews;
      renderNewsControls();
      if (viewingSavedNews) renderNewsArticles(state.news.savedArticles || [], true);
      else renderNewsArticles(state.news.lastArticles || [], true);
    };
    $('btn-refresh-nw').onclick = () => {
      refreshWeather({ useGps: false, city: state.weather.savedCity || state.profile.city || '' });
      refreshNews({ category: state.news.category || 'top' });
    };
    $('btn-daily-briefing').onclick = async () => {
      const [rep, newsRes] = await Promise.all([
        refreshWeather({ useGps: !state.weather.savedCity, city: state.weather.savedCity || '' }),
        refreshNews({ category: 'top' })
      ]);
      const speech = `${NW.buildWeatherSpeech(rep, state.weather.unit || 'C', state.profile.nickname || state.profile.fullName || '')} ${NW.buildNewsSpeech(newsRes.articles, 'Top Headlines', 4)}`;
      appendMessage('assistant', speech, '🎙️ Daily Briefing');
      Voice.speak(speech);
    };

    // Calls Settings
    $('call-auto-mode').onchange = (e) => { state.calls.autoAnswerMode = e.target.value; persist(); };
    $('call-auto-delay').oninput = (e) => {
      state.calls.autoAnswerDelaySec = Number(e.target.value);
      $('call-delay-val').textContent = `${e.target.value}s`;
      persist();
    };
    $('call-auto-speaker').onchange = (e) => { state.calls.autoSpeakerOnAnswer = e.target.checked; persist(); };
    $('call-voice-verify').onchange = (e) => { state.security.voiceVerifyCalls = e.target.checked; persist(); };
    $('call-block-spam').onchange = (e) => { state.calls.blockSpam = e.target.checked; persist(); };
    $('call-dnd').onchange = (e) => { state.calls.dndEnabled = e.target.checked; persist(); };
    $('call-quick-sms').onchange = (e) => { state.calls.quickSmsReply = e.target.value; persist(); };
    $('add-contact-form').onsubmit = (e) => {
      e.preventDefault();
      state.calls.contacts.push({
        id: 'c_' + Date.now(),
        name: $('contact-name').value.trim(),
        phone: $('contact-phone').value.trim(),
        relation: $('contact-vip').checked ? 'VIP' : 'Contact',
        vip: $('contact-vip').checked,
        blocked: false
      });
      persist();
      renderCallsPanel();
      e.target.reset();
      toast('Contact added!', 'success');
    };

    // History
    $('history-search').oninput = renderHistory;
    $('history-filter').onchange = renderHistory;
    $('btn-export-history-json').onclick = () => downloadFile('assistant-history.json', JSON.stringify(state.history, null, 2), 'application/json');
    $('btn-export-history-csv').onclick = () => {
      const rows = [['Time', 'Category', 'Language', 'User', 'Assistant', 'Starred']];
      (state.history || []).forEach((h) => rows.push([h.at, h.category, h.locale, `"${(h.text || '').replace(/"/g, '""')}"`, `"${(h.reply || '').replace(/"/g, '""')}"`, h.starred]));
      downloadFile('assistant-history.csv', rows.map((r) => r.join(',')).join('\n'), 'text/csv');
    };
    $('btn-clear-history').onclick = () => {
      if (confirm('Clear all conversation & command history?')) {
        state.history = [];
        persist();
        renderHistory();
        toast('History cleared.');
      }
    };

    // Profile
    $('profile-form').onsubmit = (e) => {
      e.preventDefault();
      state.profile.fullName = $('prof-fullname').value.trim();
      state.profile.nickname = $('prof-nickname').value.trim();
      state.profile.email = $('prof-email').value.trim();
      state.profile.phone = $('prof-phone').value.trim();
      state.profile.dob = $('prof-dob').value;
      state.profile.city = $('prof-city').value.trim();
      state.profile.profession = $('prof-profession').value.trim();
      state.profile.greetingStyle = $('prof-greeting').value;
      state.profile.emergencyContactName = $('prof-emerg-name').value.trim();
      state.profile.emergencyContactPhone = $('prof-emerg-phone').value.trim();
      persist();
      applyUI();
      toast('Profile saved!', 'success');
    };
    $('btn-enroll-voiceprint').onclick = async () => {
      state.profile.voicePassphrase = $('prof-passphrase').value.trim() || 'my voice unlock';
      toast(`Speak "${state.profile.voicePassphrase}" clearly for 3 seconds...`, 'info');
      try {
        const vp = await Voice.sampleVoiceprint(2800);
        state.profile.voiceprintProfile = vp;
        persist();
        Security.addAudit(state, 'Owner voiceprint enrolled', 'success');
        renderProfile();
        renderSecurity();
        toast(`Voiceprint enrolled! (~${vp.meanPitch} Hz)`, 'success');
      } catch (err) {
        toast(err.message, 'danger');
      }
    };
    $('btn-clear-voiceprint').onclick = () => {
      state.profile.voiceprintProfile = null;
      persist();
      renderProfile();
      renderSecurity();
    };
    $('btn-rerun-onboarding').onclick = () => {
      obStep = 0;
      renderOnboardingStep();
      $('onboarding-overlay').classList.add('open');
    };

    // Security
    $('btn-lock-now').onclick = () => lockApp('Manually locked');
    $('btn-setup-biometric').onclick = async () => {
      try {
        await Security.registerBiometric(state);
        persist();
        renderSecurity();
        toast('Biometric passkey enabled!', 'success');
      } catch (err) {
        toast(err.message, 'warning');
      }
    };
    $('btn-test-biometric').onclick = async () => {
      try {
        await Security.verifyBiometric(state);
        toast('Biometric verification succeeded!', 'success');
      } catch (err) {
        toast(err.message, 'danger');
      }
    };
    $('pin-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await Security.setPin(state, $('new-pin-input').value);
        persist();
        renderSecurity();
        $('new-pin-input').value = '';
        toast('Security PIN updated!', 'success');
      } catch (err) {
        toast(err.message, 'danger');
      }
    };
    $('sec-autolock').onchange = (e) => { state.security.autoLockMinutes = Number(e.target.value); persist(); renderSecurity(); };
    $('sec-lock-on-start').onchange = (e) => { state.security.requireUnlockOnStart = e.target.checked; persist(); };
    $('sec-privacy-mode').onchange = (e) => { state.security.privacyMode = e.target.checked; persist(); renderHistory(); };
    $('btn-export-backup').onclick = async () => {
      const pw = $('backup-password').value;
      const blob = await Storage.exportEncryptedBackup(state, pw);
      downloadFile(pw ? 'assistant-backup-encrypted.json' : 'assistant-backup.json', blob, 'application/json');
      toast(pw ? 'AES-256-GCM encrypted backup downloaded!' : 'Backup downloaded.', 'success');
    };
    $('import-backup-input').onchange = async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const raw = await f.text();
        state = await Storage.importEncryptedBackup(raw, $('backup-password').value);
        persist();
        location.reload();
      } catch (err) {
        toast('Import failed: ' + err.message, 'danger');
      }
    };

    // Lock screen
    $('lock-bio-btn').onclick = async () => {
      try {
        await Security.verifyBiometric(state);
        $('lock-overlay').classList.remove('open');
        toast('Unlocked via biometrics!', 'success');
      } catch (err) {
        $('lock-error').textContent = err.message;
      }
    };
    $('lock-pin-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        const ok = await Security.verifyPin(state, $('lock-pin-input').value);
        if (ok) {
          $('lock-overlay').classList.remove('open');
          toast('Unlocked!', 'success');
        } else {
          $('lock-error').textContent = `Incorrect PIN (${state.security.failedAttempts}/5).`;
        }
      } catch (err) {
        $('lock-error').textContent = err.message;
      }
    };

    // Operators
    $('btn-ping-bridge').onclick = pingBridge;
    $('btn-save-operator').onclick = () => {
      state.operator.bridgeUrl = $('op-bridge-url').value.trim();
      state.operator.token = $('op-bridge-token').value.trim();
      persist();
      pingBridge();
      toast('Operator settings saved.', 'success');
    };
    $('btn-test-win-calc').onclick = async () => {
      const res = await Core.callOperatorBridge(state, 'open-app', { name: 'Calculator', command: 'calc.exe' });
      toast(res.ok ? 'Calculator launched on Windows!' : 'PC Bridge offline. Start operators/windows/start-operator.bat', res.ok ? 'success' : 'warning');
    };
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('btn-install-pwa').classList.remove('hidden');
    });
    $('btn-install-pwa').onclick = async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      deferredInstallPrompt = null;
      $('btn-install-pwa').classList.add('hidden');
    };

    // Settings
    $('settings-rename-form').onsubmit = (e) => {
      e.preventDefault();
      renameAssistant($('set-assistant-name').value);
      Voice.speak(Lang.getPhrase(state.language.selected, 'renamed', state.assistant.name));
    };
    $('set-wake-enabled').onchange = (e) => { state.assistant.wakeWordEnabled = e.target.checked; persist(); };
    $('btn-voice-female').onclick = () => {
      state.assistant.voiceGender = 'female';
      state.assistant.voiceURI = '';
      persist();
      applyUI();
      Voice.speak(`Hello! This is my female voice.`);
    };
    $('btn-voice-male').onclick = () => {
      state.assistant.voiceGender = 'male';
      state.assistant.voiceURI = '';
      persist();
      applyUI();
      Voice.speak(`Hello! This is my male voice.`);
    };
    $('set-voice-uri').onchange = (e) => { state.assistant.voiceURI = e.target.value; persist(); };
    $('set-rate').oninput = (e) => { state.assistant.rate = Number(e.target.value); $('val-rate').textContent = Number(e.target.value).toFixed(2); persist(); };
    $('set-pitch').oninput = (e) => { state.assistant.pitch = Number(e.target.value); $('val-pitch').textContent = Number(e.target.value).toFixed(2); persist(); };
    $('set-vol').oninput = (e) => { state.assistant.volume = Number(e.target.value); $('val-vol').textContent = Number(e.target.value).toFixed(2); persist(); };
    $('btn-preview-voice').onclick = () => {
      Voice.speak(Lang.getPhrase(state.language.selected, 'hello', state.profile.nickname || state.profile.fullName || 'friend', state.assistant.name));
    };
    $('set-autospeak').onchange = (e) => { state.assistant.autoSpeak = e.target.checked; persist(); };
    $('set-duck-audio').onchange = (e) => { state.assistant.duckAudioOnSpeak = e.target.checked; persist(); };
    $('set-lang').onchange = (e) => { state.language.selected = e.target.value; persist(); applyUI(); };
    $('set-lang-autodetect').onchange = (e) => { state.language.autoDetect = e.target.checked; persist(); };
    $('set-theme').onchange = (e) => {
      state.ui.theme = e.target.value;
      state.ui.themeId = e.target.value === 'light' ? 'cloud' : 'midnight';
      state.ui.customPrimary = '';
      state.ui.customAccent = '';
      persist();
      applyUI();
      renderThemeGallery();
    };
    $('set-contrast').onchange = (e) => { state.ui.highContrast = e.target.value === 'high'; persist(); applyUI(); };
    $('set-font-scale').onchange = (e) => { state.ui.fontScale = Number(e.target.value); persist(); applyUI(); };
    $('btn-save-ai').onclick = () => {
      state.ai.provider = $('set-ai-provider').value;
      state.ai.apiKey = $('set-ai-key').value.trim();
      state.ai.model = $('set-ai-model').value.trim();
      state.ai.endpoint = $('set-ai-endpoint').value.trim();
      persist();
      toast('AI brain settings saved locally.', 'success');
    };
    $('btn-factory-reset').onclick = () => {
      if (confirm('Erase ALL local data, profile, history, and settings?')) {
        state = Storage.resetAll();
        location.reload();
      }
    };

    // Onboarding
    $('ob-prev').onclick = () => { if (obStep > 0) { saveOnboardingStep(); obStep -= 1; renderOnboardingStep(); } };
    $('ob-next').onclick = async () => {
      saveOnboardingStep();
      if (obStep === 3) {
        const pin = ($('ob-pin')?.value || '').trim();
        if (pin.length >= 4) {
          await Security.setPin(state, pin);
        }
        state.onboardingComplete = true;
        persist();
        $('onboarding-overlay').classList.remove('open');
        applyUI(); renderProfile(); renderSecurity();
        const welcome = Lang.getPhrase(state.language.selected, 'hello', state.profile.nickname || state.profile.fullName || 'friend', state.assistant.name);
        appendMessage('assistant', welcome);
        Voice.speak(welcome);
        toast('Registration complete! Welcome aboard.', 'success');
      } else {
        obStep += 1;
        renderOnboardingStep();
      }
    };
    $('ob-skip').onclick = () => {
      state.onboardingComplete = true;
      persist();
      $('onboarding-overlay').classList.remove('open');
      applyUI();
    };

    window.addEventListener('online', renderEnvironment);
    window.addEventListener('offline', renderEnvironment);
  }

  function downloadFile(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  // ---------- Bootstrap ----------
  function init() {
    populateLanguages();
    populateVoiceSelect();

    Voice.configure({
      getState: () => state,
      onTranscript: (text, isFinal) => {
        $('live-transcript').textContent = (isFinal ? 'Heard: ' : 'Listening: ') + text;
        if (Calls.hasActiveOrRingingCall()) {
          $('call-transcript').textContent = `You: "${text}"\n${Calls.getActiveCall()?.transcript || ''}`;
        }
      },
      onCommand: (cmd, _raw, source) => handleUserInput(cmd, source),
      onLevel: (level) => {
        $('audio-meter-fill').style.width = `${level}%`;
      },
      onStatus: setStatus,
      onDuck: duckMedia
    });

    Calls.configure({
      getState: () => state,
      onUpdate: renderCallOverlay,
      onLog: (log) => {
        addHistory({ text: `Call: ${log.caller}`, reply: `${log.status} (${formatTime(log.durationSec || 0)})`, category: 'calls' });
        renderCallsPanel();
      }
    });

    applyUI();
    renderApps();
    renderThemeGallery();
    renderNewsControls();
    if (state.weather.lastReport) renderWeatherReport(state.weather.lastReport);
    if (state.news.lastArticles && state.news.lastArticles.length) renderNewsArticles(state.news.lastArticles, false);
    renderCallsPanel();
    renderHistory();
    renderProfile();
    renderSecurity();
    bindEvents();
    // Unlock TTS/Audio on first touch or click (required on iOS Safari & Android Chrome)
    const unlockOnce = () => { Voice.unlockAudio(); document.removeEventListener('pointerdown', unlockOnce); };
    document.addEventListener('pointerdown', unlockOnce, { passive: true });
    pingBridge();
    // Auto-load fresh weather & news in background when online
    if (navigator.onLine) {
      refreshWeather({ city: state.weather.savedCity || state.profile.city || '', useGps: false });
      refreshNews({ category: state.news.category || 'top' });
    }

    Security.startAutoLockWatcher(() => state, lockApp);

    // Register Service Worker on http/https for offline PWA install
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    // Welcome message or onboarding
    if (!state.onboardingComplete) {
      obStep = 0;
      renderOnboardingStep();
      $('onboarding-overlay').classList.add('open');
    } else {
      const greeting = Lang.getPhrase(
        state.language.selected,
        'hello',
        state.profile.nickname || state.profile.fullName || 'friend',
        state.assistant.name
      );
      appendMessage('assistant', greeting);
      if (state.security.requireUnlockOnStart && (state.security.pinHash || state.security.biometricEnabled)) {
        lockApp('Unlock required on start');
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
