// year
document.addEventListener('DOMContentLoaded', () => {
  const y = document.getElementById('y');
  if (y) y.textContent = new Date().getFullYear();
});

// fancy cursor
const cr = document.createElement('div');
const cd = document.createElement('div');
cr.className = 'cursor';
cd.className = 'cursor dot';
cr.style.pointerEvents = cd.style.pointerEvents = 'none';
document.body.append(cr, cd);

window.addEventListener('mousemove', (e) => {
  cr.style.left = cd.style.left = e.clientX + 'px';
  cr.style.top = cd.style.top = e.clientY + 'px';
});

document.querySelectorAll('a,.btn,.card').forEach((el) => {
  el.addEventListener('mouseenter', () => {
    cr.style.width = '34px';
    cr.style.height = '34px';
  });
  el.addEventListener('mouseleave', () => {
    cr.style.width = '18px';
    cr.style.height = '18px';
  });
});

// tilt
document.querySelectorAll('.tilt').forEach((card) => {
  card.addEventListener('mousemove', (e) => {
    const r = card.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const rx = ((y / r.height) - 0.5) * 6;
    const ry = ((x / r.width) - 0.5) * 8;
    card.style.transform = `perspective(800px) rotateX(${-rx}deg) rotateY(${ry}deg)`;
  });
  card.addEventListener('mouseleave', () => {
    card.style.transform = 'none';
  });
});

// active nav link
const path = location.pathname.split('/').pop() || 'index.html';
document.querySelectorAll('.nav a').forEach((a) => {
  const href = a.getAttribute('href');
  if ((path === 'index.html' && href === '#') || href === path) a.classList.add('active');
});

// ---- Simple cart helpers (localStorage) ----
window.updateBadge = function () {
  const el = document.getElementById('cartCount');
  if (!el) return;
  const cart = JSON.parse(localStorage.getItem('stp_cart') || '[]');
  const count = cart.reduce((n, i) => n + i.qty, 0);
  el.textContent = count ? `(${count})` : '';
};

window.addToCart = function (item) {
  const cart = JSON.parse(localStorage.getItem('stp_cart') || '[]');
  const idx = cart.findIndex((i) => i.id === item.id);
  if (idx >= 0) cart[idx].qty += item.qty || 1;
  else cart.push({ id: item.id, name: item.name, price: +item.price, img: item.img || '', qty: item.qty || 1 });
  localStorage.setItem('stp_cart', JSON.stringify(cart));
  updateBadge();
};

// Auto-bind any "Add to Bag" buttons on the page
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.add-to-cart');
  if (!btn) return;
  const data = {
    id: btn.dataset.id,
    name: btn.dataset.name,
    price: parseFloat(btn.dataset.price || '0'),
    img: btn.dataset.img || '',
    qty: parseInt(btn.dataset.qty || '1', 10)
  };
  addToCart(data);
  btn.textContent = 'Added!';
  setTimeout(() => {
    btn.textContent = 'Add to Bag';
  }, 900);
});

document.addEventListener('DOMContentLoaded', updateBadge);

