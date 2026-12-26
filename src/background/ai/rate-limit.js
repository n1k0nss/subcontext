let reqTimes = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadTimes() {
  if (!reqTimes) {
    const saved = (await chrome.storage.session.get({ reqTimes: [] })).reqTimes || [];
    if (!reqTimes) reqTimes = saved;
  }
  return reqTimes;
}

function saveTimes() {
  chrome.storage.session.set({ reqTimes }).catch(() => {});
}

async function serviceSaidStop() {
  await loadTimes();
  const n = Date.now();
  while (reqTimes.length < 1000) reqTimes.push(n);
  saveTimes();
}

async function takeSlot(s, task) {
  const limit = Math.max(1, Number(s.rpmLimit) || 14);
  const isBatch = task === 'batch';
  const cap = isBatch ? Math.max(1, limit - 3) : limit;
  for (let tries = 0; ; tries++) {
    await loadTimes();
    const now = Date.now();
    while (reqTimes.length && now - reqTimes[0] > 60000) reqTimes.shift();
    if (reqTimes.length < cap) {
      reqTimes.push(now);
      saveTimes();
      return;
    }
    const wait = 60000 - (now - reqTimes[reqTimes.length - cap]) + 100;
    if (!isBatch || wait > 20000 || tries > 2) throw new Error('RATE_LOCAL:' + Math.ceil(wait / 1000));
    await sleep(wait);
  }
}

function resetTimes() {
  reqTimes = [];
  saveTimes();
}
