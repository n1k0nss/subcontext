var SUBCTX_LANGS = [
  'en',
  'uk',
  'es',
  'de',
  'fr',
  'it',
  'pt',
  'pl',
  'cs',
  'sk',
  'nl',
  'sv',
  'no',
  'da',
  'fi',
  'hu',
  'ro',
  'bg',
  'el',
  'tr',
  'ru',
  'ar',
  'he',
  'hi',
  'id',
  'vi',
  'th',
  'ja',
  'ko',
  'zh',
];

function subctxLang(code) {
  const c = String(code || '')
    .toLowerCase()
    .split(/[-_]/)[0];
  return { iw: 'he', nb: 'no', nn: 'no', in: 'id' }[c] || c;
}

function subctxTarget(s) {
  if (s.target) return s.target;
  const b = subctxLang(navigator.language);
  return SUBCTX_LANGS.includes(b) ? b : 'en';
}

function subctxLangName(code, inLang) {
  try {
    return new Intl.DisplayNames([inLang || 'en'], { type: 'language' }).of(code);
  } catch (_) {
    return code;
  }
}
