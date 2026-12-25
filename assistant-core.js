(function () {
  window.AssistantApp = window.AssistantApp || {};
  const Lang = window.AssistantApp.Languages;
  const Storage = window.AssistantApp.Storage;

  function detectEnvironment() {
    const ua = navigator.userAgent || '';
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
    const isTablet = /iPad|Tablet/i.test(ua);
    let os = 'Desktop';
    if (/Windows/i.test(ua)) os = 'Windows PC/Laptop';
    else if (/Android/i.test(ua)) os = 'Android';
    else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
    else if (/Mac OS X/i.test(ua)) os = 'macOS';
    else if (/Linux/i.test(ua)) os = 'Linux';
    return {
      device: isTablet ? 'Tablet' : isMobile ? 'Mobile' : 'PC / Laptop',
      os,
      online: navigator.onLine
    };
  }

  async function callOperatorBridge(state, action, payload = {}) {
    if (!state.operator?.enabled || !state.operator?.bridgeUrl) return { ok: false, skipped: true };
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 1800);
      const res = await fetch(`${state.operator.bridgeUrl.replace(/\/$/, '')}/api/${action}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(state.operator.token ? { 'X-Assistant-Token': state.operator.token } : {})
        },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      clearTimeout(timer);
      if (!res.ok) return { ok: false, status: res.status };
      return await res.json();
    } catch {
      return { ok: false, offline: true };
    }
  }

  async function callExternalLLM(state, userMessage, locale) {
    const { provider, apiKey, model, endpoint } = state.ai || {};
    if (!provider || provider === 'local') return null;
    const userName = state.profile?.nickname || state.profile?.fullName || 'User';
    const langInfo = Lang.getLanguageInfo(locale);
    const sysPrompt = `You are ${state.assistant.name}, a helpful, concise, secure personal AI assistant for ${userName}. Always respond in ${langInfo.name} (${locale}). Keep spoken replies concise (1-3 sentences) unless asked for detail.`;

    try {
      if (provider === 'gemini' && apiKey) {
        const m = model || 'gemini-2.0-flash';
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: sysPrompt }] },
            contents: [{ role: 'user', parts: [{ text: userMessage }] }]
          })
        });
        const data = await res.json();
        return data?.candidates?.[0]?.content?.parts?.[0]?.text || null;
      }

      if (provider === 'openai' && apiKey) {
        const res = await fetch(endpoint || 'https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: model || 'gpt-4o-mini',
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: userMessage }
            ]
          })
        });
        const data = await res.json();
        return data?.choices?.[0]?.message?.content || null;
      }

      if (provider === 'ollama') {
        const url = (endpoint || 'http://127.0.0.1:11434').replace(/\/$/, '') + '/api/chat';
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: model || 'llama3.2',
            stream: false,
            messages: [
              { role: 'system', content: sysPrompt },
              { role: 'user', content: userMessage }
            ]
          })
        });
        const data = await res.json();
        return data?.message?.content || null;
      }
    } catch (err) {
      console.warn('LLM call failed:', err);
    }
    return null;
  }

  function findApp(state, rawQuery) {
    const q = rawQuery.toLowerCase().replace(/\b(the|app|application|please|for me|now|open|launch|start)\b/g, '').trim();
    const allApps = [...Storage.DEFAULT_APPS, ...(state.customApps || [])];
    if (!q) return null;
    return allApps.find((a) => a.id === q || a.name.toLowerCase() === q)
      || allApps.find((a) => a.name.toLowerCase().includes(q) || q.includes(a.name.toLowerCase()))
      || allApps.find((a) => q.includes(a.id));
  }

  function extractLanguageRequest(text) {
    const m = text.match(/(?:switch|change|set|speak)\s+(?:language\s+)?(?:to|in)\s+([a-zA-Z\s()]+)/i);
    if (!m) return null;
    const target = m[1].trim().toLowerCase();
    return Lang.WORLD_LANGUAGES.find(
      (l) => l.code !== 'auto' && (l.name.toLowerCase().startsWith(target) || l.code.toLowerCase() === target || l.native.toLowerCase().includes(target))
    ) || null;
  }

  function extractRename(text) {
    const patterns = [
      /(?:change|rename|update|set)\s+(?:your|the|assistant(?:'s)?)\s+name\s+(?:to|as)\s+["']?([A-Za-z0-9\u00C0-\u024F\u0B80-\u0BFF\u0900-\u097F\s_-]{2,24})["']?/i,
      /(?:rename|call)\s+(?:yourself|you)\s+["']?([A-Za-z0-9\u00C0-\u024F\u0B80-\u0BFF\u0900-\u097F\s_-]{2,24})["']?/i,
      /your\s+name\s+is\s+(?:now\s+)?["']?([A-Za-z0-9\u00C0-\u024F\u0B80-\u0BFF\u0900-\u097F\s_-]{2,24})["']?/i
    ];
    for (const p of patterns) {
      const m = text.match(p);
      if (m && m[1]) {
        return m[1].replace(/[.!?]+$/, '').trim();
      }
    }
    return null;
  }

  // Returns structured action result for UI execution
  async function processInput(state, rawText, source = 'text', hooks = {}) {
    const text = (rawText || '').trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const detected = state.language?.autoDetect ? Lang.detectScriptLanguage(text) : null;
    const locale = detected || Lang.resolveLocale(state.language?.selected, text);
    const langInfo = Lang.getLanguageInfo(locale);
    const userName = state.profile?.nickname || state.profile?.fullName || 'friend';
    const assistantName = state.assistant?.name || 'Nova';

    // 1. Incoming/Active Call commands take highest priority!
    if (window.AssistantApp.Calls && window.AssistantApp.Calls.hasActiveOrRingingCall()) {
      const callHandled = window.AssistantApp.Calls.handleVoiceCommand(text);
      if (callHandled) {
        return {
          reply: callHandled.reply,
          category: 'calls',
          locale,
          action: callHandled.action
        };
      }
    }

    // 2. Stop / Pause / Start / Resume / Mute / Close (exact media phrases so "start YouTube" isn't hijacked!)
    if (/^(?:stop|pause|freeze|wait|quiet|hold on|shut up|stop\s+(?:video|music|media|speaking|talking)|pause\s+(?:video|music|media|assistant)|நிறுத்து|रुको|पॉज़|detener|arrêter|stopp)[.!?]*$/i.test(lower)) {
      if (hooks.onMediaControl) hooks.onMediaControl('pause');
      return {
        reply: Lang.getPhrase(locale, 'paused', assistantName),
        category: 'media',
        locale,
        action: 'pause'
      };
    }
    if (/^(?:start|resume|continue|play again|unpause|go on|resume\s+(?:video|music|media|assistant)|தொடங்கு|जारी रखो|शुरू करो|continuar|reprendre|weiter)[.!?]*$/i.test(lower)) {
      if (hooks.onMediaControl) hooks.onMediaControl('resume');
      return {
        reply: Lang.getPhrase(locale, 'resumed', assistantName),
        category: 'media',
        locale,
        action: 'resume'
      };
    }
    if (/^(close app|close video|exit app|stop media|end video)\b/i.test(lower)) {
      if (hooks.onMediaControl) hooks.onMediaControl('stop');
      return {
        reply: Lang.getPhrase(locale, 'stopped', assistantName),
        category: 'media',
        locale,
        action: 'stop'
      };
    }
    if (/\bmute\b/i.test(lower) && !/\bunmute\b/i.test(lower)) {
      if (hooks.onMediaControl) hooks.onMediaControl('mute');
      return { reply: Lang.getPhrase(locale, 'callMuted'), category: 'media', locale, action: 'mute' };
    }
    if (/\bunmute\b/i.test(lower)) {
      if (hooks.onMediaControl) hooks.onMediaControl('unmute');
      return { reply: Lang.getPhrase(locale, 'callUnmuted'), category: 'media', locale, action: 'unmute' };
    }

    // 3. Instant Rename Assistant
    const newName = extractRename(text);
    if (newName) {
      if (hooks.onRename) hooks.onRename(newName);
      return {
        reply: Lang.getPhrase(locale, 'renamed', newName),
        category: 'system',
        locale,
        action: 'rename'
      };
    }

    // 4. Switch Voice Gender
    if (/\b(male|man|boy)\s+voice\b/i.test(lower)) {
      if (hooks.onVoiceGender) hooks.onVoiceGender('male');
      return {
        reply: `Switched to male voice, ${userName}. How do I sound now?`,
        category: 'system',
        locale,
        action: 'voice-male'
      };
    }
    if (/\b(female|woman|girl)\s+voice\b/i.test(lower)) {
      if (hooks.onVoiceGender) hooks.onVoiceGender('female');
      return {
        reply: `Switched to female voice, ${userName}. How do I sound now?`,
        category: 'system',
        locale,
        action: 'voice-female'
      };
    }

    // 5. Switch Language
    const langMatch = extractLanguageRequest(text);
    if (langMatch) {
      if (hooks.onLanguage) hooks.onLanguage(langMatch.code);
      return {
        reply: Lang.getPhrase(langMatch.code, 'hello', userName, assistantName),
        category: 'system',
        locale: langMatch.code,
        action: 'language'
      };
    }

    // 6. Simulate Incoming Call / Place Call
    if (/\b(simulate|test|fake)\s+(?:an?\s+)?(?:incoming\s+)?call\b/i.test(lower)) {
      if (hooks.onSimulateCall) hooks.onSimulateCall();
      return {
        reply: 'Starting a simulated incoming call test. Try saying "pickup", "answer it", "mute", or "decline".',
        category: 'calls',
        locale,
        action: 'simulate-call'
      };
    }
    const dialMatch = text.match(/^(?:call|dial|phone)\s+(.+)/i);
    if (dialMatch) {
      const who = dialMatch[1].trim();
      const contact = (state.calls?.contacts || []).find((c) => c.name.toLowerCase().includes(who.toLowerCase()));
      if (contact) {
        if (hooks.onOpenUri) hooks.onOpenUri(`tel:${contact.phone}`);
        return {
          reply: `Dialing ${contact.name} (${contact.phone}) now, ${userName}.`,
          category: 'calls',
          locale,
          action: 'dial'
        };
      }
      return {
        reply: `Opening phone dialer for ${who}.`,
        category: 'calls',
        locale,
        action: 'dial'
      };
    }

    // 7. Daily Briefing / Weather & Climate / Daily News / Theme Gallery / Built-in Views
    // (MUST run before generic "open <app>" matching!)
    if (/\b(daily\s+briefing|morning\s+briefing|news\s+and\s+weather|weather\s+and\s+news)\b/i.test(lower)) {
      if (hooks.onDailyBriefing) {
        const reply = await hooks.onDailyBriefing();
        return { reply, category: 'system', locale, action: 'daily-briefing' };
      }
    }

    const weatherInMatch = text.match(/(?:weather|climate|temperature|forecast|rain)\s+(?:in|at|for)\s+([A-Za-z\s,.-]{2,40})/i);
    if (weatherInMatch || /\b(weather|climate|temperature|forecast|rain|humidity|air\s+quality|aqi|வானிலை|मौसम|clima|météo|wetter)\b/i.test(lower)) {
      const city = weatherInMatch ? weatherInMatch[1].replace(/[?.!]+$/, '').trim() : '';
      if (hooks.onWeather) {
        const reply = await hooks.onWeather(city);
        return { reply, category: 'system', locale, action: 'weather' };
      }
    }

    if (/\b(news|headlines|bulletin|pin\s*to\s*pin|செய்தி|செய்திகள்|समाचार|noticias|nouvelles|nachrichten)\b/i.test(lower)) {
      const NW = window.AssistantApp.NewsWeather;
      const catId = NW ? NW.matchNewsCategory(text) : 'top';
      const wantsHeadlinesOnly = /\b(headline|headlines\s+only|short|quick)\b/i.test(lower);
      if (hooks.onNews) {
        const reply = await hooks.onNews(catId, !wantsHeadlinesOnly);
        return { reply, category: 'system', locale, action: 'news' };
      }
    }

    if (/\b(theme\s+gallery|color\s+themes?|wallpaper\s+gallery|open\s+themes?)\b/i.test(lower)) {
      if (hooks.onOpenThemes) hooks.onOpenThemes();
      return { reply: 'Opening the Color Theme & Wallpaper Gallery. Click any card to apply it instantly!', category: 'system', locale, action: 'open-themes' };
    }
    if (/\b(theme|color|mode|wallpaper)\b/i.test(lower)) {
      const Th = window.AssistantApp.Themes;
      const matched = Th ? Th.matchThemeFromText(text) : null;
      if (matched && hooks.onSelectTheme) {
        hooks.onSelectTheme(matched.id);
        return { reply: `Switched theme to ${matched.name}!`, category: 'system', locale, action: 'theme-change' };
      }
    }

    // Built-in page navigation commands ("open settings", "open history", "open profile", etc.)
    const viewNavMatch = lower.match(/^(?:open|show|go\s+to)\s+(?:the\s+)?(settings|profile|history|security|calls|smart\s+calls|operators|apps|assistant|home)[.!?]*$/i);
    if (viewNavMatch && hooks.onSwitchView) {
      const rawV = viewNavMatch[1].toLowerCase().replace(/\s+/g, '');
      const viewMap = {
        settings: 'settings',
        profile: 'profile',
        history: 'history',
        security: 'security',
        calls: 'calls',
        smartcalls: 'calls',
        operators: 'operators',
        apps: 'apps',
        assistant: 'assistant',
        home: 'assistant'
      };
      const targetView = viewMap[rawV];
      if (targetView) {
        hooks.onSwitchView(targetView);
        return { reply: `Opening ${viewNavMatch[1]}.`, category: 'system', locale, action: 'navigate' };
      }
    }

    // 8. Play / Open Video
    const videoMatch = text.match(/^(?:open\s+video|play\s+video|watch\s+video|play)\s+(.+)/i);
    if (videoMatch && !/^app\b/i.test(videoMatch[1])) {
      const query = videoMatch[1].trim();
      if (hooks.onOpenVideo) hooks.onOpenVideo(query);
      return {
        reply: Lang.getPhrase(locale, 'openingVideo', query),
        category: 'media',
        locale,
        action: 'video'
      };
    }

    // 9. Open App
    const openMatch = text.match(/^(?:open|launch|start|run)\s+(?:the\s+)?(?:app\s+)?(.+)/i);
    if (openMatch) {
      const appQuery = openMatch[1].trim();
      const app = findApp(state, appQuery);
      if (app) {
        if (hooks.onOpenApp) hooks.onOpenApp(app);
        return {
          reply: Lang.getPhrase(locale, 'opening', app.name, userName),
          category: 'apps',
          locale,
          action: 'open-app'
        };
      }
      // Try PC bridge anyway for arbitrary native app names
      const bridgeRes = await callOperatorBridge(state, 'open-app', { name: appQuery });
      if (bridgeRes.ok) {
        return {
          reply: Lang.getPhrase(locale, 'opening', appQuery, userName),
          category: 'apps',
          locale,
          action: 'open-app'
        };
      }
      return {
        reply: `I couldn't find "${appQuery}" in your launcher yet. You can add it as a custom app in the Apps tab, or start the Windows/PC Operator Bridge to launch desktop apps directly.`,
        category: 'apps',
        locale,
        action: 'app-not-found'
      };
    }

    // 10. Lock / Security / Settings / Profile shortcuts
    if (/\block\s+(?:app|assistant|screen|now)\b/i.test(lower)) {
      if (hooks.onLock) hooks.onLock('Locked by voice command');
      return { reply: 'Locking the assistant now for your security.', category: 'system', locale, action: 'lock' };
    }
    if (/\b(volume up|louder)\b/i.test(lower)) {
      callOperatorBridge(state, 'volume', { direction: 'up' });
      if (hooks.onMediaControl) hooks.onMediaControl('vol-up');
      return { reply: 'Turning volume up.', category: 'media', locale, action: 'vol-up' };
    }
    if (/\b(volume down|quieter|lower volume)\b/i.test(lower)) {
      callOperatorBridge(state, 'volume', { direction: 'down' });
      if (hooks.onMediaControl) hooks.onMediaControl('vol-down');
      return { reply: 'Turning volume down.', category: 'media', locale, action: 'vol-down' };
    }

    // 10. Built-in Utilities (Time, Date, Greeting, Help, Identity)
    if (/\b(time|clock|what time|நேரம்|समय)\b/i.test(lower)) {
      const t = new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
      return { reply: Lang.getPhrase(locale, 'time', t), category: 'system', locale };
    }
    if (/\b(date|today|day is it|தேதி|तारीख)\b/i.test(lower)) {
      const d = new Date().toLocaleDateString(locale, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
      return { reply: Lang.getPhrase(locale, 'date', d), category: 'system', locale };
    }
    if (/^(hi|hello|hey|vanakkam|namaste|hola|bonjour|hallo|مرحبا|你好|こんにちは|안녕하세요|привет|olá)\b/i.test(lower)) {
      return { reply: Lang.getPhrase(locale, 'hello', userName, assistantName), category: source, locale };
    }
    if (/\b(who are you|what is your name|your name)\b/i.test(lower)) {
      return {
        reply: `I'm ${assistantName}, your personal AI assistant for mobile, PC, and laptop. You can change my name anytime by saying "change your name to..." or clicking my name badge!`,
        category: source,
        locale
      };
    }
    if (/\b(help|commands|what can you do)\b/i.test(lower)) {
      return {
        reply: `Try saying: "Open YouTube", "Play video ambient relax", "Pause" or "Resume", "Change your name to Jarvis", "Switch to male voice", "Switch language to Tamil", "Simulate incoming call", or "Lock assistant".`,
        category: 'system',
        locale
      };
    }

    // 11. External LLM (if configured in Settings) for unlimited world-language chat
    const llmReply = await callExternalLLM(state, text, locale);
    if (llmReply) {
      return { reply: llmReply, category: source, locale, llm: true };
    }

    // 12. Smart Multilingual Fallback
    return {
      reply: Lang.getPhrase(locale, 'fallback', text, langInfo.name),
      category: source,
      locale
    };
  }

  window.AssistantApp.Core = {
    detectEnvironment,
    callOperatorBridge,
    processInput,
    findApp
  };
})();
