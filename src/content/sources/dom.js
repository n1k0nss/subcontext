const KNOWN = [
  '.ytp-caption-window-container',
  '.player-timedtext',
  '.atvwebplayersdk-captions-text',
  '.dss-subtitle-renderer-cue-window',
  '.hive-subtitle-renderer-line',
  '[data-testid="CueBoxContainer"]',
  '.vjs-text-track-display',
  '.jw-captions',
  '.jw-text-track-container',
  '.plyr__captions',
  '.shaka-text-container',
  '.fp-captions',
  '.mejs-captions-layer',
  '.art-subtitle',
  '.dplayer-subtitle',
  '.np-subs',
  '[id^="pjs_"][id$="_subtitle"]',
];
const GENERIC =
  '[class*="caption" i],[class*="subtitle" i],[class*="timedtext" i],[class*="cue" i],[class*="subs" i],[id*="subtitle" i],[id*="caption" i]';

function isOurs(el) {
  return el === host || (host && host.contains(el));
}

function visible(el) {
  const st = getComputedStyle(el);
  return st.display !== 'none' && st.visibility !== 'hidden';
}

const KNOWN_SEL = KNOWN.join(',');
const NOT_CUE =
  'nav,header,footer,figure,figcaption,article,button,[role="button"],[role="menu"],[role="menuitem"],[role="menuitemradio"],[role="listbox"],[role="option"],[role="dialog"],[role="tooltip"],[role="radiogroup"],[aria-haspopup],select,label,ul,ol,' +
  '[class*="menu" i],[class*="setting" i],[class*="select" i],[class*="option" i],[class*="dropdown" i],[class*="popup" i],[class*="popover" i],[class*="picker" i],[class*="switch" i],[class*="toggle" i],[class*="control" i]';
const INTERACTIVE =
  'button,input,select,textarea,a[href],li,[role="menuitem"],[role="menuitemradio"],[role="option"],[role="radio"],[role="checkbox"],[tabindex]';

function cueName(el) {
  const n = ((el.getAttribute('class') || '') + ' ' + (el.id || '')).replace(/([a-z])([A-Z])/g, '$1-$2');
  return /subtitle|timedtext/i.test(n) || /(^|[^a-z])(cues?|captions?|subs)([^a-z]|$)/i.test(n);
}

const cueText = (t) => /\p{L}/u.test(t) && !/^[\s\d:./%–-]+$/.test(t);
const decorative = (v) => (v.muted && v.loop) || (v.duration > 0 && v.duration < 20);
const generic = new WeakMap();

function readYtSubs(el) {
  const windows = [...el.querySelectorAll('.caption-window')].filter(
    (w) => !w.querySelector('svg,img,button'),
  );
  const rolling = windows.find((w) => w.classList.contains('ytp-caption-window-rollup'));
  if (rolling) {
    const lines = [...rolling.querySelectorAll('.caption-visual-line')].map((l) => l.textContent.trim());
    return { raw: lines.filter(Boolean).pop() || '', partial: true };
  }
  if (!el.querySelector('.caption-window')) return null;
  return { raw: windows.map((w) => w.innerText || w.textContent).join('\n') };
}

function shown(el, vr) {
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return false;
  return r.right >= vr.left && r.left <= vr.right && r.bottom >= vr.top && r.top <= vr.bottom;
}

function readDomSubs() {
  if (!video || (IS_YT && !store.key)) return null;
  const vr = video.getBoundingClientRect();
  const spot = canDetect() ? spotSel() : '';
  const sel = KNOWN_SEL + (canDetect() ? ',' + GENERIC : '') + (spot && ',' + spot);
  const isSpot = (el) => !!spot && el.matches(spot);
  let els;
  try {
    els = deepAll(sel);
  } catch {
    return null;
  }
  els = els.filter((el) => {
    if (isOurs(el) || el.querySelector('video')) return false;
    const known = el.matches(KNOWN_SEL);
    if (el.closest(PREVIEW)) return false;
    if (known) return shown(el, vr);
    if (isSpot(el)) return fitsVideo(el, vr) && plainBox(el);
    if (!cueName(el) || el.closest(NOT_CUE) || el.querySelector(INTERACTIVE)) return false;
    if (!shown(el, vr)) return false;
    const r = el.getBoundingClientRect();
    if (r.height > vr.height * 0.3 || r.width < 20) return false;
    const cy = (r.top + r.bottom) / 2 - vr.top;
    if (cy < vr.height * 0.45 && cy > vr.height * 0.22) return false;
    return true;
  });
  const rank = (el) => (el.matches(KNOWN_SEL) ? 2 : isSpot(el) ? 1 : 0);
  const outer = els.filter(
    (el) =>
      !els.some((o) => {
        if (o === el || (!o.contains(el) && !el.contains(o))) return false;
        return rank(o) > rank(el) || (rank(o) === rank(el) && o.contains(el));
      }),
  );
  const texts = [];
  const cueEls = [];
  let partial = false;
  for (const el of outer) {
    const known = el.matches(KNOWN_SEL);
    if (!known && !visible(el)) continue;
    const yt = IS_YT && known && readYtSubs(el);
    if (yt && yt.partial) partial = true;
    const t = SubParsers.clean((yt ? yt.raw : el.innerText || el.textContent || '').trim());
    if (isSpot(el) && !known) {
      if (lineCount(t) > 4 || t.length > 250 || (t && !cueText(t))) continue;
      checkSpot(t);
    } else if (!known) {
      if (lineCount(t) > 3 || t.length > 250 || (t && !cueText(t))) continue;
      const g = generic.get(el) || { last: null, changes: 0 };
      if (t !== g.last) {
        if (g.last !== null && video && !video.paused) g.changes++;
        g.last = t;
      }
      generic.set(el, g);
      if (g.changes < 2 && !(wordy(t) && inSubtitleFile(t))) continue;
      if (t) learn(pathOf(el), false);
    }
    cueEls.push(el);
    hideAtOnce.add(known ? KNOWN.find((s) => el.matches(s)) : pathOf(el));
    if (t && t.length <= 400 && !texts.includes(t)) texts.push(t);
  }
  return { text: texts.join('\n'), els: cueEls, partial };
}

