const SHORT = 5;
let tab = 'eps',
  episodes = [],
  vocab = [],
  stats = {};
let selected = null,
  rec = null,
  sub = 'idioms';

const fmtDate = (ms) =>
  new Date(ms).toLocaleString(I18N.lang, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
const query = () => $('q').value.trim().toLowerCase();
const isShort = (e) => e.count < SHORT;
const safeUrl = (u) => (/^https?:/i.test(u || '') ? u : '#');

function hl(text) {
  const q = query();
  if (!q) return esc(text);
  return String(text ?? '')
    .split(new RegExp('(' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'gi'))
    .map((x, i) => (i % 2 ? `<mark>${esc(x)}</mark>` : esc(x)))
    .join('');
}

const empty = (key) => `<div class="empty">${esc(t(key))}</div>`;

function note(text, cls) {
  $('note').textContent = text || '';
  $('note').className = 'msg ' + (cls || '');
}

async function load() {
  ({ episodes, vocab, stats } = await chrome.storage.local.get({ episodes: [], vocab: [], stats: {} }));
}

async function removeEpisodes(keys) {
  await load();
  await chrome.storage.local.set({ episodes: episodes.filter((e) => !keys.includes(e.key)) });
  await chrome.storage.local.remove(keys.map((k) => 'ep:' + k));
  await load();
  if (keys.includes(selected)) {
    selected = null;
    clearPicks();
    rec = null;
  }
}

async function allRecords(list) {
  const keys = list.map((e) => 'ep:' + e.key);
  const got = keys.length ? await chrome.storage.local.get(keys) : {};
  return keys.map((k) => got[k]).filter(Boolean);
}
