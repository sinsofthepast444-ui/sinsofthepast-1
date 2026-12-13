(() => {
  function init() {
    document.querySelectorAll('.preview-gallery').forEach(gallery => {
      const track = gallery.querySelector('.preview-track');
      const images = Array.from(track.querySelectorAll('img'));
      const prev = gallery.querySelector('[data-prev]');
      const next = gallery.querySelector('[data-next]');
      const count = gallery.querySelector('output');
      let active = 0, pending = null, timer;
      function render(index) {
        active = index;
        count.textContent = (index + 1) + ' / ' + images.length;
        prev.disabled = index === 0;
        next.disabled = index === images.length - 1;
      }
      function current() {
        const width = track.clientWidth;
        return width ? Math.max(0, Math.min(images.length - 1, Math.round(track.scrollLeft / width))) : active;
      }
      function go(index) {
        const target = Math.max(0, Math.min(images.length - 1, index));
        pending = target;
        render(target);
        track.scrollTo({left: target * track.clientWidth, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
        clearTimeout(timer);
        timer = setTimeout(() => { pending = null; render(current()); }, 700);
      }
      prev.addEventListener('click', () => go((pending ?? current()) - 1));
      next.addEventListener('click', () => go((pending ?? current()) + 1));
      track.addEventListener('scroll', () => {
        if (pending === null) render(current());
        else if (Math.abs(track.scrollLeft - pending * track.clientWidth) < 2) { pending = null; render(current()); }
      }, {passive:true});
      track.addEventListener('pointerdown', () => { pending = null; clearTimeout(timer); }, {passive:true});
      track.addEventListener('keydown', e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        go((pending ?? current()) + (e.key === 'ArrowRight' ? 1 : -1));
      });
      if (window.ResizeObserver) new ResizeObserver(() => {
        const target = pending ?? active;
        track.scrollTo({left: target * track.clientWidth, behavior:'auto'});
        pending = null; render(target);
      }).observe(track);
      render(0);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once:true});
  else init();
})();