function rollingCueFor(domText) {
  const cues = activeCues();
  if (!cues || !video || !domText) return null;
  const t = video.currentTime;
  let i = -1;
  while (i + 1 < cues.length && cues[i + 1].start <= t + 0.15) i++;
  if (i < 0) return null;
  const nearby = new Set(cues.slice(Math.max(0, i - 1), i + 2).flatMap((c) => units(c.text)));
  const words = units(domText);
  const hit = words.filter((w) => nearby.has(w)).length;
  return hit >= words.length * 0.6 ? cues[i] : null;
}

function syncedCueFor(domText) {
  const cues = activeCues();
  if (!cues || !video || !domText) return null;
  const t = video.currentTime;
  let best = null;
  for (const c of cues) {
    if (c.start <= t + 0.15 && c.end >= t - 0.05 && (!best || c.start > best.start)) best = c;
    if (c.start > t + 1) break;
  }
  if (!best) return null;
  const dw = new Set(units(domText));
  const cw = units(best.text);
  if (!cw.length) return null;
  const hit = cw.filter((w) => dw.has(w)).length / cw.length;
  return hit >= 0.6 ? best : null;
}

let domTimer = null;
let domEls = [];
let observing = false;

const observeRoot = (r) => mo.observe(r, { childList: true, subtree: true, characterData: true });

function observeDom() {
  if (observing || !document.documentElement) return;
  observing = true;
  observeRoot(document.documentElement);
  shadowRoots.forEach(observeRoot);
}

const mo = new MutationObserver((records) => {
  hideNew(records);
  noteChanges(records);
  if (domTimer || !settings.enabled) return;
  domTimer = setTimeout(() => {
    domTimer = null;
    if (!video || !video.isConnected) setVideo(pickVideo());
    ensureUi();
    findSpots();
    const r = readDomSubs();
    if (!r) return;
    domEls = r.els;
    applyHideDom();
    const cue = r.partial ? rollingCueFor(r.text) : syncedCueFor(r.text);
    if (cue) onCue(cue.text, 'dom', { start: cue.start, end: cue.auto && cue.end });
    else if (r.partial && transcripts.length && Date.now() - lastSeekAt < AFTER_SEEK_MS) return;
    else if (r.text || (current && (everLive || r.els.length))) onCue(r.text, 'dom', { partial: r.partial });
  }, 120);
});

const hiddenEls = new Set();
const hideAtOnce = new Set(IS_YT ? [] : KNOWN);

function waitsForText(el) {
  const r = el.getBoundingClientRect();
  return el.isConnected && (!r.width || !r.height || !el.textContent.trim());
}

function hideEl(el) {
  if (isOurs(el) || hiddenEls.has(el)) return;
  el.style.setProperty('opacity', '0', 'important');
  hiddenEls.add(el);
}

function hideNew(records) {
  if (!hideAtOnce.size || !settings.enabled || !settings.hideOriginal) return;
  const sel = [...hideAtOnce].filter(Boolean).join(',');
  if (!sel || !video) return;
  const found = new Set();
  for (const r of records) {
    const at = r.target.nodeType === 1 ? r.target : r.target.parentElement;
    const outer = at && at.closest(sel);
    if (outer) found.add(outer);
    for (const n of r.addedNodes)
      if (n.nodeType === 1) n.querySelectorAll(sel).forEach((el) => found.add(el));
    for (const n of r.addedNodes) if (n.nodeType === 1 && n.matches(sel)) found.add(n);
  }
  if (!found.size) return;
  const vr = video.getBoundingClientRect();
  for (const el of found)
    if (el.matches(KNOWN_SEL) ? shown(el, vr) : fitsVideo(el, vr) && plainBox(el)) hideEl(el);
}

function applyHideDom() {
  const hide = settings.enabled && settings.hideOriginal;
  const want = new Set(hide ? domEls : []);
  for (const el of hiddenEls)
    if (!want.has(el) && !(hide && waitsForText(el))) {
      el.style.removeProperty('opacity');
      hiddenEls.delete(el);
    }
  want.forEach(hideEl);
}
