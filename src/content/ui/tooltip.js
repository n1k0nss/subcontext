let wordTimer = null,
  tipHideTimer = null,
  tipWord = null;

function hideTipSoon(ms = 250) {
  clearTimeout(tipHideTimer);
  tipHideTimer = setTimeout(() => {
    if (drag) return;
    wordTip.classList.remove('show');
    if (tipWord && tipWord.phrase) clearSel();
    tipWord = null;
  }, ms);
}

let tipHovered = false;

let drag = null,
  anchorIdx = null;

function showPhrase(a, b) {
  const [x, y] = a <= b ? [a, b] : [b, a];
  anchorIdx = null;
  markSel(x, y);
  let on = false,
    text = '';
  for (const node of lineEl.querySelector('.orig').childNodes) {
    const i = node.nodeType === 1 && node.classList.contains('w') ? +node.dataset.i : -1;
    if (i === x) on = true;
    if (on) text += node.textContent;
    if (i === y) break;
  }
  text = text.replace(/\s+/g, ' ').trim();
  const ws = wordEls();
  const r1 = ws[x].getBoundingClientRect(),
    r2 = ws[y].getBoundingClientRect();
  const rect = {
    left: Math.min(r1.left, r2.left),
    right: Math.max(r1.right, r2.right),
    top: Math.min(r1.top, r2.top),
    bottom: Math.max(r1.bottom, r2.bottom),
  };
  showTip(text, rect, { phrase: text });
}

function showWord(w, immediate) {
  showTip(w.dataset.w, w.getBoundingClientRect(), w, immediate);
}

const wordAiCache = new Map();
let tipRunAi = null,
  aiTimer = null;
const AI_DELAY = 900;

function showTip(word, r, ident, immediate) {
  if (!current) return;
  clearTimeout(tipHideTimer);
  tipWord = ident;
  const isPhrase = !!ident.phrase;
  wordTip.style.left = Math.max(180, Math.min((r.left + r.right) / 2, window.innerWidth - 180)) + 'px';
  if (settings.position === 'top') {
    wordTip.style.top = r.bottom + 6 + 'px';
    wordTip.style.bottom = '';
  } else {
    wordTip.style.top = '';
    wordTip.style.bottom = Math.max(4, window.innerHeight - r.top + 6) + 'px';
  }
  wordTip.style.transform = 'translateX(-50%)';

  const st = { quick: null, dict: null, ai: null, aiErr: null, note: null, hard: null, phrase: isPhrase };
  const k = norm(word);
  stat.looks++;
  st.hard = (current.hard || []).find((h) => norm(h.w) === k) || null;
  st.note =
    (current.notes || []).find(
      (n) =>
        norm(n.phrase).split(' ').join(' ').includes(k) &&
        (isPhrase || norm(n.phrase).split(' ').includes(k)),
    ) || null;
  const draw = () => {
    if (tipWord === ident) wordTip.innerHTML = wordHtml(word, st);
  };
  tipData = { word, st, entry: current, draw };
  draw();
  wordTip.classList.add('show');
  quickTranslate(word).then((q) => {
    st.quick = q || '';
    enrichStar(word, st);
    draw();
  });
  if (!isPhrase && srcLang() === 'en')
    bg('dict', { word }).then((d) => {
      st.dict = d;
      enrichStar(word, st);
      draw();
    });

  const ck = current.text + '|' + norm(word);
  const entry = current;
  clearTimeout(aiTimer);
  tipRunAi = () => {
    clearTimeout(aiTimer);
    tipRunAi = null;
    if (tipWord !== ident || st.ai || st.running) return;
    st.waiting = false;
    st.running = true;
    draw();
    ai('word', { ...contextFor(entry, 4), word, phrase: isPhrase })
      .then((res) => {
        st.ai = res;
        enrichStar(word, st);
        wordAiCache.set(ck, res);
        if (wordAiCache.size > 500) wordAiCache.delete(wordAiCache.keys().next().value);
      })
      .catch((e) => {
        st.aiErr = errText(e);
        st.setup = I18N.needsSetup(e);
      })
      .finally(() => {
        st.running = false;
        draw();
      });
  };
  if (wordAiCache.has(ck)) {
    st.ai = wordAiCache.get(ck);
    tipRunAi = null;
    draw();
  } else if (immediate || isPhrase) tipRunAi();
  else {
    st.waiting = true;
    draw();
    aiTimer = setTimeout(() => tipRunAi && tipRunAi(), AI_DELAY);
  }
}

function wordHtml(word, st) {
  const a = st.ai,
    d = st.dict;
  const lemma = st.phrase ? word : (a && a.lemma) || (d && d.word) || word;
  const ipa = ipaFor(lemma, a, d);
  const pos =
    (a && a.pos) || (d && d.pos && d.pos.map((p) => (I18N.lang === 'uk' && POS_UK[p]) || p).join(', ')) || '';
  let h = `<div class="wh"><b class="wd">${esc(lemma)}</b>
    ${ipa ? `<span class="ipa">${esc(ipa)}</span>` : ''}
    ${pos ? `<span class="pos">${esc(pos)}</span>` : ''}
    <span class="acts2"><button class="say" data-a="say" data-text="${esc(lemma)}" title="${esc(t('say'))}">${subctxIcon('sound')}</button>
    <button class="say star${vocab.has(vocabId(word)) ? ' on' : ''}" data-a="star" title="${esc(t(vocab.has(vocabId(word)) ? 'star_off' : 'star_on'))}">${subctxIcon('star')}</button></span></div>`;
  if (a) {
    const general = (Array.isArray(a.general) ? a.general : [a.general]).filter(Boolean);
    const hasExpr = a.expression && norm(a.expression) !== norm(word);
    h += `<div class="sec">${esc(t('here'))}</div>
      <div class="ctx">${hasExpr ? `<span class="expr">${esc(a.expression)}</span> <button class="say sm" data-a="say" data-text="${esc(a.expression)}" title="${esc(t('say'))}">${subctxIcon('sound')}</button> — ${esc(a.expressionMeaning || a.context)}` : esc(a.context || '')}</div>
      ${a.note ? `<div class="nt">${esc(a.note)}</div>` : ''}
      ${general.length ? `<div class="sec">${esc(t('general'))}</div><div class="gen">${general.map(esc).join('; ')}</div>` : ''}`;
  } else {
    if (st.note)
      h += `<div class="sec">${esc(t('here'))}</div><div class="ctx"><span class="expr">${esc(st.note.phrase)}</span> — ${esc(st.note.meaning)}</div>`;
    else if (st.hard && st.hard.m)
      h += `<div class="sec">${esc(t('here'))}</div><div class="ctx">${esc(st.hard.m)}</div>`;
    if (st.quick !== '')
      h += `<div class="sec">${esc(t('quick'))}</div>
      <div class="ctx">${st.quick ? esc(st.quick) : '<span class="muted">…</span>'}</div>`;
    h += st.aiErr
      ? `<div class="${st.setup ? 'muted' : 'err'} sm">${esc(st.aiErr)}${st.setup ? setupLink() : ''}</div>`
      : `<div class="muted sm">${esc(t(st.waiting ? 'hold_for_ai' : 'ai_looking'))}</div>`;
  }
  return h;
}

const POS_UK = {
  noun: 'ім.',
  verb: 'дієсл.',
  adjective: 'прикм.',
  adverb: 'присл.',
  pronoun: 'займ.',
  preposition: 'прийм.',
  conjunction: 'спол.',
  interjection: 'вигук',
  exclamation: 'вигук',
  determiner: 'означ.',
  numeral: 'числ.',
};
