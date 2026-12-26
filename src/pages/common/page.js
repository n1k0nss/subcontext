const $ = (id) => document.getElementById(id);

const syncGet = () => chrome.storage.sync.get(SUBCTX_DEFAULTS);
const syncSet = (o) => chrome.storage.sync.set(o);
const send = (m) => chrome.runtime.sendMessage(m);

async function ask(m) {
  const r = await send(m);
  if (!r) throw new Error('NO_REPLY');
  if (!r.ok) throw new Error(r.error);
  return r.result;
}

function localize(root = document) {
  I18N.apply(root);
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (!el.firstChild) el.innerHTML = subctxIcon(el.dataset.icon);
  });
  document.documentElement.lang = I18N.lang;
}

async function initPage() {
  const s = await syncGet();
  I18N.set(s.uiLang);
  localize();
  return s;
}

function fillLangs(sel, value, autoLabel) {
  const names = SUBCTX_LANGS.map((c) => {
    const n = subctxLangName(c, I18N.lang);
    return [c, n.charAt(0).toUpperCase() + n.slice(1)];
  }).sort((a, b) => a[1].localeCompare(b[1], I18N.lang));
  sel.innerHTML =
    (autoLabel ? `<option value="auto">${esc(autoLabel)}</option>` : '') +
    names.map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('');
  sel.value = value;
}
