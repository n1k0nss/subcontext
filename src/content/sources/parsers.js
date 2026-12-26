var SubParsers = (() => {
  function clean(t) {
    return String(t)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\{\\[^}]*\}/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/[ \t]+/g, ' ')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\n');
  }

  function clock(s) {
    const p = s.trim().replace(',', '.').split(':');
    let sec = 0;
    if (p.length === 4) p.pop();
    for (const x of p) sec = sec * 60 + parseFloat(x);
    return sec;
  }

  function parseVttSrt(text) {
    const out = [];
    const blocks = text.replace(/\r/g, '').split(/\n{2,}/);
    for (const b of blocks) {
      const lines = b.split('\n');
      const i = lines.findIndex((l) => l.includes('-->'));
      if (i < 0) continue;
      const [a, z] = lines[i].split('-->');
      const t = clean(lines.slice(i + 1).join('\n'));
      if (!t) continue;
      out.push({ start: clock(a), end: clock(z.trim().split(/\s+/)[0]), text: t });
    }
    return out;
  }

  function parseTtml(text) {
    const doc = new DOMParser().parseFromString(text, 'text/xml');
    const tt = doc.documentElement;
    const tickRate =
      parseFloat(
        tt.getAttribute('ttp:tickRate') ||
          tt.getAttributeNS('http://www.w3.org/ns/ttml#parameter', 'tickRate'),
      ) || 10000000;
    const frameRate = parseFloat(tt.getAttribute('ttp:frameRate')) || 30;
    const time = (v) => {
      if (!v) return NaN;
      let m;
      if ((m = v.match(/^([\d.]+)t$/))) return parseFloat(m[1]) / tickRate;
      if ((m = v.match(/^([\d.]+)ms$/))) return parseFloat(m[1]) / 1000;
      if ((m = v.match(/^([\d.]+)s$/))) return parseFloat(m[1]);
      if ((m = v.match(/^([\d.]+)f$/))) return parseFloat(m[1]) / frameRate;
      return clock(v);
    };
    const out = [];
    for (const p of doc.getElementsByTagNameNS('*', 'p')) {
      const start = time(p.getAttribute('begin'));
      let end = time(p.getAttribute('end'));
      if (isNaN(end)) end = start + (time(p.getAttribute('dur')) || 2);
      const html = new XMLSerializer().serializeToString(p);
      const t = clean(html);
      if (t && !isNaN(start)) out.push({ start, end, text: t });
    }
    return out;
  }

  const MAX_PHRASE = 84;
  const MIN_PHRASE = 35;
  const MIN_SENTENCE = 20;
  const PAUSE_S = 0.95;
  const LONG_PAUSE_S = 3;

  const widthOf = (words) =>
    [...words.map((w) => w.text).join('')].reduce((n, c) => n + (c.codePointAt(0) > 0x2e80 ? 2 : 1), 0);

  function endsPhrase(words, next) {
    const last = words[words.length - 1];
    const width = widthOf(words);
    const pause = next.start - last.start;
    if (pause > LONG_PAUSE_S) return true;
    if (width >= MIN_PHRASE && pause > PAUSE_S) return true;
    return width >= MIN_SENTENCE && /[.!?…。！？]["'”»)]*\s*$/.test(last.text);
  }

  function bestCut(words) {
    let cut = words.length - 1;
    let longest = 0;
    for (let i = Math.ceil(words.length * 0.4); i < words.length; i++) {
      const pause = words[i].start - words[i - 1].start;
      if (pause > longest) {
        longest = pause;
        cut = i;
      }
    }
    return Math.max(1, cut);
  }

  function joinWords(words) {
    const phrases = [];
    let open = [];
    for (const w of words) {
      if (open.length && endsPhrase(open, w)) {
        phrases.push(open);
        open = [];
      }
      open.push(w);
      while (open.length > 1 && widthOf(open) > MAX_PHRASE) phrases.push(open.splice(0, bestCut(open)));
    }
    if (open.length) phrases.push(open);
    return phrases.map((p, i) => ({
      start: p[0].start,
      end: Math.min(p[p.length - 1].end, phrases[i + 1] ? phrases[i + 1][0].start : Infinity),
      text: clean(p.map((w) => w.text).join('')),
      auto: true,
    }));
  }

  function autoWords(events) {
    const words = [];
    for (const e of events) {
      if (!e.segs || e.aAppend) continue;
      const end = (e.tStartMs + (e.dDurationMs || 2000)) / 1000;
      e.segs.forEach((s, i) => {
        const text = (s.utf8 || '').replace(/\s+/g, ' ');
        if (!text.trim()) return;
        const spaced = i === 0 && words.length && !/[\u2e80-\uffff]/.test(text) ? ' ' + text : text;
        words.push({ start: (e.tStartMs + (s.tOffsetMs || 0)) / 1000, end, text: spaced });
      });
    }
    return words;
  }

  function parseYtJson(text) {
    const j = JSON.parse(text);
    if ((j.events || []).some((e) => e.aAppend)) return joinWords(autoWords(j.events));
    const out = [];
    for (const e of j.events || []) {
      if (!e.segs) continue;
      const t = clean(e.segs.map((s) => s.utf8 || '').join(''));
      if (!t) continue;
      out.push({ start: e.tStartMs / 1000, end: (e.tStartMs + (e.dDurationMs || 2000)) / 1000, text: t });
    }
    return out;
  }

  function parseYtSrv1(text) {
    const doc = new DOMParser().parseFromString(text, 'text/xml');
    return [...doc.getElementsByTagName('text')]
      .map((n) => {
        const s = parseFloat(n.getAttribute('start'));
        return { start: s, end: s + parseFloat(n.getAttribute('dur') || '2'), text: clean(n.textContent) };
      })
      .filter((c) => c.text);
  }

  function parse(text) {
    try {
      const h = text
        .slice(0, 600)
        .trimStart()
        .replace(/^\uFEFF/, '');
      let cues;
      if (h.startsWith('{')) cues = parseYtJson(text);
      else if (/<transcript>/.test(h)) cues = parseYtSrv1(text);
      else if (h.startsWith('<')) cues = parseTtml(text);
      else cues = parseVttSrt(text);
      const merged = [];
      for (const c of cues.sort((a, b) => a.start - b.start)) {
        const last = merged[merged.length - 1];
        if (last && last.text === c.text && c.start - last.end < 0.5) last.end = c.end;
        else merged.push(c);
      }
      return merged;
    } catch (e) {
      return [];
    }
  }

  return { parse, clean };
})();
