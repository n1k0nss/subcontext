let clearTimer = null;

function onCue(text, source) {
  if (!settings.enabled) return;
  if (hovering && lineEl && !lineEl.matches(':hover')) {
    hovering = false;
  }
  if (source !== 'file') lastSourceAt = Date.now();
  text = (text || '').trim();
  if (text) lastRaw = norm(text);
  if (text && (siteSubsOff() || !cueText(text) || (IS_YT && !store.key))) text = '';
  if (text && staleText) {
    if (norm(text) === staleText) return;
    staleText = '';
  }
  if (text && source !== 'file') everLive = true;
  if (text) lastShownAt = Date.now();
  const ended =
    settings.autoPause &&
    current &&
    !hold &&
    source !== 'file' &&
    apEntry !== current.id &&
    video &&
    !video.paused &&
    !hovering &&
    !drag &&
    norm(text) !== norm(current.text) &&
    !siteSubsOff() &&
    !navCues();
  if (!text) {
    if (ended) {
      apEntry = current.id;
      holdPause();
      return;
    }
    if (!clearTimer && current)
      clearTimer = setTimeout(() => {
        clearTimer = null;
        if (!hovering && !drag && !hold) {
          current = null;
          renderLine();
        }
      }, 400);
    return;
  }
  clearTimeout(clearTimer);
  clearTimer = null;
  if (current && norm(current.text) === norm(text)) return;
  if (
    current &&
    norm(text).startsWith(norm(current.text)) &&
    current === entries[entries.length - 1] &&
    !current.translation &&
    !current.loading
  ) {
    current.text = text;
    updateEntry(current);
    renderLine();
    return;
  }
  if (ended) {
    apEntry = current.id;
    holdPause();
  }
  if ((hovering || drag || hold) && current) {
    pendingCue = addHistory(text);
    return;
  }
  current = addHistory(text);
  renderLine();
  if (settings.autoTranslate || altShown) translateEntry(current).then(() => current && renderLine());
}

let pendingCue = null;
let staleText = '',
  lastRaw = '';

function addHistory(text) {
  const last = entries[entries.length - 1];
  if (last && norm(last.text) === norm(text)) return last;
  const now = video ? video.currentTime : 0;
  const again = entries.find((h) => !h.old && Math.abs(h.t - now) < 3.5 && norm(h.text) === norm(text));
  if (again) return again;
  const entry = { id: nextId++, text, t: video ? video.currentTime : 0 };
  applyCached(entry);
  entries.push(entry);
  stat.lines++;
  const n = entries.length - entries.findIndex((h) => !h.old);
  if (n <= 3 || n % 10 === 0) detectSrc();
  if (entries.length > 600) entries.shift();
  appendEntry(entry);
  store.dirty();
  if (settings.prefetch && !transcripts.length && Date.now() > prefetchPauseUntil) {
    const pend = entries.slice(-10).filter((h) => !h.old && !h.translation && !skipPrefetch(h.text));
    if (pend.length >= 8) {
      const i0 = entries.indexOf(pend[0]);
      batchTranslate(
        pend.map((h) => h.text),
        entries
          .slice(Math.max(0, i0 - 6), i0)
          .filter((h) => !h.old)
          .map((h) => h.text),
      ).catch(() => {
        prefetchPauseUntil = Date.now() + 60000;
      });
    }
  }
  return entry;
}
