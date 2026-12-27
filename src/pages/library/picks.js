const picked = new Set();
let lastPicked = '';
let knownView = 'all';

const pickAttrs = (id, front) =>
  `data-pick="${esc(id)}" data-front="${esc(norm(front))}" class="${picked.has(id) ? 'picked ' : ''}pickable`;

const pickBox = (id) =>
  `<input type="checkbox" class="pick" aria-label="${esc(t('l_pick_one'))}"${picked.has(id) ? ' checked' : ''}>`;

function pickBar() {
  const views = ['all', 'new', 'known'].map(
    (v) =>
      `<label><input type="radio" name="known" value="${v}"${v === knownView ? ' checked' : ''}><span>${esc(t('l_known_' + v))} <i></i></span></label>`,
  );
  return `<div class="pickbar"><label class="pickall"><input type="checkbox" class="pick"><span>${esc(t('l_pick_all'))}</span></label><span class="mut pickcount"></span><div class="seg" hidden>${views.join('')}</div></div>`;
}

const pickView = () => $(tab === 'vocab' ? 'vocabView' : 'view');
const pickItems = () => [...pickView().getElementsByClassName('pickable')];
const shownItems = () => pickItems().filter((el) => !el.hidden);

function showPicks() {
  const bar = pickView().querySelector('.pickbar');
  if (bar) {
    const all = shownItems();
    const on = all.filter((el) => picked.has(el.dataset.pick)).length;
    const box = bar.querySelector('.pickall input');
    box.checked = on > 0 && on === all.length;
    box.indeterminate = on > 0 && on < all.length;
    bar.querySelector('.pickcount').textContent = picked.size
      ? t('l_picked', { n: picked.size })
      : t('l_pick_hint');
  }
  $('anki').textContent = t('l_to_anki') + (picked.size ? ` (${picked.size})` : '');
  for (const id of ['anki', 'quizlet', 'file', 'csv']) $(id).disabled = !picked.size;
}

function clearPicks() {
  picked.clear();
  lastPicked = '';
}

function setPick(el, on) {
  el.querySelector('.pick').checked = on;
  el.classList.toggle('picked', on);
  if (on) picked.add(el.dataset.pick);
  else picked.delete(el.dataset.pick);
}

function togglePick(el, range) {
  const on = !picked.has(el.dataset.pick);
  setPick(el, on);
  if (range) {
    const all = shownItems();
    const from = all.findIndex((x) => x.dataset.pick === lastPicked);
    const to = all.indexOf(el);
    if (from >= 0) all.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((x) => setPick(x, on));
  }
  lastPicked = el.dataset.pick;
}

function showKnown() {
  const count = { all: 0, new: 0, known: 0 };
  for (const el of pickItems()) {
    const known = ankiKnown.get(el.dataset.front);
    const kind = known ? 'known' : 'new';
    count.all++;
    count[kind]++;
    el.classList.toggle('known', !!known);
    el.querySelector('.intag').textContent = known ? t('l_in_anki') + (known[0] ? ' · ' + known[0] : '') : '';
    el.hidden = knownView !== 'all' && knownView !== kind;
    if (el.hidden && picked.has(el.dataset.pick)) setPick(el, false);
  }
  const seg = pickView().querySelector('.pickbar .seg');
  if (seg) {
    seg.hidden = !ankiKnown.size;
    seg.querySelectorAll('input').forEach((r) => {
      r.checked = r.value === knownView;
      r.parentElement.querySelector('i').textContent = count[r.value];
    });
  }
  showPicks();
}

document.addEventListener('mousedown', (e) => {
  if (e.shiftKey && e.target.closest('.pickable')) e.preventDefault();
});

document.addEventListener('click', (e) => {
  const all = e.target.closest('.pickall input');
  if (all) shownItems().forEach((el) => setPick(el, all.checked));
  else {
    const el = e.target.closest('.pickable');
    if (!el || e.target.closest('a, button') || String(getSelection())) return;
    togglePick(el, e.shiftKey);
  }
  showPicks();
});

document.addEventListener('change', (e) => {
  if (e.target.name !== 'known') return;
  knownView = e.target.value;
  showKnown();
});
