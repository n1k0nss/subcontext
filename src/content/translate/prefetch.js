let prefetchBusy = false,
  prefetchPauseUntil = 0;

function initPrefetch() {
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
    if (siteSubsOff() || Date.now() - lastShownAt > 30000) return;
    const cues = activeCues();
    if (!cues) return;
    const t = video.currentTime;
    let idx = cues.findIndex((c) => c.end >= t);
    if (idx < 0) return;
    let first = -1;
    for (let i = idx; i < Math.min(cues.length, idx + 12); i++) {
      if (!skipPrefetch(cues[i].text)) {
        first = i;
        break;
      }
    }
    if (first < 0) return;
    const texts = [];
    for (let i = first; i < cues.length && texts.length < 25; i++) {
      const x = cues[i].text;
      if (!skipPrefetch(x) && !texts.includes(x)) texts.push(x);
    }
    prefetchBusy = true;
    batchTranslate(
      texts,
      cues.slice(Math.max(0, first - 6), first).map((c) => c.text),
    )
      .catch(() => {
        prefetchPauseUntil = Date.now() + 60000;
      })
      .finally(() => {
        prefetchBusy = false;
      });
  }, 1500);
}
