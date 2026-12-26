const SPOTS_KEY = 'subSpots';
const MAX_SITES = 200;
const MAX_SPOTS = 3;
const MAX_TOUCHED = 60;
const MAX_LEVELS = 6;
const LINES_TO_TRUST = 4;
const MIN_LINE_S = 0.5;
const MAX_LINE_S = 15;
const FOUND_FOR_MS = 60000;

let spots = [];
let sureSpot = false;
const banned = new Set();
const suspects = new Map();
let spotTexts = [];
let touched = new Set();

const spotSel = () => spots.join(',');
const canDetect = () => settings.genericDetect && !IS_YT && video && !decorative(video);

async function loadSpots() {
  const all = (await chrome.storage.local.get({ [SPOTS_KEY]: {} }))[SPOTS_KEY];
  spots = (all[location.hostname]?.sels || []).slice(0, MAX_SPOTS);
  if (settings.genericDetect) spots.forEach((s) => hideAtOnce.add(s));
}

async function saveSpots() {
  if (!location.hostname) return;
  const all = (await chrome.storage.local.get({ [SPOTS_KEY]: {} }))[SPOTS_KEY];
  delete all[location.hostname];
  if (spots.length) all[location.hostname] = { sels: spots, at: Date.now() };
  const kept = Object.entries(all)
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, MAX_SITES);
  await chrome.storage.local.set({ [SPOTS_KEY]: Object.fromEntries(kept) });
}

const STATE_CLASS = /(^|[-_])(is|has|active|show|shown|visible|hidden|open|fade|enter|leave)([-_]|$)/i;

function pathStep(el) {
  if (el.id && !/\d{3}/.test(el.id)) return '#' + CSS.escape(el.id);
  const classes = [...el.classList].filter((c) => !STATE_CLASS.test(c)).slice(0, 2);
  if (classes.length) return el.localName + classes.map((c) => '.' + CSS.escape(c)).join('');
  const same = el.parentElement
    ? [...el.parentElement.children].filter((x) => x.localName === el.localName)
    : [];
  return same.length > 1 ? `${el.localName}:nth-of-type(${same.indexOf(el) + 1})` : el.localName;
}

function pathOf(el) {
  let path = '';
  for (let at = el, n = 0; at && n < MAX_LEVELS; at = at.parentElement, n++) {
    path = pathStep(at) + (path ? ' > ' + path : '');
    if (el.getRootNode().querySelectorAll(path).length === 1) return path;
  }
  return '';
}

function learn(path, sure) {
  if (!path || (!sure && (sureSpot || banned.has(path)))) return;
  if (spots[0] === path && sureSpot >= sure) return;
  spots = sure ? [path] : [path, ...spots.filter((s) => s !== path)].slice(0, MAX_SPOTS);
  sureSpot = sure;
  spotTexts = [];
  suspects.clear();
  saveSpots().catch(warn);
}

function forgetSpots() {
  spots.forEach((s) => banned.add(s) && hideAtOnce.delete(s));
  spots = [];
  spotTexts = [];
  saveSpots().catch(warn);
}

const textOf = (el) => SubParsers.clean((el.innerText || el.textContent || '').trim());
const lineCount = (text) => text.split('\n').length;
const wordy = (text) => units(text).length >= (CJK.test(text) ? 5 : 3);

function fitsVideo(el, vr) {
  const r = el.getBoundingClientRect();
  const cx = (r.left + r.right) / 2,
    cy = (r.top + r.bottom) / 2;
  return (
    r.width >= 20 &&
    r.height >= 8 &&
    r.height <= vr.height * 0.3 &&
    r.width <= vr.width * 1.05 &&
    cx > vr.left &&
    cx < vr.right &&
    cy > vr.top &&
    cy < vr.bottom
  );
}

function likeSubtitlePlace(el, vr) {
  const r = el.getBoundingClientRect();
  const cy = (r.top + r.bottom) / 2 - vr.top;
  const off = Math.abs((r.left + r.right) / 2 - (vr.left + vr.right) / 2);
  return off < vr.width * 0.12 && (cy > vr.height * 0.55 || cy < vr.height * 0.2);
}

const plainBox = (el) => !isOurs(el) && !el.querySelector('video,iframe,' + INTERACTIVE);

function boxesFrom(el, vr) {
  const boxes = [];
  if (el.closest(INTERACTIVE) || el.closest(PREVIEW)) return boxes;
  for (let at = el, n = 0; at && n < MAX_LEVELS; at = at.parentElement, n++) {
    if (!fitsVideo(at, vr) || !plainBox(at)) break;
    const text = textOf(at);
    if (text.length > 250 || lineCount(text) > 4) break;
    boxes.push({ el: at, text });
  }
  return boxes;
}

