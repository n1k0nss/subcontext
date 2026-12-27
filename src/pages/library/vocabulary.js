const vocabHits = () => {
  const q = query();
  return q
    ? vocab.filter((v) =>
        [v.word, v.form, v.tr, v.general, v.line, v.lineTr, v.note].join(' ').toLowerCase().includes(q),
      )
    : vocab;
};

function renderVocab() {
  drawVocab();
  showKnown();
}

function drawVocab() {
  const list = vocabHits();
  $('vocabView').innerHTML = !vocab.length
    ? empty('l_vocab_empty')
    : !list.length
      ? empty('l_nothing')
      : pickBar() +
        '<div class="words">' +
        list
          .map(
            (v) => `
    <article ${pickAttrs(v.id, v.word || v.form)} word" data-id="${esc(v.id)}">${pickBox(v.id)}<div class="head"><h3>${hl(v.word || v.form)}</h3>${v.ipa ? `<span class="ipa">${esc(v.ipa)}</span>` : ''}</div>
      <div class="acts"><button class="ghost" data-say title="${esc(t('say'))}" aria-label="${esc(t('say'))}">${subctxIcon('sound')}</button><button class="ghost" data-del title="${esc(t('l_delete'))}" aria-label="${esc(t('l_delete'))}">${subctxIcon('trash')}</button></div>
      <div class="tr">${hl(v.tr)}</div>${v.general && v.general !== v.tr ? `<div class="mut small">${hl(v.general)}</div>` : ''}${v.note ? `<div class="mut small">${hl(v.note)}</div>` : ''}
      <div class="line">${hl(v.line)}${v.lineTr ? `<div class="mut">${hl(v.lineTr)}</div>` : ''}<div><a class="small" href="${esc(safeUrl(v.url))}" target="_blank" rel="noopener">${esc(v.title || '')}</a> <span class="mut small">${fmtTime(v.t)}</span></div></div><span class="intag"></span></article>`,
          )
          .join('') +
        '</div>';
}
