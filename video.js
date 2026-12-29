// "How does it work?" explainer. Lives outside #app so screen refreshes never restart the video.
(function () {
  const close = () => {
    const box = document.getElementById('explainer');
    if (!box) return;
    box.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };

  window.openExplainer = function () {
    close();
    const box = document.createElement('div');
    box.id = 'explainer';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'סרטון הסבר');
    box.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(3,7,18,.93);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px';
    box.innerHTML = `
      <video controls autoplay playsinline poster="./media/explainer.jpg" src="./media/explainer.mp4" style="max-width:100%;max-height:calc(100dvh - 100px);aspect-ratio:9/16;border-radius:20px;background:#08141D"></video>
      <button type="button" class="rose-btn" style="min-height:44px;padding:0 28px;border-radius:12px;font-size:14px">סגור</button>`;
    box.querySelector('button').onclick = close;
    box.onclick = (e) => { if (e.target === box) close(); };
    document.addEventListener('keydown', onKey);
    document.body.appendChild(box);
  };
})();
