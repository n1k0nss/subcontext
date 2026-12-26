const CLEAR_DELAY_MS = 400;
const SEEK_GUARD_MS = 500;
const REWIND_WINDOW = 3.5;
const LIVE_BATCH = 8;
const MAX_ENTRIES = 600;

let clearTimer = null;
let pendingCue = null;
let staleText = '',
  lastRaw = '';

const lineHeld = () => hovering || tipHovered || drag || hold;

function showPendingCue() {
  current = pendingCue;
  pendingCue = null;
  renderLine();
  if (settings.autoTranslate || altShown) translateEntry(current);
}

function lineEnded(text, source) {
  if (!settings.autoPause || source === 'file' || !current || hold) return false;
  if (!video || video.paused || apEntry === current.id) return false;
  if (video.seeking || Date.now() - lastSeekAt < SEEK_GUARD_MS) return false;
  return norm(text) !== norm(current.text) && !siteSubsOff() && !navCues();
}

function clearLineSoon() {
  if (clearTimer || !current) return;
  clearTimer = setTimeout(() => {
    clearTimer = null;
    if (lineHeld()) return;
    current = null;
    renderLine();
  }, CLEAR_DELAY_MS);
}

function growsCurrent(text) {
  return (
    current === entries[entries.length - 1] &&
    !current.translation &&
    !current.loading &&
    norm(text).startsWith(norm(current.text))
  );
}

function acceptText(raw) {
  const text = (raw || '').trim();
  if (text) lastRaw = norm(text);
  return siteSubsOff() || !cueText(text) || (IS_YT && !store.key) ? '' : text;
}

function onCue(raw, source) {
  if (!settings.enabled) return;
  if (hovering && !lineEl.matches(':hover')) hovering = false;
  if (tipHovered && !wordTip.matches(':hover')) tipHovered = false;
  if (source !== 'file') lastSourceAt = Date.now();

  const text = acceptText(raw);
  if (text) {
    if (norm(text) === staleText) return;
    staleText = '';
    lastShownAt = Date.now();
    if (source !== 'file') everLive = true;
  }

  const ended = lineEnded(text, source);
  if (text) {
    clearTimeout(clearTimer);
    clearTimer = null;
    if (current && norm(current.text) === norm(text)) return;
    if (current && growsCurrent(text)) {
      current.text = text;
      updateEntry(current);
      return;
    }
  }
  if (ended) {
    apEntry = current.id;
    holdPause();
  }
  if (!text) {
    if (!ended) clearLineSoon();
    return;
  }
  if (lineHeld() && current) {
    pendingCue = addHistory(text);
    return;
  }
  current = addHistory(text);
  renderLine();
  if (settings.autoTranslate || altShown) translateEntry(current);
}

function translateShownLines() {
  if (!settings.prefetch || transcripts.length || Date.now() <= prefetchPauseUntil) return;
  const waiting = entries.slice(-10).filter((h) => !h.old && !h.translation && !skipPrefetch(h.text));
  if (waiting.length < LIVE_BATCH) return;
  const first = entries.indexOf(waiting[0]);
  const before = entries.slice(Math.max(0, first - 6), first).filter((h) => !h.old);
  batchTranslate(
    waiting.map((h) => h.text),
    before.map((h) => h.text),
  ).catch(pausePrefetch);
}

function addHistory(text) {
  const key = norm(text);
  const now = video ? video.currentTime : 0;
  const last = entries[entries.length - 1];
  if (last && norm(last.text) === key) return last;
  const seen = entries.find((h) => !h.old && Math.abs(h.t - now) < REWIND_WINDOW && norm(h.text) === key);
  if (seen) return seen;

  const entry = { id: nextId++, text, t: now };
  applyCached(entry);
  entries.push(entry);
  stat.lines++;
  const fresh = entries.length - entries.findIndex((h) => !h.old);
  if (fresh <= 3 || fresh % 10 === 0) detectSrc();
  if (entries.length > MAX_ENTRIES) entries.shift();
  appendEntry(entry);
  store.dirty();
  translateShownLines();
  return entry;
}
