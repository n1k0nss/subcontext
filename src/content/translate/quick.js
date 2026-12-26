let quickTr = null,
  quickTrPair = '',
  quickTrFailed = '';

async function getQuickTr() {
  const from = srcLang(),
    to = subctxTarget(settings),
    pair = from + '|' + to;
  if (quickTr && quickTrPair === pair) return quickTr;
  if (!('Translator' in self) || quickTrFailed === pair || from === to) return null;
  const opts = { sourceLanguage: from, targetLanguage: to };
  try {
    const a = await Translator.availability(opts);
    if (a !== 'available') return null;
    quickTr = await Translator.create(opts);
    quickTrPair = pair;
    return quickTr;
  } catch (e) {
    if (e && e.name !== 'NotAllowedError') quickTrFailed = pair;
    return null;
  }
}

function initQuickTranslator() {
  for (const t of ['pointerdown', 'keydown'])
    window.addEventListener(
      t,
      () => {
        if (!quickTr && settings.enabled && video) getQuickTr();
      },
      { capture: true, passive: true },
    );
}

const quickCache = new Map();

async function quickTranslate(text) {
  if (!detected) await detectSrc();
  const from = srcLang(),
    to = subctxTarget(settings);
  if (from === to) return '';
  const key = from + '|' + to + '|' + text;
  if (quickCache.has(key)) return quickCache.get(key);
  const p = (async () => {
    const t = await getQuickTr();
    if (t) {
      try {
        return await t.translate(text.replace(/\n/g, ' '));
      } catch (_) {}
    }
    const r = await bg('mt', { text: text.replace(/\n/g, ' '), from, to });
    return r && r.text;
  })();
  quickCache.set(key, p);
  p.then((r) => {
    if (!r) quickCache.delete(key);
  });
  return p;
}
