function translateEntry(entry) {
  if (!entry.quick && !entry.translation) {
    quickTranslate(entry.text).then((q) => {
      if (q && !entry.translation) {
        entry.quick = q;
        updateEntry(entry);
      }
    });
  }
  if (entry.translation) return Promise.resolve();
  if (applyCached(entry)) {
    updateEntry(entry);
    return Promise.resolve();
  }
  if (entry.loading) return entry.loadingPromise;
  const i = entries.indexOf(entry);
  const live = entries.slice(Math.max(0, i - 10), i).filter((h) => !h.old);
  const prev = live
    .filter((h) => !h.translation && !lineCache.has(h.text))
    .slice(-8)
    .map((h) => h.text);
  let next = [];
  const cues = activeCues();
  if (cues && settings.prefetch) {
    const k = cues.findIndex((c) => norm(c.text) === norm(entry.text));
    if (k >= 0)
      next = cues
        .slice(k + 1, k + 13)
        .map((c) => c.text)
        .filter((t) => !lineCache.has(t));
  }
  const before = live.filter((h) => !prev.includes(h.text)).map((h) => h.text);
  entry.loading = true;
  entry.error = '';
  updateEntry(entry);
  entry.loadingPromise = batchTranslate([...prev, entry.text, ...next], before)
    .then(() =>
      applyCached(entry) || entry.translation ? null : batchTranslate([entry.text], before.concat(prev)),
    )
    .then(() => {
      if (!applyCached(entry) && !entry.translation) entry.error = errText('BAD_FORMAT');
    })
    .catch((e) => {
      entry.error = errText(e);
      entry.setup = I18N.needsSetup(e);
    })
    .finally(() => {
      entry.loading = false;
      updateEntry(entry);
    });
  return entry.loadingPromise;
}