// ===== Global Music Controller =====
// Per-tab playback position survives full page navigation. No SPA interception.
(function () {
  if (window.__stpMusicInit) return;
  window.__stpMusicInit = true;
  const TRACK = new URL('assets/999wrld_Master.m4a', document.baseURI).href;
  const PREF = 'stp_music_on';
  const TIME = 'stp_music_position_v2';
  const VOLUME = 0.12;
  let preference, pendingStart = null, waiting = false, leaving = false;
  let restoreAt = readPosition(), restored = false, lastSaved = -1;
  const audio = new Audio(TRACK);
  audio.loop = true;
  audio.preload = 'auto';
  // Some mobile browsers ignore media-element volume. Route those through
  // Web Audio when available; otherwise stay silent rather than play loudly.
  audio.volume = VOLUME;
  const needsGain = Math.abs(audio.volume - VOLUME) > 0.02;
  let context, gain, source;
  if (needsGain) audio.muted = true;

  function getPreference() {
    if (preference !== undefined) return preference;
    try { return localStorage.getItem(PREF); } catch (_) { return null; }
  }
  function setPreference(value) {
    preference = value;
    try { localStorage.setItem(PREF, value); } catch (_) {}
  }
  function readPosition() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(TIME) || 'null');
      return saved && Number.isFinite(saved.time) && saved.time >= 0 ? saved.time : 0;
    } catch (_) { return 0; }
  }
  function savePosition(force = false) {
    if (!restored || audio.readyState === 0 || !Number.isFinite(audio.currentTime)) return;
    if (!force && Math.floor(audio.currentTime) === lastSaved) return;
    lastSaved = Math.floor(audio.currentTime);
    try { sessionStorage.setItem(TIME, JSON.stringify({time:audio.currentTime})); } catch (_) {}
  }
  function restorePosition() {
    if (restored || audio.readyState === 0) return;
    try {
      if (restoreAt > 0) audio.currentTime = Number.isFinite(audio.duration) && audio.duration > 0 ? restoreAt % audio.duration : restoreAt;
      restored = true;
    } catch (_) {}
  }
  audio.addEventListener('loadedmetadata', restorePosition);
  audio.addEventListener('timeupdate', () => savePosition());
  audio.addEventListener('pause', () => { if (!leaving) savePosition(true); syncButtons(); });
  audio.addEventListener('playing', syncButtons);
  audio.addEventListener('error', syncButtons);
  window.addEventListener('pagehide', () => {
    savePosition(true);
    leaving = true;
    audio.pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && !leaving) savePosition(true);
  });
  window.addEventListener('pageshow', e => {
    if (!e.persisted) return;
    leaving = false; restoreAt = readPosition(); restored = false;
    restorePosition();
    if (getPreference() !== '0') start();
    syncButtons();
  });

  function syncButtons() {
    const playing = !audio.paused && getPreference() !== '0' && !audio.muted;
    document.querySelectorAll('#musicToggle').forEach(btn => {
      btn.textContent = playing ? 'Mute' : 'Play music';
      btn.setAttribute('aria-pressed', String(playing));
      btn.setAttribute('aria-label', playing ? 'Mute site music' : 'Play quiet site music');
    });
  }
  function ensureButton() {
    const host = document.querySelector('.header-right') || document.querySelector('.header-meta');
    let btn = document.getElementById('musicToggle');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.id = 'musicToggle'; btn.className = 'music-toggle';
      btn.addEventListener('click', () => {
        if (!audio.paused && !audio.muted && getPreference() !== '0') {
          setPreference('0'); savePosition(true); audio.pause();
          disarm();
        } else { setPreference('1'); start(); }
        syncButtons();
      });
    }
    if (host) {
      if (btn.parentNode !== host) host.prepend(btn);
      btn.removeAttribute('style');
    } else if (!btn.isConnected) {
      Object.assign(btn.style,{position:'fixed',top:'12px',right:'12px',zIndex:'1001',background:'#101219',color:'#ddd',border:'1px solid #555',borderRadius:'5px',padding:'10px',font:'inherit',fontSize:'10px'});
      document.body.appendChild(btn);
    }
    syncButtons();
  }
  function disarm() {
    waiting = false;
    document.removeEventListener('pointerdown', onGesture);
    document.removeEventListener('keydown', onGesture);
  }
  function arm() {
    if (waiting || getPreference() === '0' || leaving) return;
    waiting = true;
    document.addEventListener('pointerdown', onGesture);
    document.addEventListener('keydown', onGesture);
  }
  function onGesture(e) {
    if (e.target.closest?.('#musicToggle,input,textarea,select,[contenteditable]')) return;
    disarm(); start();
  }
  async function prepareGain() {
    if (!needsGain) return true;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      if (!context) {
        context = new AudioCtx();
        source = context.createMediaElementSource(audio);
        gain = context.createGain();
        gain.gain.value = VOLUME;
        source.connect(gain); gain.connect(context.destination);
      }
      if (context.state !== 'running') await context.resume();
      if (context.state !== 'running') return false;
      audio.muted = false;
      return true;
    } catch (_) { return false; }
  }
  function start() {
    if (getPreference() === '0' || leaving) { syncButtons(); return Promise.resolve(false); }
    if (pendingStart) return pendingStart;
    // Do not begin at zero while metadata is loading a saved position.
    if (restoreAt > 0 && audio.readyState === 0) {
      audio.addEventListener('loadedmetadata', () => start(), {once:true});
      arm(); return Promise.resolve(false);
    }
    restorePosition();
    pendingStart = (async () => {
      try {
        if (needsGain && !(await prepareGain())) { arm(); return false; }
        await audio.play();
        if (leaving || getPreference() === '0') { audio.pause(); return false; }
        disarm(); syncButtons(); return true;
      } catch (_) { arm(); syncButtons(); return false; }
    })().finally(() => { pendingStart = null; });
    return pendingStart;
  }
  function boot() {
    ensureButton();
    if (getPreference() !== '0') start();
    // Some pages insert their shared header asynchronously without emitting an event.
    if (window.MutationObserver) {
      const observer = new MutationObserver(() => {
        const host = document.querySelector('.header-right') || document.querySelector('.header-meta');
        const btn = document.getElementById('musicToggle');
        if (host && btn?.parentNode !== host) ensureButton();
      });
      observer.observe(document.body,{childList:true,subtree:true});
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, {once:true});
  else boot();
  window.addEventListener('stp:header:ready', ensureButton);
  document.addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'm' || e.target.closest?.('input,textarea,[contenteditable]')) return;
    document.getElementById('musicToggle')?.click();
  });
  window.STPMusic = {audio,start,syncButtons};
})();
