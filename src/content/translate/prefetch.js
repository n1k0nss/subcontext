const PREFETCH_AHEAD = 12;
const PREFETCH_BATCH = 25;
const PREFETCH_IDLE_MS = 30000;
const PREFETCH_PAUSE_MS = 60000;
let prefetchBusy = false,
  prefetchPauseUntil = 0;

function pausePrefetch() {
  prefetchPauseUntil = Date.now() + PREFETCH_PAUSE_MS;
}

function startPrefetch() {
  setInterval(() => {
    if (
      !settings.enabled ||
      !settings.prefetch ||
      !video ||
      prefetchBusy ||
      Date.now() < prefetchPauseUntil ||
      document.hidden
    )
      return;
    if (siteSubsOff() || Date.now() - lastShownAt > PREFETCH_IDLE_MS) return;
    const cues = activeCues();
    if (!cues) return;
    const t = video.currentTime;
    const idx = cues.findIndex((c) => c.end >= t);
    if (idx < 0) return;
    let first = -1;
    for (let i = idx; i < Math.min(cues.length, idx + PREFETCH_AHEAD); i++) {
      if (!skipPrefetch(cues[i].text)) {
        first = i;
        break;
      }
    }
    if (first < 0) return;
    const texts = [];
    for (let i = first; i < cues.length && texts.length < PREFETCH_BATCH; i++) {
      const x = cues[i].text;
      if (!skipPrefetch(x) && !texts.includes(x)) texts.push(x);
    }
    prefetchBusy = true;
    batchTranslate(
      texts,
      cues.slice(Math.max(0, first - 6), first).map((c) => c.text),
    )
      .catch(pausePrefetch)
      .finally(() => {
        prefetchBusy = false;
      });
  }, 1500);
}
