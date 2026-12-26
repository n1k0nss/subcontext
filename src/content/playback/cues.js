const CLEAR_DELAY_MS = 600;
const SHORT_GAP_S = 1.2;
const REWIND_WINDOW = 3.5;
const SAME_LINE_WINDOW = 15;
const FLASH_MS = 500;
const AFTER_SEEK_MS = 1500;
const GROW_DELAY_MS = 600;
const LIVE_BATCH = 8;
const MAX_ENTRIES = 1000;

let clearTimer = null;
let growTimer = null;
let pendingCue = null;
let staleText = '',
  lastRaw = '';

const lineHeld = () => drag || ((hovering || tipHovered) && !resumedByHand);
const startsWithLine = (text, start) => (norm(text) + ' ').startsWith(norm(start) + ' ');

function translateCurrent(partial) {
  clearTimeout(growTimer);
  if (!settings.autoTranslate && !altShown) return;
  const entry = current;
  if (!partial) {
    translateEntry(entry);
    return;
  }
  growTimer = setTimeout(() => entry === current && translateEntry(entry), GROW_DELAY_MS);
}

function showEntry(entry, partial) {
  if (current && current !== entry) dropFlash(current);
  current = entry;
  current.shownAt = Date.now();
  renderLine();
  translateCurrent(partial);
}

function showPendingCue() {
  const entry = pendingCue;
  pendingCue = null;
  if (entry) showEntry(entry);
}

function dropFlash(entry) {
  if (!entry.afterSeek || entry.explanation || entry.explaining) return;
  if (Date.now() - entry.shownAt >= FLASH_MS) {
    entry.afterSeek = false;
    return;
  }
  removeEntry(entry);
  stat.lines--;
}

function clearDelay() {
  const t = video ? video.currentTime : 0;
  const next = video && !video.paused && cuesNear(activeCues() || [], t - 0.3, t + SHORT_GAP_S)[0];
  return next ? Math.max(CLEAR_DELAY_MS, (next.start - t) * 1000 + 400) : CLEAR_DELAY_MS;
}

function clearLineSoon() {
  if (clearTimer || !current) return;
  clearTimer = setTimeout(() => {
    clearTimer = null;
    if (lineHeld()) return;
    current = null;
    renderLine();
  }, clearDelay());
}

function growCurrent(text, partial) {
  if (current.old || !startsWithLine(text, current.text)) return false;
  if (!partial && (current.translation || current.loading)) return false;
  current.text = text;
  current.translation = '';
  current.quick = '';
  current.error = '';
  updateEntry(current);
  translateCurrent(partial);
  return true;
}

function acceptText(raw) {
  const text = (raw || '').trim();
  if (text) lastRaw = norm(text);
  return siteSubsOff() || !cueText(text) || (IS_YT && !store.key) ? '' : text;
}

function onCue(raw, source, { start, end, partial = false } = {}) {
  if (!settings.enabled) return;
  if (hovering && !lineEl.matches(':hover')) hovering = false;
  if (tipHovered && !wordTip.matches(':hover')) tipHovered = false;
  if (source !== 'file') lastSourceAt = Date.now();

  const text = acceptText(raw);
  if (!text) {
    clearLineSoon();
    return;
  }
  if (norm(text) === staleText) return;
  staleText = '';
  lastShownAt = Date.now();
  if (source !== 'file') everLive = true;
  clearTimeout(clearTimer);
  clearTimer = null;

  if (current) {
    const same = norm(current.text) === norm(text) || (partial && startsWithLine(current.text, text));
    if (same) {
      pendingCue = null;
      return;
    }
    if (growCurrent(text, partial)) return;
  }
  const entry = addHistory(text, start, partial);
  if (end) dropPieces(entry, start, end);
  if (current && lineHeld()) pendingCue = entry;
  else showEntry(entry, partial);
}

function translateShownLines(entry, partial) {
  if (!settings.prefetch || transcripts.length || Date.now() <= prefetchPauseUntil) return;
  const end = entries.indexOf(entry) + (partial ? 0 : 1);
  const waiting = entries
    .slice(Math.max(0, end - 10), end)
    .filter((h) => !h.old && !h.translation && !skipPrefetch(h.text));
  if (waiting.length < LIVE_BATCH) return;
  const first = entries.indexOf(waiting[0]);
  const before = entries.slice(Math.max(0, first - 6), first).filter((h) => !h.old);
  batchTranslate(
    waiting.map((h) => h.text),
    before.map((h) => h.text),
  ).catch(pausePrefetch);
}

function placeFor(time) {
  let i = entries.length;
  while (i > 0 && entries[i - 1].t > time) i--;
  return i;
}

function findKnown(text, now, partial) {
  const key = norm(text);
  const same = (h) => norm(h.text) === key || (partial && startsWithLine(h.text, text));
  const before = entries[placeFor(now + 0.3) - 1];
  if (before && now - before.t < SAME_LINE_WINDOW && same(before)) return before;
  return entries.find((h) => Math.abs(h.t - now) < REWIND_WINDOW && same(h));
}

function reviveEntry(entry) {
  if (!entry.old) return entry;
  entry.old = false;
  if (entry.foreign) {
    entry.translation = '';
    entry.notes = [];
    entry.hard = [];
  }
  applyCached(entry);
  updateEntry(entry);
  stat.lines++;
  store.dirty();
  return entry;
}

function removeEntry(entry) {
  const i = entries.indexOf(entry);
  if (i >= 0) entries.splice(i, 1);
  removeEntryView(entry);
}

function dropPieces(entry, start, end) {
  const words = new Set(units(entry.text));
  for (const h of entries.filter((x) => x !== entry && x.t >= start - 1 && x.t < end)) {
    const own = units(h.text);
    const hit = own.filter((w) => words.has(w)).length;
    if (own.length < words.size && hit >= own.length * 0.5 && !h.explanation) removeEntry(h);
  }
}

function trimHistory(entry) {
  if (entries.length <= MAX_ENTRIES) return;
  removeEntry(
    entries.find((h) => h.old) || (entries[0] === entry ? entries[entries.length - 1] : entries[0]),
  );
}

function addHistory(text, start, partial) {
  const now = start ?? (video ? video.currentTime : 0);
  const known = findKnown(text, now, partial);
  if (known) return reviveEntry(known);

  const entry = { id: nextId++, text, t: now, afterSeek: Date.now() - lastSeekAt < AFTER_SEEK_MS };
  applyCached(entry);
  entries.splice(placeFor(now), 0, entry);
  stat.lines++;
  const fresh = entries.filter((h) => !h.old).length;
  if (fresh <= 3 || fresh % 10 === 0) detectSrc();
  trimHistory(entry);
  addEntryView(entry);
  store.dirty();
  translateShownLines(entry, partial);
  return entry;
}
