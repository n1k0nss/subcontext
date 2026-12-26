async function moveKeyToLocal() {
  const { apiKey } = await chrome.storage.sync.get({ apiKey: '' });
  if (apiKey) {
    await chrome.storage.local.set({ apiKey });
    await chrome.storage.sync.remove('apiKey');
  }
}

async function migrateTo2() {
  const old = await chrome.storage.sync.get(null);
  const set = {};
  if (!old.uiLang) set.uiLang = 'uk';
  if (!old.target) {
    const name = String(old.targetLang || '')
      .trim()
      .toLowerCase();
    const byName =
      name &&
      SUBCTX_LANGS.find((c) =>
        ['uk', 'en', c].some((l) => String(subctxLangName(c, l)).toLowerCase() === name),
      );
    set.target = byName || old.quickLang || 'uk';
  }
  await chrome.storage.sync.set(set);
  await chrome.storage.sync.remove(['targetLang', 'quickLang']);
}

async function mergePauseSettings() {
  const { autoPause } = await chrome.storage.sync.get('autoPause');
  if (autoPause) await chrome.storage.sync.set({ pauseOnHover: true });
  if (autoPause !== undefined) await chrome.storage.sync.remove('autoPause');
}
