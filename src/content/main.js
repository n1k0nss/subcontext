(() => {
  if (window.__subctxContent) return;
  window.__subctxContent = true;

  const ready = initSettings();
  initVocabulary();
  initStats();
  initQuickTranslator();
  initPrefetch();
  initVideo();
  initFileSource();
  initAutoPause();
  initRoot();
  initKeyboard();

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'toggle-panel' && (video || entries.length)) togglePanel();
    if (msg.type === 'alt') setAlt(!!msg.on);
  });

  const start = () => {
    store.init();
    setVideo(pickVideo());
  };
  ready.then(() => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  });
})();
