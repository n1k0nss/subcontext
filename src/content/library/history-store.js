const store = (() => {
  const URL_CHECK_MS = 1000;
  const SAVE_DELAY_MS = 2500;
  const MIN_LINES = 5;
  const MIN_SECONDS = 10;
  const MAX_EPISODES = 80;
  const MAX_LINES = 800;
  const MAX_CACHE = 2000;

  let key = '',
    timer = null;
  function episodeKey() {
    if (!/^https?:$/.test(location.protocol)) return '';
    const u = new URL(location.href);
    const host = u.hostname.replace(/^(www|m)\./, '');
    if (IS_YT) {
      const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{6,})/);
      const id = u.pathname === '/watch' ? u.searchParams.get('v') : m && m[1];
      return id ? 'yt:' + id : '';
    }
    const nf = u.pathname.match(/\/watch\/(\d+)/);
    if (/netflix\./.test(host)) return nf ? 'nf:' + nf[1] : '';
    const keep = [...u.searchParams]
      .filter(([k]) => /^(v|id|ep|episode|e|s|season|video|vid)$/i.test(k))
      .map(([k, v]) => k + '=' + v)
      .join('&');
    return host + u.pathname.replace(/\/+$/, '') + (keep ? '?' + keep : '');
  }
  const cleanTitle = () =>
    (document.title || location.hostname)
      .replace(/^\(\d+\)\s*/, '')
      .replace(/\s+[-–|]\s+YouTube$/, '')
      .slice(0, 140);
  let recorded = false;
  function worthSaving() {
    if (recorded) return true;
    const fresh = entries.filter((h) => !h.old);
    const ts = fresh.map((h) => h.t);
    return (
      new Set(fresh.map((h) => norm(h.text))).size >= MIN_LINES &&
      Math.max(...ts) - Math.min(...ts) >= MIN_SECONDS
    );
  }
  let meta = { title: '', url: '' };
  function dirty() {
    if (episodeKey() === key) meta = { title: cleanTitle(), url: location.href };
    if (key && !timer) timer = setTimeout(save, SAVE_DELAY_MS);
  }
  async function save() {
    clearTimeout(timer);
    timer = null;
    const savedKey = key;
    if (!key || !entries.some((h) => !h.old) || !worthSaving()) return;
    try {
      const seen = new Set();
      const lines = [];
      for (const h of entries) {
        const id = h.text + '|' + Math.round(h.t / 5);
        if (seen.has(id)) continue;
        seen.add(id);
        lines.push({
          x: h.text,
          t: Math.round(h.t * 10) / 10,
          tr: h.translation || '',
          n: h.notes || [],
          ex: h.explanation || '',
          h: h.hard || [],
        });
      }
      const wanted = new Set(lines.map((l) => l.x));
      (activeCues() || []).forEach((c) => wanted.add(c.text));
      const cache = [];
      for (const [t, v] of lineCache)
        if (wanted.has(t) && v && v.translation) cache.push([t, v.translation, v.notes || [], v.hard || []]);
      const idioms = new Set(lines.flatMap((l) => l.n.map((n) => norm(n.phrase)))).size;
      const rec = {
        key: savedKey,
        ...meta,
        updated: Date.now(),
        target: subctxTarget(settings),
        level: settings.level,
        src: srcLang(),
        lines: lines.slice(-MAX_LINES),
        cache: cache.slice(-MAX_CACHE),
      };
      recorded = true;
      const { episodes = [] } = await chrome.storage.local.get({ episodes: [] });
      const idx = episodes.filter((e) => e.key !== savedKey);
      idx.unshift({
        key: savedKey,
        title: rec.title,
        url: rec.url,
        updated: rec.updated,
        count: rec.lines.length,
        idioms,
      });
      const drop = idx.splice(MAX_EPISODES);
      await chrome.storage.local.set({ ['ep:' + savedKey]: rec, episodes: idx });
      if (drop.length) await chrome.storage.local.remove(drop.map((e) => 'ep:' + e.key));
    } catch (e) {
      warn(e);
    }
  }
  async function load(k) {
    try {
      const rec = (await chrome.storage.local.get('ep:' + k))['ep:' + k];
      if (!rec || k !== key) return;
      recorded = true;
      const same = (rec.target || 'uk') === subctxTarget(settings) && (rec.level || '') === settings.level;
      if (same)
        for (const [t, tr, n, h] of rec.cache || [])
          if (!lineCache.has(t)) lineCache.set(t, { translation: tr, notes: n, hard: h || [] });
      const restored = (rec.lines || []).map((l) => ({
        id: nextId++,
        text: l.x,
        t: l.t,
        translation: l.tr,
        notes: l.n,
        explanation: l.ex,
        hard: l.h || [],
        old: true,
        foreign: !same,
      }));
      if (same)
        for (const l of rec.lines || [])
          if (l.tr && !lineCache.has(l.x))
            lineCache.set(l.x, { translation: l.tr, notes: l.n, hard: l.h || [] });
      const fresh = entries.splice(0);
      for (const e of [...fresh, ...restored])
        if (!findKnown(e.text, e.t)) entries.splice(placeFor(e.t), 0, e);
      renderPanelList();
    } catch (e) {
      warn(e);
    }
  }
  function reset() {
    everLive = false;
    lastShownAt = 0;
    recorded = false;
    detected = '';
    staleText = lastRaw;
    entries.length = 0;
    current = null;
    pendingCue = null;
    for (let i = transcripts.length - 1; i >= 0; i--)
      if (Date.now() - transcripts[i].at > 60000) transcripts.splice(i, 1);
    renderPanelList();
    renderLine();
  }
  function check() {
    const k = episodeKey();
    if (k === key) return;
    if (key) {
      save();
      reset();
    }
    key = k;
    if (k) load(k);
  }
  return {
    start() {
      check();
      setInterval(check, URL_CHECK_MS);
      window.addEventListener('pagehide', save);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) save();
      });
    },
    dirty,
    get key() {
      return key;
    },
    title: cleanTitle,
  };
})();
