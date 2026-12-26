const QUICK_CACHE_SIZE = 2000;
const MYMEMORY_ERROR = /MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID (SOURCE|TARGET) LANGUAGE|IS AN INVALID/i;
const quickCache = new Map();

async function getJson(url) {
  const res = await fetch(url);
  return res.ok ? res.json() : null;
}

async function lookUpWord({ word }) {
  const url = 'https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word.toLowerCase());
  const entry = (await getJson(url))?.[0];
  if (!entry) return null;
  const phonetics = (entry.phonetics || []).filter((p) => p.text);
  const american = phonetics.find((p) => /-us\./.test(p.audio || '')) || phonetics[0];
  return {
    word: entry.word,
    ipa: american?.text || entry.phonetic || '',
    pos: [...new Set((entry.meanings || []).map((m) => m.partOfSpeech))].slice(0, 3),
  };
}

async function translateOnline({ text, from, to }) {
  const code = (c) => (c === 'zh' ? 'zh-CN' : c);
  const query = new URLSearchParams({ q: text.slice(0, 450), langpair: `${code(from)}|${code(to)}` });
  const reply = await getJson('https://api.mymemory.translated.net/get?' + query);
  const translated = reply?.responseData?.translatedText;
  return translated && !MYMEMORY_ERROR.test(translated) ? { text: translated } : null;
}

const QUICK_SOURCES = { dict: lookUpWord, mt: translateOnline };

async function handleQuick(kind, data) {
  if (!(await hasConsent())) return null;
  const key = kind + '|' + JSON.stringify(data);
  if (quickCache.has(key)) return quickCache.get(key);
  const result = await QUICK_SOURCES[kind](data);
  if (result) quickCache.set(key, result);
  if (quickCache.size > QUICK_CACHE_SIZE) quickCache.delete(quickCache.keys().next().value);
  return result;
}
