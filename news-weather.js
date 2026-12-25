(function () {
  window.AssistantApp = window.AssistantApp || {};

  const NEWS_CATEGORIES = [
    { id: 'top', label: 'Top Headlines', icon: '🔥', rssTopic: '' },
    { id: 'world', label: 'World', icon: '🌍', rssTopic: 'WORLD' },
    { id: 'nation', label: 'National / Local', icon: '🏛️', rssTopic: 'NATION' },
    { id: 'technology', label: 'Technology', icon: '💻', rssTopic: 'TECHNOLOGY' },
    { id: 'business', label: 'Business', icon: '💼', rssTopic: 'BUSINESS' },
    { id: 'sports', label: 'Sports', icon: '⚽', rssTopic: 'SPORTS' },
    { id: 'science', label: 'Science', icon: '🔬', rssTopic: 'SCIENCE' },
    { id: 'health', label: 'Health', icon: '🩺', rssTopic: 'HEALTH' },
    { id: 'entertainment', label: 'Entertainment', icon: '🎬', rssTopic: 'ENTERTAINMENT' },
    { id: 'politics', label: 'Politics', icon: '🗳️', query: 'politics' },
    { id: 'climate', label: 'Climate & Weather', icon: '🌦️', query: 'climate weather' }
  ];

  const NEWS_EDITIONS = [
    { code: 'IN-en', label: 'India (English)', hl: 'en-IN', gl: 'IN', ceid: 'IN:en' },
    { code: 'IN-ta', label: 'India (Tamil)', hl: 'ta', gl: 'IN', ceid: 'IN:ta' },
    { code: 'IN-hi', label: 'India (Hindi)', hl: 'hi', gl: 'IN', ceid: 'IN:hi' },
    { code: 'US-en', label: 'United States', hl: 'en-US', gl: 'US', ceid: 'US:en' },
    { code: 'GB-en', label: 'United Kingdom', hl: 'en-GB', gl: 'GB', ceid: 'GB:en' },
    { code: 'AU-en', label: 'Australia', hl: 'en-AU', gl: 'AU', ceid: 'AU:en' },
    { code: 'CA-en', label: 'Canada', hl: 'en-CA', gl: 'CA', ceid: 'CA:en' },
    { code: 'AE-ar', label: 'Middle East (Arabic)', hl: 'ar', gl: 'AE', ceid: 'AE:ar' },
    { code: 'ES-es', label: 'Spain (Español)', hl: 'es', gl: 'ES', ceid: 'ES:es' },
    { code: 'FR-fr', label: 'France (Français)', hl: 'fr', gl: 'FR', ceid: 'FR:fr' },
    { code: 'DE-de', label: 'Germany (Deutsch)', hl: 'de', gl: 'DE', ceid: 'DE:de' },
    { code: 'JP-ja', label: 'Japan (日本語)', hl: 'ja', gl: 'JP', ceid: 'JP:ja' }
  ];

  // WMO weather interpretation codes from Open-Meteo
  const WMO_CODES = {
    0: { label: 'Clear Sky', icon: '☀️' },
    1: { label: 'Mainly Clear', icon: '🌤️' },
    2: { label: 'Partly Cloudy', icon: '⛅' },
    3: { label: 'Overcast', icon: '☁️' },
    45: { label: 'Foggy', icon: '🌫️' },
    48: { label: 'Depositing Rime Fog', icon: '🌫️' },
    51: { label: 'Light Drizzle', icon: '🌦️' },
    53: { label: 'Moderate Drizzle', icon: '🌦️' },
    55: { label: 'Dense Drizzle', icon: '🌧️' },
    61: { label: 'Slight Rain', icon: '🌦️' },
    63: { label: 'Moderate Rain', icon: '🌧️' },
    65: { label: 'Heavy Rain', icon: '🌧️' },
    66: { label: 'Freezing Rain', icon: '🌨️' },
    67: { label: 'Heavy Freezing Rain', icon: '🌨️' },
    71: { label: 'Slight Snowfall', icon: '🌨️' },
    73: { label: 'Moderate Snowfall', icon: '❄️' },
    75: { label: 'Heavy Snowfall', icon: '❄️' },
    77: { label: 'Snow Grains', icon: '❄️' },
    80: { label: 'Rain Showers', icon: '🌦️' },
    81: { label: 'Moderate Showers', icon: '🌧️' },
    82: { label: 'Violent Showers', icon: '⛈️' },
    85: { label: 'Snow Showers', icon: '🌨️' },
    86: { label: 'Heavy Snow Showers', icon: '❄️' },
    95: { label: 'Thunderstorm', icon: '⛈️' },
    96: { label: 'Thunderstorm w/ Hail', icon: '⛈️' },
    99: { label: 'Severe Thunderstorm', icon: '⛈️' }
  };

  function getWmoInfo(code) {
    return WMO_CODES[code] || { label: 'Variable Weather', icon: '🌡️' };
  }

  function getClimateZone(lat) {
    const abs = Math.abs(Number(lat) || 0);
    if (abs < 23.5) return { name: 'Tropical Climate', desc: 'Generally warm year-round with distinct wet/dry or humid seasons.' };
    if (abs < 35) return { name: 'Subtropical Climate', desc: 'Warm to hot summers with mild winters and seasonal rainfall.' };
    if (abs < 55) return { name: 'Temperate Climate', desc: 'Four distinct seasons with moderate temperature swings.' };
    if (abs < 66.5) return { name: 'Subpolar / Boreal Climate', desc: 'Cool summers and long cold winters.' };
    return { name: 'Polar Climate', desc: 'Very cold year-round with low evaporation and ice/snow.' };
  }

  function getAqiLabel(aqi) {
    if (aqi == null) return { label: 'N/A', cls: '' };
    if (aqi <= 50) return { label: `${aqi} • Good`, cls: 'success' };
    if (aqi <= 100) return { label: `${aqi} • Moderate`, cls: 'warning' };
    if (aqi <= 150) return { label: `${aqi} • Sensitive`, cls: 'warning' };
    return { label: `${aqi} • Unhealthy`, cls: 'danger' };
  }

  function buildClimateAdvice(current, dailyRainProb, uvMax, aqi) {
    const tips = [];
    const t = current.temperature_2m;
    const hum = current.relative_humidity_2m;
    const wind = current.wind_speed_10m;
    if (t >= 34) tips.push('Very hot — stay hydrated, wear light cotton clothes, and avoid peak sun.');
    else if (t >= 27) tips.push('Warm weather — drink plenty of water and stay in shade outdoors.');
    else if (t <= 10) tips.push('Cold conditions — wear a warm jacket or layered clothing.');
    else tips.push('Comfortable temperature for outdoor activities.');

    if (dailyRainProb >= 60 || [51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(current.weather_code)) {
      tips.push('High chance of rain — carry an umbrella or raincoat.');
    }
    if (hum >= 80) tips.push('High humidity — expect muggy conditions.');
    if (uvMax >= 8) tips.push('Strong UV radiation — sunscreen and sunglasses recommended.');
    if (wind >= 35) tips.push('Strong winds — secure loose outdoor items and drive carefully.');
    if (aqi != null && aqi > 100) tips.push('Air quality is elevated — limit prolonged outdoor exercise.');
    return tips;
  }

  function formatTemp(celsius, unit = 'C') {
    if (celsius == null || Number.isNaN(Number(celsius))) return '--';
    if (unit === 'F') return `${Math.round((celsius * 9) / 5 + 32)}°F`;
    return `${Math.round(celsius)}°C`;
  }

  function detectEditionForLocale(locale) {
    const l = (locale || '').toLowerCase();
    if (l.startsWith('ta')) return 'IN-ta';
    if (l.startsWith('hi')) return 'IN-hi';
    if (l.includes('-in')) return 'IN-en';
    if (l.includes('-gb')) return 'GB-en';
    if (l.includes('-au')) return 'AU-en';
    if (l.includes('-ca')) return 'CA-en';
    if (l.startsWith('ar')) return 'AE-ar';
    if (l.startsWith('es')) return 'ES-es';
    if (l.startsWith('fr')) return 'FR-fr';
    if (l.startsWith('de')) return 'DE-de';
    if (l.startsWith('ja')) return 'JP-ja';
    return 'US-en';
  }

  // ---- Geolocation & Geocoding ----
  function getBrowserPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported in this browser.'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
        (err) => reject(new Error(err.message || 'Location permission denied.')),
        { enableHighAccuracy: false, timeout: 9000, maximumAge: 300000 }
      );
    });
  }

  async function geocodeCity(cityName) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('City lookup failed.');
    const data = await res.json();
    if (!data.results || !data.results.length) {
      throw new Error(`City "${cityName}" not found.`);
    }
    const r = data.results[0];
    return {
      lat: r.latitude,
      lon: r.longitude,
      city: r.name,
      region: r.admin1 || '',
      country: r.country || ''
    };
  }

  async function reverseGeocode(lat, lon) {
    try {
      const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
      if (res.ok) {
        const d = await res.json();
        return {
          city: d.city || d.locality || d.principalSubdivision || 'Current Location',
          region: d.principalSubdivision || '',
          country: d.countryName || ''
        };
      }
    } catch {}
    return { city: `${lat.toFixed(2)}, ${lon.toFixed(2)}`, region: '', country: '' };
  }

  // ---- Weather & Climate Fetch (Open-Meteo, free & no API key!) ----
  async function fetchWeather({ city, useGps = false, fallbackCity = '' } = {}) {
    let loc = null;
    if (useGps) {
      const coords = await getBrowserPosition();
      const label = await reverseGeocode(coords.lat, coords.lon);
      loc = { ...coords, ...label };
    } else if (city) {
      loc = await geocodeCity(city);
    } else if (fallbackCity) {
      loc = await geocodeCity(fallbackCity);
    } else {
      try {
        const coords = await getBrowserPosition();
        const label = await reverseGeocode(coords.lat, coords.lon);
        loc = { ...coords, ...label };
      } catch {
        loc = { lat: 13.0827, lon: 80.2707, city: 'Chennai', region: 'Tamil Nadu', country: 'India' };
      }
    }

    const weatherUrl =
      `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max,sunrise,sunset` +
      `&timezone=auto&forecast_days=7`;

    const res = await fetch(weatherUrl);
    if (!res.ok) throw new Error('Weather service unavailable right now.');
    const data = await res.json();

    let aqi = null;
    try {
      const aqRes = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${loc.lat}&longitude=${loc.lon}&current=us_aqi,pm2_5`);
      if (aqRes.ok) {
        const aqData = await aqRes.json();
        aqi = aqData?.current?.us_aqi ?? null;
      }
    } catch {}

    const current = data.current || {};
    const daily = data.daily || {};
    const wmo = getWmoInfo(current.weather_code);
    const zone = getClimateZone(loc.lat);
    const rainProbToday = daily.precipitation_probability_max?.[0] ?? 0;
    const uvMaxToday = daily.uv_index_max?.[0] ?? 0;
    const advice = buildClimateAdvice(current, rainProbToday, uvMaxToday, aqi);

    const forecast = (daily.time || []).map((date, idx) => ({
      date,
      code: daily.weather_code?.[idx],
      icon: getWmoInfo(daily.weather_code?.[idx]).icon,
      label: getWmoInfo(daily.weather_code?.[idx]).label,
      maxC: daily.temperature_2m_max?.[idx],
      minC: daily.temperature_2m_min?.[idx],
      rainProb: daily.precipitation_probability_max?.[idx] ?? 0,
      uvMax: daily.uv_index_max?.[idx] ?? 0
    }));

    return {
      location: loc,
      fetchedAt: new Date().toISOString(),
      timezone: data.timezone || 'Local',
      current: {
        tempC: current.temperature_2m,
        feelsLikeC: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        windKmh: current.wind_speed_10m,
        windDir: current.wind_direction_10m,
        pressureHpa: current.surface_pressure,
        precipMm: current.precipitation,
        code: current.weather_code,
        condition: wmo.label,
        icon: wmo.icon,
        rainProb: rainProbToday,
        uvMax: uvMaxToday,
        sunrise: daily.sunrise?.[0] || '',
        sunset: daily.sunset?.[0] || '',
        aqi
      },
      climateZone: zone,
      advice,
      forecast
    };
  }

  function buildWeatherSpeech(report, unit = 'C', userName = '') {
    if (!report) return 'I do not have a weather report yet. Please allow location access or search for your city.';
    const c = report.current;
    const locName = report.location.city;
    const greeting = userName ? `${userName}, ` : '';
    const rainMsg = c.rainProb >= 40 ? ` There is a ${c.rainProb} percent chance of rain today.` : '';
    const aqiMsg = c.aqi != null ? ` Air quality index is ${c.aqi}.` : '';
    const tip = report.advice?.[0] ? ` ${report.advice[0]}` : '';
    return `${greeting}in ${locName} it is currently ${formatTemp(c.tempC, unit)} with ${c.condition}. Feels like ${formatTemp(c.feelsLikeC, unit)}. Humidity is ${c.humidity} percent and wind speed is ${Math.round(c.windKmh)} kilometers per hour. Climate profile: ${report.climateZone.name}.${rainMsg}${aqiMsg}${tip}`;
  }

  // ---- Full Pin-to-Pin News Helpers ----
  function stripHtml(str) {
    return (str || '')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n\s*\n+/g, '\n\n')
      .trim();
  }

  function extractRelatedItemsFromHtml(html) {
    const related = [];
    const regex = /<a[^>]+href="([^"]+)"[^>]*>(.*?)<\/a>/gi;
    let m;
    while ((m = regex.exec(html || '')) !== null && related.length < 6) {
      const label = stripHtml(m[2]);
      if (label && label.length > 18 && !/google news|view full coverage/i.test(label)) {
        related.push({ title: label, url: m[1] });
      }
    }
    return related;
  }

  function buildKeyPoints(article) {
    if (Array.isArray(article.keyPoints) && article.keyPoints.length) return article.keyPoints;
    const points = [];
    const text = (article.fullText || article.summary || '').replace(/\n+/g, ' ');
    const sentences = text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 28);
    sentences.slice(0, 4).forEach((s) => points.push(s));
    if (article.related && article.related.length) {
      article.related.slice(0, 3).forEach((r) => {
        if (!points.some((p) => p.includes(r.title.slice(0, 20)))) {
          points.push(`Related update: ${r.title}`);
        }
      });
    }
    if (!points.length && article.title) {
      points.push(article.title);
    }
    return points.slice(0, 6);
  }

  function getCategoryLabel(catId) {
    return (NEWS_CATEGORIES.find((c) => c.id === catId) || NEWS_CATEGORIES[0]).label;
  }

  function getOfflineSampleNews(categoryId) {
    const now = new Date().toISOString();
    const samples = [
      {
        id: 'off_top_1',
        category: 'top',
        title: 'Global renewable energy capacity reaches record milestone this quarter',
        source: 'Daily Brief Desk',
        author: 'Energy Correspondent',
        location: 'Global',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'Solar and wind power additions surged sharply across Asia, Europe, and the Americas, driven by falling battery storage costs and updated grid modernization programs.',
        fullText: 'Global renewable energy capacity crossed a new quarterly record as utility-scale solar farms and offshore wind installations entered operation across major economies.\n\nAnalysts report that falling lithium-iron-phosphate battery prices have enabled grids to store daytime solar generation more affordably for evening peak demand. Several regional power operators also expanded cross-border transmission lines to balance supply.\n\nPolicy planners say the next focus area is permitting speed, grid-scale storage manufacturing, and workforce training to keep deployment pace aligned with demand growth.',
        keyPoints: [
          'Record quarterly solar and wind capacity commissioned across Asia, Europe, and the Americas.',
          'Lower battery storage costs improved evening grid reliability and lowered peak energy costs.',
          'Operators are expanding transmission links to prevent renewable energy curtailment.',
          'Next priorities include faster project approvals and skilled technical workforce expansion.'
        ],
        impact: 'Helps stabilize long-term electricity pricing and accelerate cleaner power availability for homes and businesses.'
      },
      {
        id: 'off_tech_1',
        category: 'technology',
        title: 'New on-device AI assistants expand real-time multilingual voice translation',
        source: 'Tech Digest',
        author: 'AI Editorial Team',
        location: 'San Francisco / Bengaluru',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'Next-generation speech models now run faster on laptops and smartphones, delivering low-latency voice translation across over 100 world languages with stronger privacy.',
        fullText: 'Hardware and software makers are shifting more voice-processing tasks directly onto user devices to cut latency and protect personal conversations.\n\nRecent benchmarks show compact speech recognition and neural voice synthesis models delivering accurate transcriptions across regional accents, noisy rooms, and code-switched sentences. Users can switch languages mid-conversation without changing app menus.\n\nSecurity researchers highlight that local-first execution minimizes sensitive audio leaving personal phones and laptops while improving offline usability during travel.',
        keyPoints: [
          'Compact on-device AI models reduce response delay for real-time voice commands.',
          'Improved recognition for far-field speech, noisy rooms, and 100+ world languages.',
          'Local audio processing strengthens user privacy and offline availability.',
          'Seamless hands-free switching between apps, media playback, and smart calls.'
        ],
        impact: 'Enables faster, private voice assistants across mobile phones, PCs, and laptops.'
      },
      {
        id: 'off_world_1',
        category: 'world',
        title: 'International summit focuses on ocean resilience and disaster early-warning systems',
        source: 'World Wire',
        author: 'International Desk',
        location: 'Geneva / Coastal Nations',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'Coastal nations reached an agreement to share real-time satellite climate telemetry and buoy data to strengthen storm, cyclone, and flood early-warning networks.',
        fullText: 'Representatives from more than 40 coastal and island nations concluded a multi-day climate resilience forum with a commitment to interoperable weather warning alerts.\n\nUnder the framework, national meteorological agencies will pool real-time sea-surface temperature readings, tide-gauge measurements, and satellite radar feeds so vulnerable communities receive earlier evacuation and preparedness notices.\n\nRegional emergency centers will also run annual simulation drills covering coastal flooding, mobile alert broadcasts, and backup communications.',
        keyPoints: [
          'Over 40 nations committed to shared satellite and ocean-buoy telemetry feeds.',
          'Faster early warnings aim to protect coastal fishing, port, and residential communities.',
          'Joint annual drills will test emergency mobile broadcasts and backup networks.',
          'Standardized alert formatting helps translate warnings into local languages immediately.'
        ],
        impact: 'Improves public safety and shortens disaster response lead times worldwide.'
      },
      {
        id: 'off_biz_1',
        category: 'business',
        title: 'Small businesses accelerate digital payments and voice-assisted workflow adoption',
        source: 'Market Pulse',
        author: 'Business Bureau',
        location: 'Global Markets',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'New quarterly survey findings show small and mid-sized enterprises boosting efficiency through instant digital billing, mobile CRM, and voice-driven scheduling tools.',
        fullText: 'Small businesses across retail, logistics, and professional services are steadily adopting integrated digital workflows to reduce manual administrative overhead.\n\nSurveyed founders cited instant QR/mobile payments, automated invoice reminders, and hands-free voice note-taking as the highest-return tools deployed this year.\n\nFinancial advisors emphasize pairing automation with strong device security—such as biometric app locks, encrypted backups, and role-based access—to safeguard customer records.',
        keyPoints: [
          'Instant mobile billing and automated reminders cut payment collection delays.',
          'Hands-free voice scheduling helps field teams and solo founders save daily hours.',
          'Adoption is strongest in retail, delivery logistics, and local service businesses.',
          'Biometric locks and encrypted backups remain top priorities for data protection.'
        ],
        impact: 'Boosts small business cash flow and day-to-day operational speed.'
      },
      {
        id: 'off_sports_1',
        category: 'sports',
        title: 'International championship calendar unveiled with expanded youth and regional events',
        source: 'Sports Central',
        author: 'Sports Desk',
        location: 'Multiple Venues',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'Organizers published the upcoming season schedule spanning major stadiums, adding new youth development tournaments and multi-language live coverage.',
        fullText: 'Sports federations officially released next season’s tournament lineup, highlighting expanded travel recovery windows for athletes and upgraded fan broadcast access.\n\nAlongside flagship international fixtures, new under-19 and regional qualifiers aim to create stronger pathways for emerging talent across smaller cities.\n\nBroadcasters confirmed interactive commentary streams available in multiple regional languages along with real-time match stat summaries.',
        keyPoints: [
          'Full season schedule confirms host cities and balanced athlete recovery intervals.',
          'Expanded youth qualifiers broaden talent development across regional centers.',
          'Multi-language audio commentary and live stats will stream across mobile and TV.',
          'Digital ticketing rolls out phased public access windows.'
        ],
        impact: 'Gives fans clear scheduling and widens opportunities for rising players.'
      },
      {
        id: 'off_sci_1',
        category: 'science',
        title: 'Astronomers map new exoplanet atmosphere using next-generation infrared sensors',
        source: 'Science Now',
        author: 'Space & Physics Desk',
        location: 'Orbital Observatory',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'High-sensitivity infrared spectroscopy detected distinct water-vapor and carbon-based absorption bands inside a distant temperate planet’s upper atmosphere.',
        fullText: 'An international research team using space-based infrared instruments captured one of the clearest atmospheric transmission spectra yet for a sub-Neptune exoplanet.\n\nBy measuring tiny dips in starlight as the planet transited its host star, scientists separated overlapping cloud haze signals from chemical markers in the upper atmosphere.\n\nResearchers caution that more observations are required to determine surface conditions, though the technique sets a strong baseline for studying smaller rocky worlds.',
        keyPoints: [
          'Transit spectroscopy revealed water vapor and haze layers in a distant atmosphere.',
          'Multi-pass infrared observation improved signal clarity over previous surveys.',
          'Findings refine models of how planets form and retain atmospheres.',
          'Follow-up observations are scheduled later in the cycle.'
        ],
        impact: 'Advances methods used to search for habitable conditions beyond our solar system.'
      },
      {
        id: 'off_health_1',
        category: 'health',
        title: 'Sleep researchers highlight benefits of consistent morning daylight exposure',
        source: 'Health Today',
        author: 'Medical Correspondent',
        location: 'Global Health Review',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'Clinical guidance underscores that 15–20 minutes of natural morning light, regular wake times, and reduced late-night screen brightness significantly improve sleep quality.',
        fullText: 'A multi-center review of behavioral sleep studies found that anchoring the body’s internal clock with morning daylight delivers measurable improvements in daytime focus and nighttime sleep onset.\n\nParticipants who maintained consistent wake windows—even on weekends—reported fewer mid-afternoon energy crashes and better mood stability.\n\nDoctors recommend pairing natural light exposure with mild morning hydration, gentle movement, and dimming overhead blue-rich lighting one hour before bed.',
        keyPoints: [
          '15–20 minutes of outdoor daylight shortly after waking helps reset circadian rhythm.',
          'Consistent wake times matter more than occasional weekend catch-up sleep.',
          'Warm, dim lighting before bedtime supports natural melatonin release.',
          'Simple daily routines offer drug-free benefits for energy and focus.'
        ],
        impact: 'Practical everyday habit for stronger sleep, concentration, and long-term wellness.'
      },
      {
        id: 'off_ent_1',
        category: 'entertainment',
        title: 'Global cinema festivals showcase independent multilingual storytelling',
        source: 'Culture Beat',
        author: 'Arts & Film Desk',
        location: 'International Circuit',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'Independent filmmakers from regional language industries are drawing packed premiere screenings and worldwide streaming distribution deals.',
        fullText: 'This year’s major film festival lineups spotlight original regional dramas, documentaries, and sci-fi shorts produced outside traditional studio hubs.\n\nSubtitling and multi-track dubbing pipelines have made it dramatically easier for directors to launch movies simultaneously to audiences on every continent.\n\nCritics note that tighter budgets are spurring inventive cinematography and grounded, character-driven scripts that resonate globally.',
        keyPoints: [
          'Regional and independent films secured expanded international premiere slots.',
          'Modern multi-language dubbing and subtitles unlock global streaming reach.',
          'Audiences show rising demand for authentic, culturally rooted stories.',
          'Festival awards announcements roll out through the end of the week.'
        ],
        impact: 'Brings richer diverse cinema and regional talent to global viewers.'
      },
      {
        id: 'off_pol_1',
        category: 'politics',
        title: 'Civic leaders discuss smart transit investments and urban green-zone planning',
        source: 'Policy Review',
        author: 'Public Policy Desk',
        location: 'Metro Councils',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'Municipal councils unveiled draft capital plans focusing on electric bus corridors, shaded walkways, storm-water drainage upgrades, and faster digital citizen services.',
        fullText: 'City administrators across fast-growing metropolitan areas presented updated budgets aimed at reducing commute congestion and improving urban heat resilience.\n\nProposed measures include expanding electric bus fleets along high-density corridors, planting shade-tree canopies around transit hubs, and deploying smart traffic sensors to minimize idling.\n\nPublic consultation portals remain open so residents can submit neighborhood feedback before final budget approvals.',
        keyPoints: [
          'New transit corridors prioritize electric buses and last-mile shuttle links.',
          'Shade canopies and cool-roof mandates aim to lower summer street temperatures.',
          'Drainage upgrades target monsoon and flash-flood preparedness.',
          'Residents can submit neighborhood priorities during the open feedback window.'
        ],
        impact: 'Directly shapes commute comfort, street safety, and local climate readiness.'
      },
      {
        id: 'off_clim_1',
        category: 'climate',
        title: 'Seasonal climate outlook stresses urban cooling and water conservation preparedness',
        source: 'Climate Watch',
        author: 'Meteorology Desk',
        location: 'Regional Outlook',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'Forecasters advise tracking local UV index, air quality alerts, and rainfall trends as seasonal transitions bring wider swings between humid warmth and sudden showers.',
        fullText: 'Seasonal climate bulletins emphasize proactive household and municipal preparation as cities navigate warmer daytime highs alongside localized heavy rain events.\n\nMeteorologists advise checking daily humidity, apparent temperature ("feels like"), and air quality indices before planning strenuous outdoor work or long commutes.\n\nWater management authorities also encourage rainwater harvesting, leak inspections, and smart irrigation scheduling to build resilience ahead of peak dry months.',
        keyPoints: [
          'Monitor daily UV, humidity, and AQI alongside standard temperature readings.',
          'Carry rain protection during high-probability convective shower afternoons.',
          'Rainwater harvesting and leak checks help preserve local water reserves.',
          'Stay hydrated and schedule outdoor exercise during cooler morning hours.'
        ],
        impact: 'Supports safer daily planning and community water/heat preparedness.'
      },
      {
        id: 'off_nat_1',
        category: 'nation',
        title: 'Regional infrastructure updates expand high-speed fiber and public Wi-Fi corridors',
        source: 'National Desk',
        author: 'Infrastructure Reporter',
        location: 'National',
        link: 'https://news.google.com',
        pubDate: now,
        summary: 'Connectivity rollouts add fiber broadband access and reliable public Wi-Fi hubs at schools, transit stations, and rural community centers.',
        fullText: 'National broadband expansion projects reached new milestones this month, linking thousands of additional households, classrooms, and clinics to high-speed fiber lines.\n\nOfficials noted that improved bandwidth is accelerating tele-education platforms, remote specialist consultations, and cloud-based small-business accounting in semi-urban towns.\n\nSecurity guidelines remind users connecting on public Wi-Fi to enable encrypted HTTPS browsing and strong device authentication.',
        keyPoints: [
          'High-speed fiber expansion connects additional schools, clinics, and towns.',
          'Public Wi-Fi hotspots upgrade reliability across major transit stations.',
          'Supports remote learning, telehealth, and digital local governance.',
          'Users advised to enable biometrics and HTTPS on shared networks.'
        ],
        impact: 'Strengthens digital inclusion, education access, and local economic growth.'
      }
    ];
    if (categoryId === 'top') return samples;
    const filtered = samples.filter((s) => s.category === categoryId);
    return filtered.length ? filtered : samples.slice(0, 3);
  }

  function buildGoogleNewsRssUrl(categoryId, editionCode, searchQuery) {
    const ed = NEWS_EDITIONS.find((e) => e.code === editionCode) || NEWS_EDITIONS[0];
    const params = `hl=${encodeURIComponent(ed.hl)}&gl=${encodeURIComponent(ed.gl)}&ceid=${encodeURIComponent(ed.ceid)}`;
    if (searchQuery && searchQuery.trim()) {
      return `https://news.google.com/rss/search?q=${encodeURIComponent(searchQuery.trim())}&${params}`;
    }
    const cat = NEWS_CATEGORIES.find((c) => c.id === categoryId) || NEWS_CATEGORIES[0];
    if (cat.rssTopic) {
      return `https://news.google.com/rss/headlines/section/topic/${cat.rssTopic}?${params}`;
    }
    if (cat.query) {
      return `https://news.google.com/rss/search?q=${encodeURIComponent(cat.query)}&${params}`;
    }
    return `https://news.google.com/rss?${params}`;
  }

  async function fetchNews({ category = 'top', edition = 'IN-en', query = '' } = {}) {
    const rssUrl = buildGoogleNewsRssUrl(category, edition, query);
    const apiUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}`;

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 7500);
      const res = await fetch(apiUrl, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'ok' && Array.isArray(data.items) && data.items.length) {
          const edObj = NEWS_EDITIONS.find((e) => e.code === edition) || NEWS_EDITIONS[0];
          const articles = data.items.slice(0, 18).map((item) => {
            const parts = (item.title || '').split(' - ');
            const source = parts.length > 1 ? parts.pop().trim() : (item.author || 'News Source');
            const title = parts.join(' - ').trim() || item.title;
            const rawHtml = item.content || item.description || '';
            const cleaned = stripHtml(rawHtml);
            const related = extractRelatedItemsFromHtml(rawHtml);
            const img = item.thumbnail || item.enclosure?.link || '';
            const articleObj = {
              id: item.guid || item.link || (title + item.pubDate),
              category,
              edition: edObj.label,
              title,
              source,
              author: item.author || source,
              location: edObj.gl,
              link: item.link,
              image: img,
              pubDate: item.pubDate,
              summary: cleaned.slice(0, 320),
              fullText: cleaned,
              related,
              fetchedFull: false
            };
            articleObj.keyPoints = buildKeyPoints(articleObj);
            return articleObj;
          });
          return { articles, live: true, fetchedAt: new Date().toISOString() };
        }
      }
    } catch {}

    return {
      articles: getOfflineSampleNews(category),
      live: false,
      fetchedAt: new Date().toISOString()
    };
  }

  // Best-effort full-article text extraction for live RSS articles
  function cleanReaderMarkdown(md) {
    if (!md) return '';
    // Try to drop boilerplate before "Markdown Content:" from r.jina.ai
    const marker = md.indexOf('Markdown Content:');
    let body = marker >= 0 ? md.slice(marker + 17) : md;
    body = body
      .replace(/!\[[^\]]*\]\([^)]+\)/g, '') // strip markdown images
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // keep link text only
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/\*\*|__/g, '')
      .replace(/^\s*[-*]\s+/gm, '• ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    // Filter out tiny nav/cookie lines
    const paras = body
      .split(/\n\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 45 && !/accept cookies|privacy policy|sign in|subscribe now|all rights reserved|advertisement/i.test(p));

    return paras.slice(0, 18).join('\n\n');
  }

  async function fetchFullArticle(article) {
    if (!article) return article;
    if (article.fetchedFull || !article.link || article.id?.startsWith('off_')) {
      return article;
    }

    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const readerUrl = `https://r.jina.ai/${article.link}`;
      const res = await fetch(readerUrl, {
        signal: ctrl.signal,
        headers: { Accept: 'text/plain' }
      });
      clearTimeout(timer);
      if (res.ok) {
        const text = await res.text();
        const extracted = cleanReaderMarkdown(text);
        if (extracted && extracted.length > (article.fullText || '').length + 80) {
          article.fullText = extracted;
          article.summary = extracted.split('\n\n')[0].slice(0, 320);
          article.keyPoints = buildKeyPoints(article);
          article.fetchedFull = true;
          return article;
        }
      }
    } catch {}

    article.fetchedFull = true;
    return article;
  }

  function buildFullNewsSpeech(article) {
    if (!article) return 'No article selected.';
    const cat = getCategoryLabel(article.category);
    const when = article.pubDate
      ? new Date(article.pubDate).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '';
    const parts = [
      `Full ${cat} report from ${article.source || 'News Desk'}.`,
      when ? `Published ${when}.` : '',
      `Headline: ${article.title}.`,
      article.fullText ? article.fullText.replace(/\n+/g, ' ').slice(0, 900) : (article.summary || ''),
      article.impact ? `Impact: ${article.impact}` : ''
    ];
    return parts.filter(Boolean).join(' ');
  }

  function buildNewsSpeech(articles, categoryLabel = 'Top Headlines', count = 5, fullMode = false) {
    if (!articles || !articles.length) {
      return `No ${categoryLabel} stories are available right now.`;
    }
    const slice = articles.slice(0, count);
    if (fullMode) {
      const lines = slice.map((a, i) => {
        const body = (a.fullText || a.summary || '').replace(/\n+/g, ' ').slice(0, 360);
        const pts = (a.keyPoints || []).slice(0, 2).join(' ');
        return `Story ${i + 1} from ${a.source || 'News'}: ${a.title}. ${body || pts}`;
      });
      return `Here is the full pin-to-pin ${categoryLabel} briefing. ${lines.join(' Next story. ')}`;
    }
    const lines = slice.map((a, i) => `Story ${i + 1}: ${a.title}.`);
    return `Here are the latest ${categoryLabel} headlines. ${lines.join(' ')}`;
  }

  function matchNewsCategory(text) {
    const l = (text || '').toLowerCase();
    if (/\b(tech|technology|ai|software|gadget)\b/.test(l)) return 'technology';
    if (/\b(sport|sports|cricket|football|soccer|tennis|nba)\b/.test(l)) return 'sports';
    if (/\b(business|market|stock|finance|economy)\b/.test(l)) return 'business';
    if (/\b(world|global|international)\b/.test(l)) return 'world';
    if (/\b(health|medical|fitness|wellness)\b/.test(l)) return 'health';
    if (/\b(science|space|nasa|research)\b/.test(l)) return 'science';
    if (/\b(entertainment|movie|cinema|music|celebrity)\b/.test(l)) return 'entertainment';
    if (/\b(politic|politics|election|government)\b/.test(l)) return 'politics';
    if (/\b(nation|national|local|india|country)\b/.test(l)) return 'nation';
    if (/\b(climate|environment|warming)\b/.test(l)) return 'climate';
    return 'top';
  }

  window.AssistantApp.NewsWeather = {
    NEWS_CATEGORIES,
    NEWS_EDITIONS,
    getCategoryLabel,
    getWmoInfo,
    getClimateZone,
    getAqiLabel,
    formatTemp,
    detectEditionForLocale,
    fetchWeather,
    buildWeatherSpeech,
    fetchNews,
    fetchFullArticle,
    buildKeyPoints,
    buildFullNewsSpeech,
    buildNewsSpeech,
    matchNewsCategory
  };
})();
