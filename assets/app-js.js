// ========== Swup (mini SPA) + Mobile-safe music ==========
(function () {
  'use strict';
  if (window.__stpAppInit) return;
  window.__stpAppInit = true;

  const ready = (fn) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else { fn(); }
  };
  const memory = new Map();
  const read = (key) => {
    if (memory.has(key)) return memory.get(key);
    try { return localStorage.getItem(key); } catch (_) { return null; }
  };
  const write = (key, value) => {
    memory.set(key, value);
    try { localStorage.setItem(key, value); } catch (_) {}
  };

  // Keep normal navigation on pages that do not provide the SPA container.
  // The cover and home must always load as complete documents.
  function fullPage(url) {
    try {
      const path = new URL(url, document.baseURI).pathname.toLowerCase();
      return path.endsWith('/') || /\/(index|home)\.html$/.test(path);
    } catch (_) { return true; }
  }
  ready(() => {
    if (window.__swupInit || !document.querySelector('#page') || fullPage(location.href)) return;
    window.__swupInit = true;
    function initSwup() {
      if (window.__swup || !document.querySelector('#page') || typeof window.Swup !== 'function') return;
      try {
        window.__swup = new window.Swup({
          containers: ['#page'],
          linkSelector: 'a[href]:not([target="_blank"]):not([download]):not([data-no-swup])',
          ignoreVisit: (url, { el } = {}) => fullPage(url) || !!el?.closest('[data-no-swup]'),
          animateHistoryBrowsing: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          timeout: 8000
        });
        window.__swup.hooks.on('page:view', () => {
          window.scrollTo({ top: 0, behavior: 'instant' });
        });
      } catch (error) { console.warn('[Swup] Initialization failed:', error); }
    }
    if (window.Swup) { initSwup(); return; }
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/swup@4';
    script.async = true;
    script.onload = initSwup;
    script.onerror = () => console.warn('[Swup] Unavailable; using normal navigation.');
    document.head.appendChild(script);
  });

  // Music is optional: storage, playback or loading failures never block entry.
  if (window.__stpMusicInit) return;
  window.__stpMusicInit = true;
  const PREF_KEY = 'stp_music_on';
  const TIME_KEY = 'stp_music_time';
  ready(() => {
    const audio = document.createElement('audio');
    audio.id = 'stp-audio';
    audio.src = new URL('assets/999wrld_Master.m4a', document.baseURI).href;
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 0.6;
    audio.style.display = 'none';
    document.body.appendChild(audio);

    const saved = Number.parseFloat(read(TIME_KEY) || '0');
    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(saved) && saved > 0 && (!Number.isFinite(audio.duration) || saved < audio.duration - 1)) {
        try { audio.currentTime = saved; } catch (_) {}
      }
    }, { once: true });
    let last = -1;
    const rememberTime = () => {
      if (!Number.isFinite(audio.currentTime)) return;
      const time = Math.floor(audio.currentTime);
      if (time !== last) { last = time; write(TIME_KEY, String(time)); }
    };
    audio.addEventListener('timeupdate', rememberTime);
    window.addEventListener('pagehide', rememberTime);
    audio.addEventListener('error', () => console.warn('[Music] Failed to load:', audio.src));

    let btn = document.getElementById('musicToggle');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'musicToggle';
      Object.assign(btn.style, {
        position:'fixed', top:'12px', right:'12px', zIndex:'9999',
        background:'#0f1117', color:'#fff', padding:'8px 12px',
        border:'0', borderRadius:'999px', fontSize:'12px', cursor:'pointer',
        boxShadow:'0 6px 16px rgba(0,0,0,.35)'
      });
      document.body.appendChild(btn);
    }
    btn.setAttribute('data-no-swup', '');
    btn.setAttribute('aria-label', 'Toggle background music');
    const wantsMusic = () => read(PREF_KEY) !== '0';
    const updateToggle = () => {
      btn.textContent = wantsMusic() ? 'Mute' : 'Unmute';
      btn.setAttribute('aria-pressed', String(!wantsMusic()));
    };
    updateToggle();
    let pending = null;
    function playUnlocked() {
      if (!wantsMusic()) return Promise.resolve(false);
      if (pending) return pending;
      // Call play synchronously within the user gesture; do not await it for navigation.
      try {
        pending = Promise.resolve(audio.play()).then(() => {
          if (!wantsMusic()) { audio.pause(); return false; }
          return true;
        }).catch(() => false).finally(() => { pending = null; });
        return pending;
      } catch (_) { return Promise.resolve(false); }
    }
    function startOnGesture(event) {
      if (event.target?.closest?.('#musicToggle')) return;
      if (event.type === 'keydown' && (event.key.toLowerCase() === 'm' || event.repeat || event.ctrlKey || event.altKey || event.metaKey)) return;
      if (wantsMusic() && audio.paused) void playUnlocked();
    }
    document.addEventListener('pointerdown', startOnGesture);
    document.addEventListener('keydown', startOnGesture);
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      if (wantsMusic()) { write(PREF_KEY, '0'); audio.pause(); }
      else { write(PREF_KEY, '1'); void playUnlocked(); }
      updateToggle();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key.toLowerCase() !== 'm' || event.repeat || event.ctrlKey || event.altKey || event.metaKey ||
          event.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      btn.click();
    });
    window.STPMusic = { audio, play: playUnlocked, pause: () => audio.pause() };
    // Autoplay may be blocked after a full page load; gestures above retry it.
    if (wantsMusic()) void playUnlocked();
  });
})();
