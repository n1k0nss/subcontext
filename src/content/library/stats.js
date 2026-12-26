const stat = { lines: 0, looks: 0, sec: 0 };

function flushStats() {
  if (!stat.lines && !stat.looks && !stat.sec) return;
  try {
    chrome.runtime.sendMessage({ type: 'stat', data: { ...stat } }).catch(() => {});
  } catch (_) {}
  stat.lines = stat.looks = stat.sec = 0;
}

function initStats() {
  setInterval(() => {
    if (video && !video.paused && !document.hidden && Date.now() - lastShownAt < 20000) stat.sec++;
  }, 1000);
  setInterval(flushStats, 30000);
  window.addEventListener('pagehide', flushStats);
}
