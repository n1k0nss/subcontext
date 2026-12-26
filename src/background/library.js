let queue = Promise.resolve();

function queued(fn) {
  const p = queue.then(fn);
  queue = p.catch(() => {});
  return p;
}

async function vocabOp({ op, item, id }) {
  const { vocab } = await chrome.storage.local.get({ vocab: [] });
  const i = vocab.findIndex((v) => v.id === (id || (item && item.id)));
  if (op === 'add') {
    if (i >= 0) vocab[i] = { ...vocab[i], ...item, added: vocab[i].added };
    else vocab.unshift({ ...item, added: Date.now() });
  } else if (op === 'merge') {
    if (i < 0) return;
    vocab[i] = { ...vocab[i], ...item };
  } else if (op === 'remove' && i >= 0) vocab.splice(i, 1);
  await chrome.storage.local.set({ vocab });
}

async function addStats(d) {
  const { stats } = await chrome.storage.local.get({ stats: {} });
  const day = dayKey(new Date());
  const r = stats[day] || (stats[day] = { lines: 0, looks: 0, sec: 0 });
  for (const k of ['lines', 'looks', 'sec']) r[k] += Math.max(0, Number(d && d[k]) || 0);
  await chrome.storage.local.set({ stats });
}
