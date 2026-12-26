let detected = '';
const srcLang = () => (settings.sourceLang !== 'auto' ? settings.sourceLang : detected || 'en');

async function detectSrc() {
  if (settings.sourceLang !== 'auto') return;
  let sample = entries
    .filter((h) => !h.old)
    .slice(-12)
    .map((h) => h.text)
    .join(' ');
  if (sample.length < 80)
    sample +=
      ' ' +
      (activeCues() || [])
        .slice(0, 30)
        .map((c) => c.text)
        .join(' ');
  if (!/\p{L}{2}/u.test(sample)) return;
  try {
    const r = await chrome.i18n.detectLanguage(sample.slice(0, 1500));
    const best = r && r.languages && r.languages[0];
    const code = best && subctxLang(best.language);
    if (SUBCTX_LANGS.includes(code) && (best.percentage >= 60 || !detected)) detected = code;
  } catch (_) {}
}

const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const units = (t) => (CJK.test(t) ? [...norm(t).replace(/ /g, '')] : norm(t).split(' ').filter(Boolean));