function cuesNear(cues, from, to) {
  let a = 0,
    b = cues.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (cues[m].start < from) a = m + 1;
    else b = m;
  }
  const near = [];
  while (a < cues.length && cues[a].start <= to) near.push(cues[a++]);
  return near;
}

function sameAsCue(words, cueWords) {
  if (!words.length || !cueWords.length) return false;
  const own = new Set(words);
  const hit = cueWords.filter((w) => own.has(w)).length;
  return hit >= cueWords.length * 0.9 && words.length <= cueWords.length * (cueWords.length >= 3 ? 2.6 : 1);
}

function inSubtitleFile(text) {
  if (!text || !video) return false;
  const words = units(text);
  if (current && norm(current.text) === norm(text)) return true;
  const t = video.currentTime;
  return transcripts.some((file) =>
    cuesNear(file.cues, t - 12, t + 3).some((c) => sameAsCue(words, units(c.text))),
  );
}

const suspectFor = (path) => {
  let s = suspects.get(path);
  if (!s || s.seekAt !== lastSeekAt)
    suspects.set(path, (s = { seekAt: lastSeekAt, hits: new Set(), lines: [] }));
  if (suspects.size > 100) suspects.delete(suspects.keys().next().value);
  return s;
};

function rolls(before, now) {
  const old = before.split('\n').map(norm);
  return now.split('\n').some((l) => old.includes(norm(l)));
}

function behavesLikeSubtitles(s, text) {
  const key = norm(text.replace(/\d+/g, ''));
  const t = video.currentTime;
  const last = s.lines[s.lines.length - 1];
  if (last && last.key === key) return false;
  if (last && rolls(last.text, text)) {
    last.text = text;
    last.key = key;
    return false;
  }
  if (s.lines.some((l) => l.key === key)) s.repeats = true;
  if (last && (t - last.t < MIN_LINE_S || t - last.t > MAX_LINE_S)) s.lines = [];
  s.lines.push({ key, text, t });
  if (s.repeats || s.lines.length < LINES_TO_TRUST) return false;
  return s.lines.filter((l) => wordy(l.text)).length >= s.lines.length / 2;
}

function noteChanges(records) {
  if (!canDetect()) return;
  for (const r of records) {
    if (touched.size >= MAX_TOUCHED) return;
    const el = r.target.nodeType === 1 ? r.target : r.target.parentElement;
    if (el && el !== document.body && el !== document.documentElement) touched.add(el);
    for (const n of r.addedNodes) if (n.nodeType === 1 && touched.size < MAX_TOUCHED) touched.add(n);
  }
}

function findSpots() {
  const changed = touched;
  touched = new Set();
  if (!changed.size || !canDetect() || video.paused) return;
  const alreadyFound = domEls.length && Date.now() - lastShownAt < FOUND_FOR_MS;
  if (alreadyFound && (!spots.length || sureSpot || !transcripts.length)) return;
  const vr = video.getBoundingClientRect();
  const seen = new Set();
  for (const el of changed) {
    if (!el.isConnected || !fitsVideo(el, vr)) continue;
    const boxes = boxesFrom(el, vr).filter((b) => b.text && cueText(b.text));
    if (!boxes.length || el.closest(KNOWN_SEL)) continue;

    const matched = boxes.filter((b) => inSubtitleFile(b.text)).pop();
    if (matched && !seen.has(matched.el)) {
      seen.add(matched.el);
      const path = pathOf(matched.el);
      const s = suspectFor(path);
      s.hits.add(norm(matched.text));
      if (wordy(matched.text) || s.hits.size > 1) return learn(path, true);
    }
    if (matched || alreadyFound || el.closest(NOT_CUE) || Date.now() - lastSeekAt < AFTER_SEEK_MS) continue;

    const [first] = boxes;
    const row = first.el.parentElement;
    const isRow = row && [...row.children].every((x) => x.localName === first.el.localName);
    const box = boxes.filter((b) => b.text === first.text || (isRow && b.el === row)).pop();
    if (seen.has(box.el) || !visible(box.el) || !likeSubtitlePlace(box.el, vr)) continue;
    seen.add(box.el);
    const path = pathOf(box.el);
    if (path && !banned.has(path) && behavesLikeSubtitles(suspectFor(path), box.text))
      return learn(path, false);
  }
}

function checkSpot(text) {
  if (sureSpot || !spots.length || !text) return;
  if (transcripts.length && wordy(text) && inSubtitleFile(text)) return learn(spots[0], true);
  const key = norm(text.replace(/\d+/g, ''));
  if (spotTexts[spotTexts.length - 1] === key) return;
  spotTexts = [...spotTexts, key].slice(-9);
  if (spotTexts.length === 9 && new Set(spotTexts).size <= 4) forgetSpots();
}
