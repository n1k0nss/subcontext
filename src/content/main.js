(() => {
  if (window.__subctxContent) return;
  window.__subctxContent = true;

  initSettings();
  initVocabulary();
  initQuickTranslator();
  initVideo();
  initFileSource();
  initRoot();
  initKeyboard();

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'toggle-panel' && (video || entries.length)) togglePanel();
    if (msg.type === 'alt') setAlt(!!msg.on);
  });

  const start = () => {
    scanShadow();
    setVideo(pickVideo());
  };
  Promise.all([settingsReady, loadSpots()])
    .catch(warn)
    .then(() => {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
      else start();
    });
})();
