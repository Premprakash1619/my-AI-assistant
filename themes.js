(function () {
  window.AssistantApp = window.AssistantApp || {};

  const COLOR_THEMES = [
    {
      id: 'midnight',
      name: 'Midnight Ocean',
      mode: 'dark',
      tag: 'Default',
      desc: 'Deep obsidian with electric cyan & indigo glow',
      swatches: ['#070b14', '#38bdf8', '#818cf8', '#34d399'],
      previewBg: 'radial-gradient(circle at 20% 20%, #0ea5e9 0%, #1e1b4b 45%, #070b14 100%)',
      vars: {
        '--bg': '#070b14',
        '--bg-elevated': 'rgba(15, 23, 42, 0.84)',
        '--bg-card': 'rgba(19, 29, 51, 0.74)',
        '--bg-hover': 'rgba(30, 41, 59, 0.88)',
        '--bg-input': 'rgba(10, 16, 30, 0.88)',
        '--border': 'rgba(148, 163, 184, 0.16)',
        '--border-strong': 'rgba(56, 189, 248, 0.42)',
        '--text': '#f1f5f9',
        '--text-muted': '#94a3b8',
        '--text-dim': '#64748b',
        '--primary': '#38bdf8',
        '--primary-strong': '#0ea5e9',
        '--accent': '#818cf8',
        '--success': '#34d399'
      },
      bgGradient: 'radial-gradient(circle at 12% 10%, rgba(56,189,248,0.18), transparent 38%), radial-gradient(circle at 88% 85%, rgba(129,140,248,0.18), transparent 40%)'
    },
    {
      id: 'aurora',
      name: 'Aurora Borealis',
      mode: 'dark',
      tag: 'Popular',
      desc: 'Northern lights emerald, aqua & soft violet',
      swatches: ['#06131a', '#2dd4bf', '#34d399', '#a78bfa'],
      previewBg: 'linear-gradient(135deg, #042f2e 0%, #065f46 38%, #4c1d95 100%)',
      vars: {
        '--bg': '#051217',
        '--bg-elevated': 'rgba(8, 28, 36, 0.84)',
        '--bg-card': 'rgba(12, 38, 46, 0.74)',
        '--bg-hover': 'rgba(17, 56, 66, 0.88)',
        '--bg-input': 'rgba(6, 22, 28, 0.88)',
        '--border': 'rgba(45, 212, 191, 0.18)',
        '--border-strong': 'rgba(52, 211, 153, 0.48)',
        '--text': '#ecfeff',
        '--text-muted': '#99f6e4',
        '--text-dim': '#5eead4',
        '--primary': '#2dd4bf',
        '--primary-strong': '#0d9488',
        '--accent': '#a78bfa',
        '--success': '#34d399'
      },
      bgGradient: 'radial-gradient(circle at 18% 12%, rgba(45,212,191,0.24), transparent 42%), radial-gradient(circle at 84% 82%, rgba(167,139,250,0.22), transparent 42%)'
    },
    {
      id: 'sunset',
      name: 'Sunset Horizon',
      mode: 'dark',
      tag: 'Warm',
      desc: 'Twilight plum blended with coral & amber gold',
      swatches: ['#1a0e1d', '#fb7185', '#f59e0b', '#c084fc'],
      previewBg: 'linear-gradient(135deg, #f97316 0%, #e11d48 45%, #2e1065 100%)',
      vars: {
        '--bg': '#160b19',
        '--bg-elevated': 'rgba(34, 17, 38, 0.84)',
        '--bg-card': 'rgba(44, 21, 48, 0.74)',
        '--bg-hover': 'rgba(66, 30, 68, 0.88)',
        '--bg-input': 'rgba(24, 11, 28, 0.88)',
        '--border': 'rgba(251, 113, 133, 0.2)',
        '--border-strong': 'rgba(251, 146, 60, 0.48)',
        '--text': '#fff1f2',
        '--text-muted': '#fecdd3',
        '--text-dim': '#fda4af',
        '--primary': '#fb923c',
        '--primary-strong': '#ea580c',
        '--accent': '#f43f5e',
        '--success': '#34d399'
      },
      bgGradient: 'radial-gradient(circle at 15% 15%, rgba(251,146,60,0.24), transparent 40%), radial-gradient(circle at 85% 80%, rgba(244,63,94,0.24), transparent 42%)'
    },
    {
      id: 'amethyst',
      name: 'Royal Amethyst',
      mode: 'dark',
      tag: 'Luxury',
      desc: 'Velvet violet with luminous magenta & gold',
      swatches: ['#120a24', '#c084fc', '#e879f9', '#fbbf24'],
      previewBg: 'linear-gradient(135deg, #3b0764 0%, #6d28d9 50%, #db2777 100%)',
      vars: {
        '--bg': '#100820',
        '--bg-elevated': 'rgba(26, 14, 48, 0.84)',
        '--bg-card': 'rgba(36, 19, 64, 0.74)',
        '--bg-hover': 'rgba(54, 29, 92, 0.88)',
        '--bg-input': 'rgba(18, 9, 34, 0.88)',
        '--border': 'rgba(192, 132, 252, 0.2)',
        '--border-strong': 'rgba(232, 121, 249, 0.48)',
        '--text': '#faf5ff',
        '--text-muted': '#d8b4fe',
        '--text-dim': '#c084fc',
        '--primary': '#c084fc',
        '--primary-strong': '#9333ea',
        '--accent': '#e879f9',
        '--success': '#4ade80'
      },
      bgGradient: 'radial-gradient(circle at 12% 18%, rgba(192,132,252,0.25), transparent 40%), radial-gradient(circle at 88% 82%, rgba(232,121,249,0.2), transparent 40%)'
    },
    {
      id: 'cyber',
      name: 'Cyber Neon',
      mode: 'dark',
      tag: 'Bold',
      desc: 'High-energy synthwave pink & laser cyan',
      swatches: ['#09090f', '#22d3ee', '#f43f5e', '#a3e635'],
      previewBg: 'linear-gradient(135deg, #06b6d4 0%, #0f172a 48%, #f43f5e 100%)',
      vars: {
        '--bg': '#07070c',
        '--bg-elevated': 'rgba(13, 15, 28, 0.88)',
        '--bg-card': 'rgba(18, 22, 40, 0.78)',
        '--bg-hover': 'rgba(28, 34, 62, 0.92)',
        '--bg-input': 'rgba(8, 10, 20, 0.92)',
        '--border': 'rgba(34, 211, 238, 0.22)',
        '--border-strong': 'rgba(244, 63, 94, 0.55)',
        '--text': '#f8fafc',
        '--text-muted': '#a5f3fc',
        '--text-dim': '#67e8f9',
        '--primary': '#22d3ee',
        '--primary-strong': '#0891b2',
        '--accent': '#f43f5e',
        '--success': '#a3e635'
      },
      bgGradient: 'radial-gradient(circle at 10% 12%, rgba(34,211,238,0.25), transparent 38%), radial-gradient(circle at 90% 88%, rgba(244,63,94,0.25), transparent 38%)'
    },
    {
      id: 'forest',
      name: 'Forest Mist',
      mode: 'dark',
      tag: 'Calm',
      desc: 'Deep evergreen pine with fresh sage highlights',
      swatches: ['#0a1610', '#4ade80', '#2dd4bf', '#fde047'],
      previewBg: 'linear-gradient(135deg, #052e16 0%, #166534 55%, #115e59 100%)',
      vars: {
        '--bg': '#08130d',
        '--bg-elevated': 'rgba(14, 29, 21, 0.85)',
        '--bg-card': 'rgba(19, 40, 28, 0.76)',
        '--bg-hover': 'rgba(28, 56, 40, 0.9)',
        '--bg-input': 'rgba(10, 22, 15, 0.9)',
        '--border': 'rgba(74, 222, 128, 0.18)',
        '--border-strong': 'rgba(74, 222, 128, 0.45)',
        '--text': '#f0fdf4',
        '--text-muted': '#bbf7d0',
        '--text-dim': '#86efac',
        '--primary': '#4ade80',
        '--primary-strong': '#16a34a',
        '--accent': '#2dd4bf',
        '--success': '#4ade80'
      },
      bgGradient: 'radial-gradient(circle at 18% 12%, rgba(74,222,128,0.2), transparent 40%), radial-gradient(circle at 82% 84%, rgba(45,212,191,0.18), transparent 42%)'
    },
    {
      id: 'crimson',
      name: 'Crimson Eclipse',
      mode: 'dark',
      tag: 'Dynamic',
      desc: 'Volcanic charcoal with ruby red & ember glow',
      swatches: ['#14080a', '#ef4444', '#f97316', '#fca5a5'],
      previewBg: 'linear-gradient(135deg, #450a0a 0%, #b91c1c 50%, #c2410c 100%)',
      vars: {
        '--bg': '#120709',
        '--bg-elevated': 'rgba(30, 12, 16, 0.86)',
        '--bg-card': 'rgba(42, 16, 20, 0.76)',
        '--bg-hover': 'rgba(62, 24, 30, 0.9)',
        '--bg-input': 'rgba(20, 8, 10, 0.9)',
        '--border': 'rgba(248, 113, 113, 0.2)',
        '--border-strong': 'rgba(239, 68, 68, 0.5)',
        '--text': '#fef2f2',
        '--text-muted': '#fecaca',
        '--text-dim': '#f87171',
        '--primary': '#f87171',
        '--primary-strong': '#dc2626',
        '--accent': '#f97316',
        '--success': '#34d399'
      },
      bgGradient: 'radial-gradient(circle at 16% 14%, rgba(239,68,68,0.24), transparent 40%), radial-gradient(circle at 86% 82%, rgba(249,115,22,0.18), transparent 42%)'
    },
    {
      id: 'gold',
      name: 'Golden Sand',
      mode: 'dark',
      tag: 'Elegant',
      desc: 'Rich espresso bronze with warm champagne gold',
      swatches: ['#141008', '#fbbf24', '#d97706', '#fde68a'],
      previewBg: 'linear-gradient(135deg, #292524 0%, #78350f 50%, #eab308 100%)',
      vars: {
        '--bg': '#120e07',
        '--bg-elevated': 'rgba(31, 24, 13, 0.86)',
        '--bg-card': 'rgba(43, 33, 18, 0.76)',
        '--bg-hover': 'rgba(64, 48, 25, 0.9)',
        '--bg-input': 'rgba(22, 16, 8, 0.9)',
        '--border': 'rgba(251, 191, 36, 0.2)',
        '--border-strong': 'rgba(251, 191, 36, 0.5)',
        '--text': '#fffbeb',
        '--text-muted': '#fde68a',
        '--text-dim': '#fbbf24',
        '--primary': '#fbbf24',
        '--primary-strong': '#d97706',
        '--accent': '#f59e0b',
        '--success': '#4ade80'
      },
      bgGradient: 'radial-gradient(circle at 15% 15%, rgba(251,191,36,0.22), transparent 40%), radial-gradient(circle at 85% 85%, rgba(217,119,6,0.18), transparent 42%)'
    },
    {
      id: 'cloud',
      name: 'Cloud Light',
      mode: 'light',
      tag: 'Clean',
      desc: 'Airy daylight porcelain with crisp sky blue',
      swatches: ['#f1f5f9', '#0284c7', '#4f46e5', '#059669'],
      previewBg: 'linear-gradient(135deg, #e0f2fe 0%, #f8fafc 50%, #e0e7ff 100%)',
      vars: {
        '--bg': '#f1f5f9',
        '--bg-elevated': 'rgba(255, 255, 255, 0.9)',
        '--bg-card': 'rgba(255, 255, 255, 0.84)',
        '--bg-hover': 'rgba(226, 232, 240, 0.85)',
        '--bg-input': '#f8fafc',
        '--border': 'rgba(15, 23, 42, 0.12)',
        '--border-strong': 'rgba(14, 165, 233, 0.45)',
        '--text': '#0f172a',
        '--text-muted': '#475569',
        '--text-dim': '#64748b',
        '--primary': '#0284c7',
        '--primary-strong': '#0369a1',
        '--accent': '#4f46e5',
        '--success': '#059669'
      },
      bgGradient: 'radial-gradient(circle at 15% 15%, rgba(14,165,233,0.15), transparent 42%), radial-gradient(circle at 85% 82%, rgba(99,102,241,0.12), transparent 42%)'
    },
    {
      id: 'rose',
      name: 'Rose Petal',
      mode: 'light',
      tag: 'Soft',
      desc: 'Blush pastel daylight with rose & lavender',
      swatches: ['#fff1f2', '#e11d48', '#9333ea', '#059669'],
      previewBg: 'linear-gradient(135deg, #ffe4e6 0%, #fdf2f8 50%, #f3e8ff 100%)',
      vars: {
        '--bg': '#fff1f5',
        '--bg-elevated': 'rgba(255, 255, 255, 0.9)',
        '--bg-card': 'rgba(255, 255, 255, 0.82)',
        '--bg-hover': 'rgba(254, 205, 211, 0.5)',
        '--bg-input': '#fff8fa',
        '--border': 'rgba(225, 29, 72, 0.14)',
        '--border-strong': 'rgba(225, 29, 72, 0.42)',
        '--text': '#3f0d24',
        '--text-muted': '#881337',
        '--text-dim': '#be123c',
        '--primary': '#e11d48',
        '--primary-strong': '#be123c',
        '--accent': '#9333ea',
        '--success': '#059669'
      },
      bgGradient: 'radial-gradient(circle at 14% 12%, rgba(251,113,133,0.22), transparent 42%), radial-gradient(circle at 86% 84%, rgba(192,132,252,0.2), transparent 42%)'
    },
    {
      id: 'matcha',
      name: 'Matcha Breeze',
      mode: 'light',
      tag: 'Fresh',
      desc: 'Calm botanical cream with soft matcha green',
      swatches: ['#f0fdf4', '#16a34a', '#0d9488', '#65a30d'],
      previewBg: 'linear-gradient(135deg, #dcfce7 0%, #f7fee7 52%, #ccfbf1 100%)',
      vars: {
        '--bg': '#f2f9f1',
        '--bg-elevated': 'rgba(255, 255, 255, 0.9)',
        '--bg-card': 'rgba(255, 255, 255, 0.82)',
        '--bg-hover': 'rgba(187, 247, 208, 0.5)',
        '--bg-input': '#f8fcf7',
        '--border': 'rgba(22, 163, 74, 0.16)',
        '--border-strong': 'rgba(22, 163, 74, 0.45)',
        '--text': '#14331d',
        '--text-muted': '#166534',
        '--text-dim': '#15803d',
        '--primary': '#16a34a',
        '--primary-strong': '#15803d',
        '--accent': '#0d9488',
        '--success': '#059669'
      },
      bgGradient: 'radial-gradient(circle at 16% 12%, rgba(74,222,128,0.22), transparent 42%), radial-gradient(circle at 86% 85%, rgba(45,212,191,0.18), transparent 42%)'
    },
    {
      id: 'oceanglass',
      name: 'Ocean Glass',
      mode: 'light',
      tag: 'Airy',
      desc: 'Cool icy aqua daylight with cerulean sapphire',
      swatches: ['#ecfeff', '#0891b2', '#2563eb', '#0d9488'],
      previewBg: 'linear-gradient(135deg, #a5f3fc 0%, #ecfeff 50%, #bfdbfe 100%)',
      vars: {
        '--bg': '#ecfeff',
        '--bg-elevated': 'rgba(255, 255, 255, 0.88)',
        '--bg-card': 'rgba(255, 255, 255, 0.8)',
        '--bg-hover': 'rgba(165, 243, 252, 0.48)',
        '--bg-input': '#f4fdff',
        '--border': 'rgba(8, 145, 178, 0.16)',
        '--border-strong': 'rgba(8, 145, 178, 0.45)',
        '--text': '#083344',
        '--text-muted': '#155e75',
        '--text-dim': '#0e7490',
        '--primary': '#0891b2',
        '--primary-strong': '#0e7490',
        '--accent': '#2563eb',
        '--success': '#0d9488'
      },
      bgGradient: 'radial-gradient(circle at 12% 14%, rgba(34,211,238,0.24), transparent 42%), radial-gradient(circle at 88% 82%, rgba(59,130,246,0.18), transparent 42%)'
    }
  ];

  function getThemeById(id) {
    return COLOR_THEMES.find((t) => t.id === id) || COLOR_THEMES[0];
  }

  function applyThemeToDOM(ui) {
    const theme = getThemeById(ui?.themeId || (ui?.theme === 'light' ? 'cloud' : 'midnight'));
    const root = document.documentElement;
    root.setAttribute('data-theme', theme.mode);
    root.setAttribute('data-theme-id', theme.id);
    root.setAttribute('data-contrast', ui?.highContrast ? 'high' : 'normal');
    root.style.setProperty('--font-scale', String(ui?.fontScale || 1));

    // Apply palette vars (unless high contrast mode overrides)
    if (!ui?.highContrast) {
      Object.entries(theme.vars).forEach(([k, v]) => root.style.setProperty(k, v));
      if (ui?.customPrimary) {
        root.style.setProperty('--primary', ui.customPrimary);
        root.style.setProperty('--primary-strong', ui.customPrimary);
      }
      if (ui?.customAccent) {
        root.style.setProperty('--accent', ui.customAccent);
      }
      document.body.style.backgroundImage = theme.bgGradient;
    } else {
      Object.keys(theme.vars).forEach((k) => root.style.removeProperty(k));
      document.body.style.backgroundImage = 'none';
    }

    // Update browser theme-color meta tag
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', ui?.customPrimary || theme.vars['--primary-strong']);

    // Custom photo wallpaper layer
    const wp = document.getElementById('wallpaper-bg');
    if (wp) {
      if (ui?.wallpaperDataUrl) {
        const blur = Number(ui.wallpaperBlur ?? 6);
        const dim = Number(ui.wallpaperDim ?? 0.55);
        wp.style.backgroundImage = `url("${ui.wallpaperDataUrl}")`;
        wp.style.filter = `blur(${blur}px)`;
        wp.style.opacity = String(Math.max(0.1, Math.min(1, 1 - dim * 0.65)));
        wp.classList.add('active');
      } else {
        wp.style.backgroundImage = 'none';
        wp.classList.remove('active');
      }
    }

    return theme;
  }

  function compressWallpaperFile(file, maxWidth = 1440, quality = 0.78) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function matchThemeFromText(text) {
    const l = (text || '').toLowerCase();
    for (const t of COLOR_THEMES) {
      const firstWord = t.name.toLowerCase().split(' ')[0];
      if (l.includes(t.id) || l.includes(t.name.toLowerCase()) || l.includes(firstWord)) {
        return t;
      }
    }
    if (/\b(light|day|white|bright)\s*(theme|mode)?\b/.test(l)) return getThemeById('cloud');
    if (/\b(dark|night|black)\s*(theme|mode)?\b/.test(l)) return getThemeById('midnight');
    return null;
  }

  window.AssistantApp.Themes = {
    COLOR_THEMES,
    getThemeById,
    applyThemeToDOM,
    compressWallpaperFile,
    matchThemeFromText
  };
})();
