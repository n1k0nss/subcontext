const memCache = new Map();

async function handleAi(task, data) {
  const s = await getSettings();
  if (!(await hasConsent())) throw new Error('NO_CONSENT');
  if (!s.apiKey && s.provider !== 'custom') throw new Error('NO_KEY');
  const key = JSON.stringify([task, s.provider, s.baseUrl, s.model, subctxTarget(s), data]);
  if (memCache.has(key) && !data.test) return memCache.get(key);
  const p = buildPrompt(task, data, s);
  await takeSlot(s, task);
  let raw;
  try {
    raw = await callModel(s, p);
  } catch (e) {
    throw e instanceof TypeError ? new Error('NETWORK') : e;
  }
  const result = p.json ? parseJson(raw) : { text: raw.trim() };
  memCache.set(key, result);
  if (memCache.size > 800) memCache.delete(memCache.keys().next().value);
  return result;
}
