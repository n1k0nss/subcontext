const inflight = new Map();
const failCount = new Map();
const skipPrefetch = (t) => lineCache.has(t) || inflight.has(t) || (failCount.get(t) || 0) >= 2;

const normNotes = (n) =>
  (Array.isArray(n) ? n : [])
    .map((x) => ({ phrase: x.phrase || x.p || '', meaning: x.meaning || x.m || '' }))
    .filter((x) => x.phrase && x.meaning);

const normHard = (h) =>
  (Array.isArray(h) ? h : [])
    .map((x) =>
      typeof x === 'string' ? { w: x, m: '' } : { w: String((x && x.w) || ''), m: String((x && x.m) || '') },
    )
    .filter((x) => x.w);

function applyCached(entry) {
  const c = lineCache.get(entry.text);
  if (!c || entry.translation) return false;
  entry.translation = c.translation;
  entry.notes = c.notes || [];
  entry.hard = c.hard || [];
  entry.loading = false;
  entry.error = '';
  return true;
}

function batchTranslate(texts, before) {
  const todo = [...new Set(texts)].filter((t) => t && !lineCache.has(t) && !inflight.has(t));
  const waits = texts.filter((t) => inflight.has(t)).map((t) => inflight.get(t));
  if (!todo.length) return Promise.all(waits);
  const p = ai('batch', {
    title: document.title.slice(0, 120),
    src: srcLang(),
    level: settings.level,
    before: (before || []).slice(-6),
    lines: todo,
  }).then((r) => {
    const items = Array.isArray(r.items) ? r.items : [];
    const byNum = new Map();
    const numbered = items.length && items.every((it) => it && Number.isFinite(+it.i));
    if (numbered)
      items.forEach((it) => {
        if (!byNum.has(+it.i)) byNum.set(+it.i, it);
      });
    else if (items.length === todo.length) items.forEach((it, k) => byNum.set(k + 1, it));
    todo.forEach((t, k) => {
      const it = byNum.get(k + 1);
      const tr = it && (typeof it === 'string' ? it : it.t || it.translation);
      if (tr && String(tr).trim())
        lineCache.set(t, {
          translation: String(tr).trim(),
          notes: normNotes(it.n || it.notes),
          hard: normHard(it.h),
        });
      else failCount.set(t, (failCount.get(t) || 0) + 1);
    });
    for (const e of entries) if (todo.includes(e.text) && applyCached(e)) updateEntry(e);
    store.dirty();
  });
  todo.forEach((t) => inflight.set(t, p));
  p.catch(() => {}).finally(() => todo.forEach((t) => inflight.delete(t)));
  return Promise.all([p, ...waits]);
}
