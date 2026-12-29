// Parallax on scroll and magnetic main buttons. Skipped when the device asks for less motion.
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let queued = false;
  window.addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      document.documentElement.style.setProperty('--sy', Math.min(window.scrollY, 1500));
    });
  }, { passive: true });

  let held = null;
  const release = () => {
    if (!held) return;
    held.style.removeProperty('--mx');
    held.style.removeProperty('--my');
    held = null;
  };
  const pull = (e) => {
    const btn = e.target.closest && e.target.closest('.rose-btn');
    if (btn !== held) release();
    if (!btn || btn.disabled) return;
    held = btn;
    const r = btn.getBoundingClientRect();
    // at most a few pixels, so the button never slips from under the finger
    const lean = (offset, size) => Math.max(-6, Math.min(6, (offset / size) * 12));
    btn.style.setProperty('--mx', lean(e.clientX - (r.left + r.width / 2), r.width) + 'px');
    btn.style.setProperty('--my', lean(e.clientY - (r.top + r.height / 2), r.height) + 'px');
  };
  document.addEventListener('pointermove', pull, { passive: true });
  document.addEventListener('pointerdown', pull, { passive: true });
  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
})();
