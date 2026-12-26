const store = (() => {
  let key = '',
    timer = null,
    sepShown = false;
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
    return new Set(fresh.map((h) => norm(h.text))).size >= 5 && Math.max(...ts) - Math.min(...ts) >= 10;
  }
  let meta = { title: '', url: '' };
  function dirty() {
    if (episodeKey() === key) meta = { title: cleanTitle(), url: location.href };
    if (key && !timer) timer = setTimeout(save, 2500);
  }
  async function save() {
    clearTimeout(timer);
    timer = null;
    const id0 = key;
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
        key: id0,
        ...meta,
        updated: Date.now(),
        target: subctxTarget(settings),
        level: settings.level,
        src: srcLang(),
        lines: lines.slice(-800),
        cache: cache.slice(-2000),
      };
      recorded = true;
      const { episodes = [] } = await chrome.storage.local.get({ episodes: [] });
      const idx = episodes.filter((e) => e.key !== id0);
      idx.unshift({
        key: id0,
        title: rec.title,
        url: rec.url,
        updated: rec.updated,
        count: rec.lines.length,
        idioms,
      });
      const drop = idx.splice(80);
      await chrome.storage.local.set({ ['ep:' + id0]: rec, episodes: idx });
      if (drop.length) await chrome.storage.local.remove(drop.map((e) => 'ep:' + e.key));
    } catch (_) {}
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
      }));
      if (same)
        for (const l of rec.lines || [])
          if (l.tr && !lineCache.has(l.x))
            lineCache.set(l.x, { translation: l.tr, notes: l.n, hard: l.h || [] });
      entries.unshift(...restored);
      renderPanelList();
    } catch (_) {}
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
    hold = false;
    sepShown = false;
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
    init() {
      check();
      setInterval(check, 1000);
      window.addEventListener('pagehide', save);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) save();
      });
    },
    dirty,
    save,
    get key() {
      return key;
    },
    title: cleanTitle,
    get sepShown() {
      return sepShown;
    },
    set sepShown(v) {
      sepShown = v;
    },
  };
})();
