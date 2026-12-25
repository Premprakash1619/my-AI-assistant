(function () {
  window.AssistantApp = window.AssistantApp || {};

  // Comprehensive world languages & dialects (BCP-47)
  const WORLD_LANGUAGES = [
    { code: 'auto', name: 'Auto-Detect (All World Languages)', native: 'Global Auto' },
    { code: 'en-US', name: 'English (US)', native: 'English (US)' },
    { code: 'en-GB', name: 'English (UK)', native: 'English (UK)' },
    { code: 'en-IN', name: 'English (India)', native: 'English (India)' },
    { code: 'en-AU', name: 'English (Australia)', native: 'English (AU)' },
    { code: 'ta-IN', name: 'Tamil (India)', native: 'தமிழ் (இந்தியா)' },
    { code: 'ta-LK', name: 'Tamil (Sri Lanka)', native: 'தமிழ் (இலங்கை)' },
    { code: 'ta-SG', name: 'Tamil (Singapore)', native: 'தமிழ் (சிங்கப்பூர்)' },
    { code: 'hi-IN', name: 'Hindi', native: 'हिन्दी' },
    { code: 'te-IN', name: 'Telugu', native: 'తెలుగు' },
    { code: 'ml-IN', name: 'Malayalam', native: 'മലയാളം' },
    { code: 'kn-IN', name: 'Kannada', native: 'ಕನ್ನಡ' },
    { code: 'bn-IN', name: 'Bengali (India)', native: 'বাংলা (ভারত)' },
    { code: 'bn-BD', name: 'Bengali (Bangladesh)', native: 'বাংলা (বাংলাদেশ)' },
    { code: 'mr-IN', name: 'Marathi', native: 'मराठी' },
    { code: 'gu-IN', name: 'Gujarati', native: 'ગુજરાતી' },
    { code: 'pa-IN', name: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
    { code: 'or-IN', name: 'Odia', native: 'ଓଡ଼ିଆ' },
    { code: 'as-IN', name: 'Assamese', native: 'অসমীয়া' },
    { code: 'ur-PK', name: 'Urdu (Pakistan)', native: 'اردو', rtl: true },
    { code: 'ur-IN', name: 'Urdu (India)', native: 'اردو (بھارت)', rtl: true },
    { code: 'ne-NP', name: 'Nepali', native: 'नेपाली' },
    { code: 'si-LK', name: 'Sinhala', native: 'සිංහල' },
    { code: 'es-ES', name: 'Spanish (Spain)', native: 'Español (España)' },
    { code: 'es-MX', name: 'Spanish (Mexico)', native: 'Español (México)' },
    { code: 'es-US', name: 'Spanish (US)', native: 'Español (EE. UU.)' },
    { code: 'es-AR', name: 'Spanish (Argentina)', native: 'Español (Argentina)' },
    { code: 'fr-FR', name: 'French (France)', native: 'Français (France)' },
    { code: 'fr-CA', name: 'French (Canada)', native: 'Français (Canada)' },
    { code: 'de-DE', name: 'German', native: 'Deutsch' },
    { code: 'de-AT', name: 'German (Austria)', native: 'Deutsch (Österreich)' },
    { code: 'de-CH', name: 'German (Switzerland)', native: 'Deutsch (Schweiz)' },
    { code: 'it-IT', name: 'Italian', native: 'Italiano' },
    { code: 'pt-BR', name: 'Portuguese (Brazil)', native: 'Português (Brasil)' },
    { code: 'pt-PT', name: 'Portuguese (Portugal)', native: 'Português (Portugal)' },
    { code: 'ru-RU', name: 'Russian', native: 'Русский' },
    { code: 'uk-UA', name: 'Ukrainian', native: 'Українська' },
    { code: 'pl-PL', name: 'Polish', native: 'Polski' },
    { code: 'nl-NL', name: 'Dutch', native: 'Nederlands' },
    { code: 'nl-BE', name: 'Dutch (Belgium)', native: 'Nederlands (België)' },
    { code: 'zh-CN', name: 'Chinese (Mandarin, Simplified)', native: '简体中文' },
    { code: 'zh-TW', name: 'Chinese (Traditional)', native: '繁體中文' },
    { code: 'yue-Hant-HK', name: 'Chinese (Cantonese)', native: '粵語' },
    { code: 'ja-JP', name: 'Japanese', native: '日本語' },
    { code: 'ko-KR', name: 'Korean', native: '한국어' },
    { code: 'ar-SA', name: 'Arabic (Saudi Arabia)', native: 'العربية', rtl: true },
    { code: 'ar-EG', name: 'Arabic (Egypt)', native: 'العربية (مصر)', rtl: true },
    { code: 'ar-AE', name: 'Arabic (UAE)', native: 'العربية (الإمارات)', rtl: true },
    { code: 'ar-MA', name: 'Arabic (Morocco)', native: 'العربية (المغرب)', rtl: true },
    { code: 'he-IL', name: 'Hebrew', native: 'עברית', rtl: true },
    { code: 'fa-IR', name: 'Persian (Farsi)', native: 'فارسی', rtl: true },
    { code: 'tr-TR', name: 'Turkish', native: 'Türkçe' },
    { code: 'vi-VN', name: 'Vietnamese', native: 'Tiếng Việt' },
    { code: 'th-TH', name: 'Thai', native: 'ไทย' },
    { code: 'id-ID', name: 'Indonesian', native: 'Bahasa Indonesia' },
    { code: 'ms-MY', name: 'Malay', native: 'Bahasa Melayu' },
    { code: 'fil-PH', name: 'Filipino / Tagalog', native: 'Filipino' },
    { code: 'my-MM', name: 'Burmese', native: 'မြန်မာစာ' },
    { code: 'km-KH', name: 'Khmer', native: 'ភាសាខ្មែរ' },
    { code: 'lo-LA', name: 'Lao', native: 'ພາສາລາວ' },
    { code: 'el-GR', name: 'Greek', native: 'Ελληνικά' },
    { code: 'sv-SE', name: 'Swedish', native: 'Svenska' },
    { code: 'no-NO', name: 'Norwegian', native: 'Norsk' },
    { code: 'da-DK', name: 'Danish', native: 'Dansk' },
    { code: 'fi-FI', name: 'Finnish', native: 'Suomi' },
    { code: 'is-IS', name: 'Icelandic', native: 'Íslenska' },
    { code: 'cs-CZ', name: 'Czech', native: 'Čeština' },
    { code: 'sk-SK', name: 'Slovak', native: 'Slovenčina' },
    { code: 'hu-HU', name: 'Hungarian', native: 'Magyar' },
    { code: 'ro-RO', name: 'Romanian', native: 'Română' },
    { code: 'bg-BG', name: 'Bulgarian', native: 'Български' },
    { code: 'hr-HR', name: 'Croatian', native: 'Hrvatski' },
    { code: 'sr-RS', name: 'Serbian', native: 'Српски' },
    { code: 'sl-SI', name: 'Slovenian', native: 'Slovenščina' },
    { code: 'bs-BA', name: 'Bosnian', native: 'Bosanski' },
    { code: 'mk-MK', name: 'Macedonian', native: 'Македонски' },
    { code: 'sq-AL', name: 'Albanian', native: 'Shqip' },
    { code: 'lt-LT', name: 'Lithuanian', native: 'Lietuvių' },
    { code: 'lv-LV', name: 'Latvian', native: 'Latviešu' },
    { code: 'et-EE', name: 'Estonian', native: 'Eesti' },
    { code: 'ca-ES', name: 'Catalan', native: 'Català' },
    { code: 'eu-ES', name: 'Basque', native: 'Euskara' },
    { code: 'gl-ES', name: 'Galician', native: 'Galego' },
    { code: 'cy-GB', name: 'Welsh', native: 'Cymraeg' },
    { code: 'ga-IE', name: 'Irish', native: 'Gaeilge' },
    { code: 'sw-KE', name: 'Swahili', native: 'Kiswahili' },
    { code: 'af-ZA', name: 'Afrikaans', native: 'Afrikaans' },
    { code: 'zu-ZA', name: 'Zulu', native: 'isiZulu' },
    { code: 'xh-ZA', name: 'Xhosa', native: 'isiXhosa' },
    { code: 'am-ET', name: 'Amharic', native: 'አማርኛ' },
    { code: 'yo-NG', name: 'Yoruba', native: 'Yorùbá' },
    { code: 'ig-NG', name: 'Igbo', native: 'Igbo' },
    { code: 'ha-NG', name: 'Hausa', native: 'Hausa' },
    { code: 'so-SO', name: 'Somali', native: 'Soomaali' },
    { code: 'az-AZ', name: 'Azerbaijani', native: 'Azərbaycan' },
    { code: 'kk-KZ', name: 'Kazakh', native: 'Қазақша' },
    { code: 'uz-UZ', name: 'Uzbek', native: 'Oʻzbek' },
    { code: 'ka-GE', name: 'Georgian', native: 'ქართული' },
    { code: 'hy-AM', name: 'Armenian', native: 'Հայերեն' },
    { code: 'mn-MN', name: 'Mongolian', native: 'Монгол' },
    { code: 'ps-AF', name: 'Pashto', native: 'پښتو', rtl: true },
    { code: 'sd-PK', name: 'Sindhi', native: 'سنڌي', rtl: true },
    { code: 'ku-TR', name: 'Kurdish', native: 'Kurdî' },
    { code: 'eo', name: 'Esperanto', native: 'Esperanto' },
    { code: 'la', name: 'Latin', native: 'Latina' }
  ];

  // Built-in native responses for major world languages
  const PHRASES = {
    en: {
      hello: (u, a) => `Hello ${u}! I am ${a}, your personal AI assistant. How can I help you?`,
      opening: (app, u) => `Opening ${app} now, ${u}. Say "stop", "pause", or my name anytime while using it.`,
      openingVideo: (title) => `Playing video: ${title}. You can say "pause", "stop", "resume", "mute", or talk to me right in the middle of it.`,
      paused: (a) => `${a} paused. I'm standing by — say "start" or "resume" when you're ready.`,
      resumed: (a) => `Resuming now. ${a} is active and listening for your commands.`,
      stopped: (a) => `Stopped current media and paused active playback. Let me know what you'd like next.`,
      renamed: (n) => `Done! My name is now ${n}. You can call me "${n}" from now on.`,
      callIncoming: (c) => `Incoming call from ${c}. Say "pickup", "answer it", "mute", "hold", or "decline".`,
      callAnswered: (c) => `Call from ${c} answered. Say "mute" or "end call" anytime.`,
      callMuted: 'Microphone muted.',
      callUnmuted: 'Microphone unmuted.',
      callDeclined: (c) => `Call from ${c} declined.`,
      fallback: (text, langName) => `I heard you in ${langName}: "${text}". For open-ended AI answers in every language, connect an AI API key in Settings — or try commands like "open YouTube", "change your name to Aria", "pause", or "simulate call".`,
      time: (t) => `The current time is ${t}.`,
      date: (d) => `Today is ${d}.`
    },
    ta: {
      hello: (u, a) => `வணக்கம் ${u}! நான் உங்கள் தனிப்பட்ட AI உதவியாளர் ${a}. நான் உங்களுக்கு எப்படி உதவலாம்?`,
      opening: (app, u) => `${u}, இப்போது ${app} திறக்கிறேன். எப்போது வேண்டுமானாலும் "நிறுத்து" அல்லது என் பெயரைச் சொல்லுங்கள்.`,
      openingVideo: (title) => `வீடியோ இயங்குகிறது: ${title}. இடையிலேயே "நிறுத்து", "தொடங்கு" என்று சொல்லலாம்.`,
      paused: (a) => `${a} நிறுத்தப்பட்டுள்ளது. மீண்டும் தொடங்க "தொடங்கு" என்று சொல்லுங்கள்.`,
      resumed: (a) => `மீண்டும் தொடங்குகிறது. ${a} உங்கள் கட்டளைகளுக்கு தயாராக உள்ளது.`,
      stopped: () => `இயக்கத்தில் உள்ள வீடியோ நிறுத்தப்பட்டது. அடுத்து என்ன செய்யலாம்?`,
      renamed: (n) => `சரி! இனி என் பெயர் ${n}. இனிமேல் என்னை "${n}" என்று அழைக்கலாம்.`,
      callIncoming: (c) => `${c} இடமிருந்து அழைப்பு வருகிறது. "எடு", "ம்யூட்", அல்லது "நிராகரி" என்று சொல்லுங்கள்.`,
      callAnswered: (c) => `${c} அழைப்பு எடுக்கப்பட்டது.`,
      callMuted: 'மைக்ரோஃபோன் ம்யூட் செய்யப்பட்டது.',
      callUnmuted: 'மைக்ரோஃபோன் அன்ம்யூட் செய்யப்பட்டது.',
      callDeclined: (c) => `${c} அழைப்பு நிராகரிக்கப்பட்டது.`,
      fallback: (text) => `உங்கள் செய்தி கிடைத்தது: "${text}". நான் தமிழ் உட்பட உலகின் அனைத்து மொழிகளிலும் பதிலளிக்க முடியும்.`,
      time: (t) => `தற்போதைய நேரம் ${t}.`,
      date: (d) => `இன்றைய தேதி ${d}.`
    },
    hi: {
      hello: (u, a) => `नमस्ते ${u}! मैं ${a} हूँ, आपका व्यक्तिगत AI सहायक। मैं आपकी क्या मदद कर सकता हूँ?`,
      opening: (app, u) => `${u}, मैं अभी ${app} खोल रहा हूँ। उपयोग के दौरान कभी भी "रुको" या "शुरू करो" बोलें।`,
      openingVideo: (title) => `वीडियो चलाया जा रहा है: ${title}। आप बीच में कभी भी "पॉज़", "रोको" या "जारी रखो" बोल सकते हैं।`,
      paused: (a) => `${a} रोक दिया गया है। फिर से शुरू करने के लिए "शुरू करो" बोलें।`,
      resumed: (a) => `फिर से शुरू हो रहा है। ${a} सुन रहा है।`,
      stopped: () => `मीडिया बंद कर दिया गया है। आगे क्या करना है?`,
      renamed: (n) => `ठीक है! अब मेरा नाम ${n} है। आप मुझे "${n}" कहकर बुला सकते हैं।`,
      callIncoming: (c) => `${c} का कॉल आ रहा है। "उठाओ", "म्यूट", या "काटो" बोलें।`,
      callAnswered: (c) => `${c} का कॉल उठा लिया गया है।`,
      callMuted: 'माइक्रोफ़ोन म्यूट कर दिया गया है।',
      callUnmuted: 'माइक्रोफ़ोन अनम्यूट कर दिया गया है।',
      callDeclined: (c) => `${c} का कॉल काट दिया गया है।`,
      fallback: (text) => `मैंने आपका संदेश सुना: "${text}"। मैं दुनिया की सभी भाषाओं में संवाद करने के लिए तैयार हूँ।`,
      time: (t) => `अभी समय ${t} है।`,
      date: (d) => `आज की तारीख ${d} है।`
    },
    es: {
      hello: (u, a) => `¡Hola ${u}! Soy ${a}, tu asistente personal de IA. ¿Cómo puedo ayudarte?`,
      opening: (app, u) => `Abriendo ${app} ahora, ${u}. Di "detener" o "continuar" en cualquier momento.`,
      openingVideo: (title) => `Reproduciendo video: ${title}. Puedes pausar o hablarme en cualquier momento.`,
      paused: (a) => `${a} en pausa. Di "iniciar" cuando quieras continuar.`,
      resumed: (a) => `Reanudando ahora. ${a} está escuchando.`,
      stopped: () => `Reproducción detenida. ¿Qué te gustaría hacer ahora?`,
      renamed: (n) => `¡Listo! Ahora me llamo ${n}.`,
      callIncoming: (c) => `Llamada entrante de ${c}. Di "contestar", "silenciar" o "rechazar".`,
      callAnswered: (c) => `Llamada de ${c} contestada.`,
      callMuted: 'Micrófono silenciado.',
      callUnmuted: 'Micrófono activado.',
      callDeclined: (c) => `Llamada de ${c} rechazada.`,
      fallback: (text) => `Recibí tu mensaje en español: "${text}". Configura una clave API en Ajustes para respuestas IA completas.`,
      time: (t) => `La hora actual es ${t}.`,
      date: (d) => `Hoy es ${d}.`
    },
    fr: {
      hello: (u, a) => `Bonjour ${u} ! Je suis ${a}, votre assistant IA personnel. Comment puis-je vous aider ?`,
      opening: (app, u) => `Ouverture de ${app}, ${u}. Dites « stop » ou « reprendre » à tout moment.`,
      openingVideo: (title) => `Lecture de la vidéo : ${title}.`,
      paused: (a) => `${a} est en pause.`,
      resumed: (a) => `Reprise en cours. ${a} vous écoute.`,
      stopped: () => `Lecture arrêtée.`,
      renamed: (n) => `C'est fait ! Je m'appelle maintenant ${n}.`,
      callIncoming: (c) => `Appel entrant de ${c}. Dites « répondre », « muet » ou « refuser ».`,
      callAnswered: (c) => `Appel de ${c} accepté.`,
      callMuted: 'Micro coupé.',
      callUnmuted: 'Micro réactivé.',
      callDeclined: (c) => `Appel de ${c} refusé.`,
      fallback: (text) => `Message reçu : « ${text} ».`,
      time: (t) => `Il est ${t}.`,
      date: (d) => `Nous sommes le ${d}.`
    },
    de: {
      hello: (u, a) => `Hallo ${u}! Ich bin ${a}, dein persönlicher KI-Assistent.`,
      opening: (app, u) => `${app} wird geöffnet, ${u}.`,
      openingVideo: (title) => `Video wird abgespielt: ${title}.`,
      paused: (a) => `${a} pausiert.`,
      resumed: (a) => `Fortsetzung läuft. ${a} hört zu.`,
      stopped: () => `Wiedergabe gestoppt.`,
      renamed: (n) => `Erledigt! Mein Name ist jetzt ${n}.`,
      callIncoming: (c) => `Eingehender Anruf von ${c}. Sage „annehmen“, „stumm“ oder „ablehnen“.`,
      callAnswered: (c) => `Anruf von ${c} angenommen.`,
      callMuted: 'Mikrofon stummgeschaltet.',
      callUnmuted: 'Mikrofon aktiviert.',
      callDeclined: (c) => `Anruf von ${c} abgelehnt.`,
      fallback: (text) => `Verstanden: "${text}".`,
      time: (t) => `Es ist ${t}.`,
      date: (d) => `Heute ist der ${d}.`
    },
    ar: {
      hello: (u, a) => `مرحباً ${u}! أنا ${a}، مساعدك الشخصي الذكي. كيف يمكنني مساعدتك؟`,
      opening: (app, u) => `جاري فتح ${app} الآن يا ${u}.`,
      openingVideo: (title) => `جاري تشغيل الفيديو: ${title}.`,
      paused: (a) => `تم إيقاف ${a} مؤقتاً.`,
      resumed: (a) => `تم الاستئناف الآن. ${a} يستمع إليك.`,
      stopped: () => `تم إيقاف التشغيل.`,
      renamed: (n) => `تم! اسمي الآن هو ${n}.`,
      callIncoming: (c) => `مكالمة واردة من ${c}. قل "رد" أو "كتم" أو "رفض".`,
      callAnswered: (c) => `تم الرد على مكالمة ${c}.`,
      callMuted: 'تم كتم الميكروفون.',
      callUnmuted: 'تم تشغيل الميكروفون.',
      callDeclined: (c) => `تم رفض مكالمة ${c}.`,
      fallback: (text) => `لقد سمعت رسالتك: "${text}".`,
      time: (t) => `الوقت الحالي هو ${t}.`,
      date: (d) => `التاريخ اليوم هو ${d}.`
    },
    zh: {
      hello: (u, a) => `你好 ${u}！我是你的个人 AI 助手 ${a}。有什么可以帮你的吗？`,
      opening: (app, u) => `${u}，正在为你打开 ${app}。使用中随时可以说“暂停”或“继续”。`,
      openingVideo: (title) => `正在播放视频：${title}。`,
      paused: (a) => `${a} 已暂停。`,
      resumed: (a) => `已继续播放，${a} 正在聆听。`,
      stopped: () => `已停止当前媒体。`,
      renamed: (n) => `好的！我现在叫 ${n}。`,
      callIncoming: (c) => `来自 ${c} 的来电。请说“接听”、“静音”或“挂断”。`,
      callAnswered: (c) => `已接听 ${c} 的来电。`,
      callMuted: '麦克风已静音。',
      callUnmuted: '麦克风已取消静音。',
      callDeclined: (c) => `已拒接 ${c} 的来电。`,
      fallback: (text) => `已收到你的消息：“${text}”。`,
      time: (t) => `现在时间是 ${t}。`,
      date: (d) => `今天是 ${d}。`
    },
    ja: {
      hello: (u, a) => `こんにちは ${u} さん！私はあなたのAIアシスタント ${a} です。`,
      opening: (app, u) => `${app} を開きますね、${u} さん。`,
      openingVideo: (title) => `動画を再生します: ${title}。`,
      paused: (a) => `${a} を一時停止しました。`,
      resumed: (a) => `再開しました。${a} は聞いています。`,
      stopped: () => `再生を停止しました。`,
      renamed: (n) => `了解しました！これからの私の名前は ${n} です。`,
      callIncoming: (c) => `${c} から着信です。「応答」「ミュート」「拒否」と言ってください。`,
      callAnswered: (c) => `${c} の通話に応答しました。`,
      callMuted: 'マイクをミュートしました。',
      callUnmuted: 'マイクのミュートを解除しました。',
      callDeclined: (c) => `${c} の通話を拒否しました。`,
      fallback: (text) => `メッセージを受信しました: 「${text}」`,
      time: (t) => `現在の時刻は ${t} です。`,
      date: (d) => `今日は ${d} です。`
    },
    ko: {
      hello: (u, a) => `안녕하세요 ${u}님! 저는 개인 AI 비서 ${a}입니다.`,
      opening: (app, u) => `${app}을(를) 열겠습니다, ${u}님.`,
      openingVideo: (title) => `동영상을 재생합니다: ${title}.`,
      paused: (a) => `${a}이(가) 일시 중지되었습니다.`,
      resumed: (a) => `다시 시작합니다. ${a}이(가) 듣고 있습니다.`,
      stopped: () => `재생을 중지했습니다.`,
      renamed: (n) => `완료! 이제 제 이름은 ${n}입니다.`,
      callIncoming: (c) => `${c}에서 전화가 왔습니다. "받아", "음소거", 또는 "거절"이라고 말하세요.`,
      callAnswered: (c) => `${c}의 전화를 받았습니다.`,
      callMuted: '마이크가 음소거되었습니다.',
      callUnmuted: '마이크 음소거가 해제되었습니다.',
      callDeclined: (c) => `${c}의 전화를 거절했습니다.`,
      fallback: (text) => `메시지를 들었습니다: "${text}"`,
      time: (t) => `현재 시간은 ${t}입니다.`,
      date: (d) => `오늘은 ${d}입니다.`
    },
    ru: {
      hello: (u, a) => `Привет, ${u}! Я ${a}, твой персональный ИИ-помощник.`,
      opening: (app, u) => `Открываю ${app}, ${u}.`,
      openingVideo: (title) => `Воспроизвожу видео: ${title}.`,
      paused: (a) => `${a} на паузе.`,
      resumed: (a) => `Продолжаю. ${a} слушает.`,
      stopped: () => `Воспроизведение остановлено.`,
      renamed: (n) => `Готово! Теперь меня зовут ${n}.`,
      callIncoming: (c) => `Входящий звонок от ${c}. Скажите «ответить», «тихо» или «сбросить».`,
      callAnswered: (c) => `Звонок от ${c} принят.`,
      callMuted: 'Микрофон выключен.',
      callUnmuted: 'Микрофон включён.',
      callDeclined: (c) => `Звонок от ${c} отклонён.`,
      fallback: (text) => `Я получил сообщение: «${text}».`,
      time: (t) => `Сейчас ${t}.`,
      date: (d) => `Сегодня ${d}.`
    },
    pt: {
      hello: (u, a) => `Olá ${u}! Sou ${a}, seu assistente pessoal de IA.`,
      opening: (app, u) => `Abrindo ${app} agora, ${u}.`,
      openingVideo: (title) => `Reproduzindo vídeo: ${title}.`,
      paused: (a) => `${a} pausado.`,
      resumed: (a) => `Retomando agora. ${a} está ouvindo.`,
      stopped: () => `Reprodução interrompida.`,
      renamed: (n) => `Pronto! Agora meu nome é ${n}.`,
      callIncoming: (c) => `Chamada recebida de ${c}. Diga "atender", "mudo" ou "recusar".`,
      callAnswered: (c) => `Chamada de ${c} atendida.`,
      callMuted: 'Microfone silenciado.',
      callUnmuted: 'Microfone ativado.',
      callDeclined: (c) => `Chamada de ${c} recusada.`,
      fallback: (text) => `Recebi sua mensagem: "${text}".`,
      time: (t) => `Agora são ${t}.`,
      date: (d) => `Hoje é ${d}.`
    }
  };

  function detectScriptLanguage(text) {
    if (!text) return null;
    if (/[\u0B80-\u0BFF]/.test(text)) return 'ta-IN'; // Tamil
    if (/[\u0900-\u097F]/.test(text)) return 'hi-IN'; // Devanagari / Hindi
    if (/[\u0C00-\u0C7F]/.test(text)) return 'te-IN'; // Telugu
    if (/[\u0D00-\u0D7F]/.test(text)) return 'ml-IN'; // Malayalam
    if (/[\u0C80-\u0CFF]/.test(text)) return 'kn-IN'; // Kannada
    if (/[\u0980-\u09FF]/.test(text)) return 'bn-IN'; // Bengali
    if (/[\u0A80-\u0AFF]/.test(text)) return 'gu-IN'; // Gujarati
    if (/[\u0A00-\u0A7F]/.test(text)) return 'pa-IN'; // Punjabi
    if (/[\u0600-\u06FF]/.test(text)) return 'ar-SA'; // Arabic/Urdu/Persian
    if (/[\u0590-\u05FF]/.test(text)) return 'he-IL'; // Hebrew
    if (/[\u3040-\u30FF]/.test(text)) return 'ja-JP'; // Japanese Kana
    if (/[\uAC00-\uD7AF]/.test(text)) return 'ko-KR'; // Korean Hangul
    if (/[\u4E00-\u9FFF]/.test(text)) return 'zh-CN'; // Chinese Han
    if (/[\u0400-\u04FF]/.test(text)) return 'ru-RU'; // Cyrillic
    if (/[\u0E00-\u0E7F]/.test(text)) return 'th-TH'; // Thai
    if (/[\u0370-\u03FF]/.test(text)) return 'el-GR'; // Greek
    if (/[\u1000-\u109F]/.test(text)) return 'my-MM'; // Burmese
    if (/[\u1780-\u17FF]/.test(text)) return 'km-KH'; // Khmer
    if (/[\u0D80-\u0DFF]/.test(text)) return 'si-LK'; // Sinhala
    if (/[\u0530-\u058F]/.test(text)) return 'hy-AM'; // Armenian
    if (/[\u10A0-\u10FF]/.test(text)) return 'ka-GE'; // Georgian
    if (/[\u1200-\u137F]/.test(text)) return 'am-ET'; // Amharic
    return null;
  }

  function getLanguageInfo(code) {
    return WORLD_LANGUAGES.find((l) => l.code === code) || WORLD_LANGUAGES[1];
  }

  function resolveLocale(selectedCode, sampleText) {
    if (selectedCode && selectedCode !== 'auto') return selectedCode;
    const detected = detectScriptLanguage(sampleText);
    if (detected) return detected;
    return navigator.language || 'en-US';
  }

  function getPhrase(locale, key, ...args) {
    const base = (locale || 'en').split('-')[0].toLowerCase();
    const pack = PHRASES[base] || PHRASES.en;
    const fn = pack[key] || PHRASES.en[key];
    return typeof fn === 'function' ? fn(...args) : fn;
  }

  window.AssistantApp.Languages = {
    WORLD_LANGUAGES,
    detectScriptLanguage,
    getLanguageInfo,
    resolveLocale,
    getPhrase
  };
})();
