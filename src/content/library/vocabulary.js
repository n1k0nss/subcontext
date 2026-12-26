let vocab = new Map();
let vocabWords = new Set();

function setVocab(list) {
  vocab = new Map((list || []).map((v) => [v.id, v]));
  vocabWords = new Set((list || []).flatMap((v) => [norm(v.form), norm(v.word)]));
}

function initVocabulary() {
  chrome.storage.local.get({ vocab: [] }).then((r) => {
    setVocab(r.vocab);
    applyMarks();
  });
}

const vocabId = (word) => srcLang() + '|' + norm(word);

let tipData = null;
const ipaFor = (lemma, a, d) =>
  d && d.ipa && (!a || norm(d.word) === norm(lemma)) ? d.ipa : (a && a.ipa) || '';

function starItem(word, st) {
  const a = st.ai,
    d = st.dict;
  const lemma = (!st.phrase && ((a && a.lemma) || (d && d.word))) || word;
  return {
    form: word,
    word: lemma,
    ipa: ipaFor(lemma, a, d),
    tr: (a && a.context) || (st.hard && st.hard.m) || (st.note && st.note.meaning) || st.quick || '',
    general: a && Array.isArray(a.general) ? a.general.join('; ') : '',
    note: a
      ? [
          a.expression && norm(a.expression) !== norm(word)
            ? `${a.expression} — ${a.expressionMeaning || ''}`
            : '',
          a.note || '',
        ]
          .filter(Boolean)
          .join('. ')
      : '',
  };
}

const vocabSend = (m) => {
  try {
    chrome.runtime.sendMessage({ type: 'vocab', ...m }).catch(() => {});
  } catch (_) {}
};

function toggleStar() {
  if (!tipData) return;
  const { word, st, entry, draw } = tipData;
  const id = vocabId(word);
  if (vocab.has(id)) {
    vocab.delete(id);
    vocabSend({ op: 'remove', id });
    draw();
    return;
  }
  const item = {
    id,
    ...starItem(word, st),
    lang: srcLang(),
    target: subctxTarget(settings),
    line: entry.text.replace(/\n/g, ' '),
    lineTr: entry.translation || entry.quick || '',
    title: store.title(),
    url: location.href,
    t: Math.round(entry.t),
  };
  vocab.set(id, item);
  vocabSend({ op: 'add', item });
  draw();
  if (tipRunAi) tipRunAi();
  if (!item.lineTr)
    quickTranslate(entry.text).then((q) => {
      if (q) vocabSend({ op: 'merge', id, item: { lineTr: entry.translation || q } });
    });
}

function enrichStar(word, st) {
  const id = vocabId(word);
  if (!vocab.has(id) || (vocab.get(id).tr && !st.ai)) return;
  if (st.ai && vocab.get(id).general) return;
  vocabSend({ op: 'merge', id, item: starItem(word, st) });
}
