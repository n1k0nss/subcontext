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
];
const GENERIC =
  '[class*="caption" i],[class*="subtitle" i],[class*="timedtext" i],[class*="cue" i],[id*="subtitle" i],[id*="caption" i]';

function isOurs(el) {
  return el === host || (host && host.contains(el));
}

function visible(el) {
  const st = getComputedStyle(el);
  return st.display !== 'none' && st.visibility !== 'hidden';
}

const KNOWN_SEL = KNOWN.join(',');
const NOT_CUE =
  'nav,header,footer,figure,figcaption,article,button,[role="button"],[role="menu"],[role="menuitem"],[role="menuitemradio"],[role="listbox"],[role="option"],[role="dialog"],[role="tooltip"],[role="radiogroup"],[aria-haspopup],select,label,nav,ul,ol,' +
  '[class*="menu" i],[class*="setting" i],[class*="select" i],[class*="option" i],[class*="dropdown" i],[class*="popup" i],[class*="popover" i],[class*="picker" i],[class*="switch" i],[class*="toggle" i],[class*="control" i]';
const INTERACTIVE =
  'button,input,select,textarea,a[href],li,[role="menuitem"],[role="menuitemradio"],[role="option"],[role="radio"],[role="checkbox"],[tabindex]';

function cueName(el) {
  const n = ((el.getAttribute('class') || '') + ' ' + (el.id || '')).replace(/([a-z])([A-Z])/g, '$1-$2');
  return /subtitle|timedtext/i.test(n) || /(^|[^a-z])(cues?|captions?)([^a-z]|$)/i.test(n);
}

const cueText = (t) => /\p{L}/u.test(t) && !/^[\s\d:./%–-]+$/.test(t);
const decorative = (v) => (v.muted && v.loop) || (v.duration > 0 && v.duration < 20);
const generic = new WeakMap();

function readDomSubs() {
  if (!video || (IS_YT && !store.key)) return null;
  const vr = video.getBoundingClientRect();
  const sel = KNOWN_SEL + (settings.genericDetect && !IS_YT && !decorative(video) ? ',' + GENERIC : '');
  let els;
  try {
    els = [...document.querySelectorAll(sel)];
  } catch {
    return null;
  }
  els = els.filter((el) => {
    if (isOurs(el) || el.querySelector('video')) return false;
    const known = el.matches(KNOWN_SEL);
    if (el.closest(PREVIEW)) return false;
    if (!known && (!cueName(el) || el.closest(NOT_CUE) || el.querySelector(INTERACTIVE))) return false;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return false;
    if (r.right < vr.left || r.left > vr.right || r.bottom < vr.top || r.top > vr.bottom) return false;
    if (known) return true;
    if (r.height > vr.height * 0.3 || r.width < 20) return false;
    const cy = (r.top + r.bottom) / 2 - vr.top;
    if (cy < vr.height * 0.45 && cy > vr.height * 0.22) return false;
    return true;
  });
  const outer = els.filter((el) => !els.some((o) => o !== el && o.contains(el)));
  const texts = [];
  const cueEls = [];
  for (const el of outer) {
    const known = el.matches(KNOWN_SEL);
    if (!known && !visible(el)) continue;
    const t = SubParsers.clean((el.innerText || el.textContent || '').trim());
    if (!known) {
      if (t.split('\n').length > 3 || t.length > 250 || (t && !cueText(t))) continue;
      const g = generic.get(el) || { last: null, changes: 0 };
      if (t !== g.last) {
        if (g.last !== null && video && !video.paused) g.changes++;
        g.last = t;
      }
      generic.set(el, g);
      if (g.changes < 2) continue;
    }
    cueEls.push(el);
    if (t && t.length <= 400 && !texts.includes(t)) texts.push(t);
  }
  return { text: texts.join('\n'), els: cueEls };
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
  return hit >= 0.6 ? best.text : null;
}

let domTimer = null;
let domEls = [];
let observing = false;

function observeDom() {
  if (observing || !document.documentElement) return;
  observing = true;
  mo.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
}

const mo = new MutationObserver(() => {
  if (domTimer || !settings.enabled) return;
  domTimer = setTimeout(() => {
    domTimer = null;
    if (!video || !video.isConnected) setVideo(pickVideo());
    const r = readDomSubs();
    if (!r) return;
    domEls = r.els;
    applyHideDom();
    const text = (r.text && syncedCueFor(r.text)) || r.text;
    if (text || current) onCue(text, 'dom');
  }, 120);
});

const hiddenEls = new Set();

function applyHideDom() {
  const want = settings.enabled && settings.hideOriginal ? new Set(domEls) : new Set();
  for (const el of hiddenEls)
    if (!want.has(el)) {
      el.style.removeProperty('opacity');
      hiddenEls.delete(el);
    }
  for (const el of want)
    if (!hiddenEls.has(el)) {
      el.style.setProperty('opacity', '0', 'important');
      hiddenEls.add(el);
    }
}
