function tokens(text) {
  let n = 0;
  const word = (p) => `<span class="w" data-i="${n++}" data-w="${esc(p)}">${esc(p)}</span>`;
  if (CJK.test(text) && 'Segmenter' in Intl) {
    return [...new Intl.Segmenter(srcLang(), { granularity: 'word' }).segment(text)]
      .map((x) => (x.isWordLike ? word(x.segment) : esc(x.segment)))
      .join('');
  }
  return text
    .split(/([\p{L}\p{N}][\p{L}\p{M}\p{N}'’-]*)/u)
    .map((p, i) => (i % 2 ? word(p) : esc(p)))
    .join('');
}

function notesHtml(notes) {
  return (notes || [])
    .map((n) => `<div class="note"><b>${esc(n.phrase)}</b> — ${esc(n.meaning)}</div>`)
    .join('');
}

const setupLink = () => ` <a data-a="setup">${esc(t('connect_ai'))}</a>`;

function trHtml(e) {
  if (e.translation) return `<div class="main">${esc(e.translation)}</div>${notesHtml(e.notes)}`;
  const quick = e.quick ? `<div class="main">${esc(e.quick)}</div>` : '';
  if (e.error)
    return (
      quick +
      (e.setup
        ? `<div class="muted sm">${esc(e.error)}${setupLink()}</div>`
        : `<div class="err sm">${esc(e.error)}</div>`)
    );
  if (quick) return quick + `<div class="muted sm">${esc(t('refining'))}</div>`;
  return `<div class="muted">${esc(t('translating'))}</div>`;
}

function applyMarks() {
  if (!lineEl || !current) return;
  const hard = new Set(settings.level ? (current.hard || []).flatMap((h) => norm(h.w).split(' ')) : []);
  for (const el of wordEls()) {
    const w = norm(el.dataset.w);
    const saved = settings.markSaved && vocabWords.has(w);
    el.classList.toggle('saved', saved);
    el.classList.toggle('hard', !saved && hard.has(w));
  }
}

function renderLine() {
  if (!lineEl) return;
  if (!current || !settings.enabled) {
    lineEl.classList.remove('show');
    hovering = false;
    return;
  }
  lineEl.classList.add('show');
  lineEl.classList.toggle(
    'auto',
    !!(settings.autoTranslate && (current.translation || current.loading || current.quick || current.error)),
  );
  const o = lineEl.querySelector('.orig');
  if (o.dataset.id !== String(current.id) || o.dataset.text !== current.text) {
    o.innerHTML = tokens(current.text);
    o.dataset.id = current.id;
    o.dataset.text = current.text;
  }
  lineEl.querySelector('.tr').innerHTML = trHtml(current);
  applyMarks();
  markCurrent();
}

const wordEls = () => [...lineEl.querySelectorAll('.orig .w')];

function markSel(a, b) {
  const [x, y] = a <= b ? [a, b] : [b, a];
  wordEls().forEach((el, i) => el.classList.toggle('sel', i >= x && i <= y));
}

function clearSel() {
  wordEls().forEach((el) => el.classList.remove('sel'));
}
