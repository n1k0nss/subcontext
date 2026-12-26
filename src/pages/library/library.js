function show(name) {
  tab = name;
  document.querySelector(`#tabs input[value="${name}"]`).checked = true;
  $('tools').hidden = name === 'stats';
  $('colsEps').hidden = name !== 'eps';
  $('vocabView').hidden = name !== 'vocab';
  $('statsView').hidden = name !== 'stats';
  $('q').placeholder = t(name === 'vocab' ? 'l_search_v' : 'l_search_eps');
  note('');
  if (name === 'eps') {
    renderList();
    renderEpisode();
  } else if (name === 'vocab') renderVocab();
  else renderStats();
}

function currentCards() {
  if (tab === 'vocab') return vocabHits().map(wordCard);
  return rec ? idiomsOf(rec).map((i) => idiomCard(i, rec.title)) : [];
}

function fileName(ext) {
  const n =
    tab === 'vocab'
      ? t('l_vocab')
      : (rec &&
          rec.title
            .replace(/[^\p{L}\p{M}\p{N} _.-]+/gu, ' ')
            .trim()
            .slice(0, 60)) ||
        t('l_eps');
  return `SubContext - ${n}.${ext}`;
}

const withCards = (fn) => async () => {
  const c = currentCards();
  if (!c.length) return note(t('l_nothing_export'), 'bad');
  note('');
  return fn(c);
};

$('csv').addEventListener(
  'click',
  withCards((c) => saveFile(fileName('csv'), csvFile(c), 'text/csv')),
);

$('file').addEventListener(
  'click',
  withCards((c) => saveFile(fileName('txt'), ankiFile(c), 'text/plain')),
);

$('anki').addEventListener(
  'click',
  withCards(async (c) => {
    $('anki').disabled = true;
    note(t('anki_busy'));
    try {
      note(t('anki_ok', await sendToAnki(c)), 'ok');
    } catch (e) {
      note(
        { PERM: t('anki_perm'), OFF: t('anki_off'), DENIED: t('anki_denied') }[e.message] ||
          t('anki_fail', { m: e.message }),
        'bad',
      );
    }
    $('anki').disabled = false;
  }),
);

$('tabs').addEventListener('change', (e) => {
  $('q').value = '';
  history.replaceState(null, '', '#' + e.target.value);
  show(e.target.value);
});

$('eps').addEventListener('click', async (e) => {
  if (e.target.closest('#delShort')) {
    const keys = episodes.filter(isShort).map((x) => x.key);
    if (confirm(t('l_short_q', { n: keys.length }))) {
      await removeEpisodes(keys);
      show('eps');
    }
    return;
  }
  const ep = e.target.closest('.ep');
  if (ep) {
    $('q').value = '';
    history.replaceState(null, '', '#' + encodeURIComponent(ep.dataset.key));
    select(ep.dataset.key);
  }
});

$('view').addEventListener('change', (e) => {
  if (e.target.name === 'sub') {
    sub = e.target.value;
    renderEpisode();
  }
});

$('view').addEventListener('click', async (e) => {
  if (e.target.closest('#del') && rec && confirm(t('l_delete_q'))) {
    await removeEpisodes([rec.key]);
    show('eps');
  }
});

$('vocabView').addEventListener('click', async (e) => {
  const card = e.target.closest('.word');
  const v = card && vocab.find((x) => x.id === card.dataset.id);
  if (!v) return;
  if (e.target.closest('[data-say]')) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(v.word || v.form);
    u.lang = v.lang === 'en' ? 'en-US' : v.lang || 'en-US';
    speechSynthesis.speak(u);
  }
  if (e.target.closest('[data-del]')) send({ type: 'vocab', op: 'remove', id: v.id });
});

let qTimer = null;
$('q').addEventListener('input', () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => (tab === 'vocab' ? renderVocab() : renderEpisode()), 200);
});

(async () => {
  await initPage();
  await load();
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash === 'vocab' || hash === 'stats') {
    show(hash);
  } else {
    const first = episodes.find((e) => e.key === hash) || episodes.find((e) => !isShort(e));
    if (first) {
      selected = first.key;
      rec = (await chrome.storage.local.get('ep:' + first.key))['ep:' + first.key] || null;
    }
    show('eps');
  }
  chrome.storage.onChanged.addListener(async (ch, area) => {
    if (area !== 'local' || !(ch.vocab || ch.stats || ch.episodes)) return;
    await load();
    if (tab === 'vocab' && ch.vocab) renderVocab();
    else if (tab === 'stats') renderStats();
    else if (tab === 'eps' && ch.episodes) renderList();
  });
})();
