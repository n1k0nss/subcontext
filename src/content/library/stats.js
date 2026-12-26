const STAT_IDLE_MS = 20000;
const STAT_FLUSH_MS = 30000;
const stat = { lines: 0, looks: 0, sec: 0 };

function flushStats() {
  if (!stat.lines && !stat.looks && !stat.sec) return;
  notify({ type: 'stat', data: { ...stat } });
  stat.lines = stat.looks = stat.sec = 0;
}

function startStats() {
  setInterval(() => {
    const watching = video && !video.paused && !document.hidden;
    if (watching && Date.now() - lastShownAt < STAT_IDLE_MS) stat.sec++;
  }, 1000);
  setInterval(flushStats, STAT_FLUSH_MS);
  window.addEventListener('pagehide', flushStats);
}
