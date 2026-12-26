function entryHtml(e) {
  return `<div class="o" data-a="seek" title="${esc(t('seek_here'))}"><span class="time">${fmtTime(e.t)}</span>${esc(e.text)}</div>
    ${e.translation ? `<div class="t">${esc(e.translation)}</div>` : ''}
    ${e.loading ? `<div class="n muted">${esc(t('translating'))}</div>` : ''}
    ${e.error ? `<div class="n err">${esc(e.error)}${e.setup ? setupLink() : ''}</div>` : ''}
    ${(e.notes || []).map((n) => `<div class="n"><b>${esc(n.phrase)}</b> — ${esc(n.meaning)}</div>`).join('')}
    ${e.explanation ? `<div class="x">${esc(e.explanation)}</div>` : ''}
    <div class="acts">${e.translation ? '' : '<button class="btn" data-a="tr">' + esc(t('translate')) + '</button>'}
      <button class="btn" data-a="ex">${esc(t(e.explaining ? 'explaining' : 'explain_btn'))}</button></div>`;
}

const emptyHtml = () =>
  `<div class="empty">${esc(t('panel_empty', { key: lineKeyLabel(settings.lineKey) }))}</div>`;

let nowMarked = false;

function separator(key) {
  const el = document.createElement('div');
  el.className = 'sep';
  el.textContent = t(key);
  listEl.appendChild(el);
}

function renderPanelList() {
  if (!listEl) return;
  listEl.innerHTML = entries.length ? '' : emptyHtml();
  nowMarked = false;
  if (entries.length && entries[0].old) separator('earlier');
  entries.forEach(appendEntry);
  listEl.scrollTop = listEl.scrollHeight;
  if (idiomsVisible) renderIdioms();
}

let idiomsVisible = false,
  idiomsTimer = null;

function renderIdioms() {
  const box = root && root.querySelector('.idioms');
  if (!box) return;
  const seen = new Set();
  const items = [];
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    for (const n of e.notes || []) {
      const k = norm(n.phrase);
      if (seen.has(k)) continue;
      seen.add(k);
      items.push(`<div class="i" data-id="${e.id}"><b>${esc(n.phrase)}</b> — ${esc(n.meaning)}
        <div class="src" data-a="seek" title="${esc(t('seek_here'))}">${fmtTime(e.t)} · ${esc(e.text)}</div></div>`);
    }
  }
  box.innerHTML = items.length ? items.join('') : `<div class="empty">${esc(t('idioms_empty'))}</div>`;
}

function appendEntry(e) {
  if (!listEl) return;
  listEl.querySelector('.empty')?.remove();
  if (!e.old && !nowMarked && entries.some((h) => h.old)) {
    nowMarked = true;
    separator('now');
  }
  const div = document.createElement('div');
  div.className = 'e' + (e.old ? ' old' : '');
  div.dataset.id = e.id;
  div.innerHTML = entryHtml(e);
  const atBottom = listEl.scrollHeight - listEl.scrollTop - listEl.clientHeight < 60;
  listEl.appendChild(div);
  while (listEl.children.length > 700) listEl.firstChild.remove();
  if (atBottom) listEl.scrollTop = listEl.scrollHeight;
}

function updateEntry(e) {
  if (e === current) renderLine();
  const div = listEl && listEl.querySelector(`.e[data-id="${e.id}"]`);
  if (div) div.innerHTML = entryHtml(e);
  if (idiomsVisible) {
    clearTimeout(idiomsTimer);
    idiomsTimer = setTimeout(renderIdioms, 300);
  }
}

function markCurrent() {
  if (!listEl) return;
  listEl.querySelectorAll('.e.cur').forEach((d) => d.classList.remove('cur'));
  if (current) listEl.querySelector(`.e[data-id="${current.id}"]`)?.classList.add('cur');
}

const TOGGLE_GUARD_MS = 400;
let lastToggle = 0;

function togglePanel(force) {
  ensureUi();
  if (!panel) return;
  if (force === undefined) {
    if (Date.now() - lastToggle < TOGGLE_GUARD_MS) return;
    lastToggle = Date.now();
  }
  panelOpen = force ?? !panelOpen;
  fab && fab.classList.toggle('show', false);
  syncControls();
  panel.classList.toggle('open', panelOpen);
  if (panelOpen) listEl.scrollTop = listEl.scrollHeight;
}

function showTab(name) {
  idiomsVisible = name === 'idioms';
  root.querySelectorAll('.tab').forEach((el) => el.classList.toggle('on', el.dataset.tab === name));
  listEl.hidden = idiomsVisible;
  root.querySelector('.idioms').hidden = !idiomsVisible;
  if (idiomsVisible) renderIdioms();
}

function syncControls() {
  if (panel) panel.querySelector('.ap').classList.toggle('on', !!settings.autoPause);
}

async function explainEntry(e) {
  if (e.explaining) return;
  e.explaining = true;
  updateEntry(e);
  try {
    const r = await ai('explain', contextFor(e));
    e.explanation = r.text;
    e.error = '';
  } catch (err) {
    e.error = errText(err);
    e.setup = I18N.needsSetup(err);
  }
  e.explaining = false;
  updateEntry(e);
  store.dirty();
  if (!panelOpen) togglePanel(true);
  if (idiomsVisible) showTab('lines');
  listEl.querySelector(`.e[data-id="${e.id}"]`)?.scrollIntoView({ block: 'nearest' });
}
