async function getSettings() {
  const s = await chrome.storage.sync.get(SUBCTX_DEFAULTS);
  const { apiKey } = await chrome.storage.local.get({ apiKey: '' });
  return { ...SUBCTX_DEFAULTS, ...s, apiKey: apiKey || s.apiKey || '' };
}

async function hasConsent() {
  return !!(await chrome.storage.local.get({ consent: false })).consent;
}
