const quickCache = new Map();

async function handleQuick(kind, d) {
  if (!(await hasConsent())) return null;
  const key = kind + '|' + JSON.stringify(d);
  if (quickCache.has(key)) return quickCache.get(key);
  let result = null;
  if (kind === 'dict') {
    const res = await fetch(
      'https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(d.word.toLowerCase()),
    );
    if (res.ok) {
      const j = await res.json();
      const e = Array.isArray(j) ? j[0] : null;
      if (e) {
        const ph = (e.phonetics || []).filter((p) => p.text);
        const us = ph.find((p) => /-us\./.test(p.audio || '')) || ph[0];
        result = {
          word: e.word,
          ipa: (us && us.text) || e.phonetic || '',
          pos: [...new Set((e.meanings || []).map((m) => m.partOfSpeech))].slice(0, 3),
        };
      }
    }
  } else if (kind === 'mt') {
    const code = (c) => (c === 'zh' ? 'zh-CN' : c);
    const res = await fetch(
      'https://api.mymemory.translated.net/get?q=' +
        encodeURIComponent(d.text.slice(0, 450)) +
        '&langpair=' +
        encodeURIComponent(code(d.from) + '|' + code(d.to)),
    );
    if (res.ok) {
      const j = await res.json();
      const x = j && j.responseData && j.responseData.translatedText;
      if (x && !/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID (SOURCE|TARGET) LANGUAGE|IS AN INVALID/i.test(x))
        result = { text: x };
    }
  }
  if (result) quickCache.set(key, result);
  if (quickCache.size > 2000) quickCache.delete(quickCache.keys().next().value);
  return result;
}
