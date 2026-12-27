function idiomsOf(r) {
  const seen = new Set(),
    out = [];
  for (const l of r.lines || [])
    for (const n of l.n || []) {
      const k = norm(n.phrase);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push({ phrase: n.phrase, meaning: n.meaning, line: l.x, tr: l.tr, t: l.t });
    }
  return out;
}

function renderList() {
  const item = (e) =>
    `<button class="ep${e.key === selected ? ' on' : ''}" data-key="${esc(e.key)}"><b>${esc(e.title)}</b><span>${esc([fmtDate(e.updated), t('n_lines', { n: e.count }), e.idioms ? t('n_idioms', { n: e.idioms }) : ''].filter(Boolean).join(' · '))}</span></button>`;
  const short = episodes.filter(isShort),
    good = episodes.filter((e) => !isShort(e));
  $('eps').innerHTML =
    good.map(item).join('') +
    (short.length
      ? `<details><summary>${esc(t('l_short'))} (${short.length})</summary><p class="mut small">${esc(t('l_short_h'))}</p><button class="danger" id="delShort">${esc(t('l_short_del'))}</button>${short.map(item).join('')}</details>`
      : '');
}

async function select(key) {
  if (key !== selected) clearPicks();
  selected = key;
  rec = key ? (await chrome.storage.local.get('ep:' + key))['ep:' + key] || null : null;
  document.querySelectorAll('.ep').forEach((el) => el.classList.toggle('on', el.dataset.key === key));
  renderEpisode();
}

const lineRow = (l, extra) =>
  `<div class="row"><div>${hl(l.x)}</div>${l.tr ? `<div class="tr">${hl(l.tr)}</div>` : ''}${(l.n || []).map((n) => `<div class="meta"><span class="key">${hl(n.phrase)}</span> — ${hl(n.meaning)}</div>`).join('')}${l.ex ? `<div class="x">${esc(l.ex)}</div>` : ''}<div class="meta">${esc(extra || '')}${fmtTime(l.t)}</div></div>`;

async function renderEpisode() {
  await drawEpisode();
  showKnown();
}

async function drawEpisode() {
  const v = $('view');
  if (query()) {
    const q = query(),
      hits = [];
    for (const r of await allRecords(episodes))
      for (const l of r.lines || []) {
        if (
          hits.length < 300 &&
          [l.x, l.tr, ...(l.n || []).map((n) => n.phrase + ' ' + n.meaning)]
            .join(' ')
            .toLowerCase()
            .includes(q)
        )
          hits.push(lineRow(l, r.title + ' · '));
      }
    if (q !== query()) return;
    v.innerHTML =
      `<div class="bar"><h2>${esc(t('l_found', { n: hits.length + (hits.length >= 300 ? '+' : '') }))}</h2></div>` +
      (hits.join('') || empty('l_nothing'));
    return;
  }
  if (!rec) {
    v.innerHTML = empty(episodes.some((e) => !isShort(e)) ? 'l_pick' : 'l_eps_empty');
    return;
  }
  const idioms = idiomsOf(rec);
  const seg = (id, key, n) =>
    `<label><input type="radio" name="sub" value="${id}"${sub === id ? ' checked' : ''}><span>${esc(t(key))} ${n}</span></label>`;
  v.innerHTML =
    `<div class="bar"><h2>${esc(rec.title)}</h2><a class="button" href="${esc(safeUrl(rec.url))}" target="_blank" rel="noopener">${esc(t('l_open'))}${subctxIcon('open')}</a><button class="danger" id="del">${esc(t('l_delete'))}</button></div>
    <div class="seg" style="margin-bottom:14px">${seg('idioms', 'l_tab_idioms', idioms.length)}${seg('lines', 'l_tab_lines', (rec.lines || []).length)}</div>` +
    (sub === 'idioms'
      ? (idioms.length ? pickBar() : '') +
          idioms
            .map(
              (i) =>
                `<div ${pickAttrs(norm(i.phrase), i.phrase)} row">${pickBox(norm(i.phrase))}<div class="grow"><span class="key">${esc(i.phrase)}</span> — ${esc(i.meaning)}<div class="meta">${fmtTime(i.t)} · ${esc(i.line)}${i.tr ? ` — ${esc(i.tr)}` : ''}</div></div><span class="intag"></span></div>`,
            )
            .join('') || empty('l_no_idioms')
      : (rec.lines || []).map((l) => lineRow(l)).join(''));
}
