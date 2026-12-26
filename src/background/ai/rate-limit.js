const MINUTE = 60000;
const RESERVED_FOR_WORDS = 3;
const MAX_BATCH_WAIT = 20000;
const MAX_BATCH_TRIES = 3;

let limits = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function loadLimits() {
  if (!limits) {
    const saved = (await chrome.storage.session.get('limits')).limits;
    limits ??= saved || { times: [], pausedUntil: 0 };
  }
  return limits;
}

function saveLimits() {
  chrome.storage.session.set({ limits }).catch((e) => console.warn('SubContext:', e));
}

async function pauseRequests() {
  (await loadLimits()).pausedUntil = Date.now() + MINUTE;
  saveLimits();
}

function resetLimits() {
  limits = { times: [], pausedUntil: 0 };
  saveLimits();
}

function waitTime(cap) {
  const now = Date.now();
  limits.times = limits.times.filter((time) => now - time <= MINUTE);
  const { times, pausedUntil } = limits;
  if (pausedUntil > now) return pausedUntil - now;
  return times.length < cap ? 0 : MINUTE - (now - times[times.length - cap]) + 100;
}

async function takeSlot(s, task) {
  const limit = Math.max(1, Number(s.rpmLimit) || SUBCTX_DEFAULTS.rpmLimit);
  const isBatch = task === 'batch';
  const cap = isBatch ? Math.max(1, limit - RESERVED_FOR_WORDS) : limit;
  for (let tries = 1; ; tries++) {
    await loadLimits();
    const wait = waitTime(cap);
    if (!wait) {
      limits.times.push(Date.now());
      saveLimits();
      return;
    }
    if (!isBatch || wait > MAX_BATCH_WAIT || tries > MAX_BATCH_TRIES)
      throw new Error('RATE_LOCAL:' + Math.ceil(wait / 1000));
    await sleep(wait);
  }
}
