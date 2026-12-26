const MANIFEST = chrome.runtime.getManifest();
const ANKI_ORIGIN = 'http://127.0.0.1/*';
const BUILTIN_SITES = MANIFEST.content_scripts.flatMap((c) => c.matches);
const NOT_SITES = new Set([...BUILTIN_SITES, ...MANIFEST.host_permissions, ANKI_ORIGIN]);

async function userSites() {
  const { origins = [] } = await chrome.permissions.getAll();
  const { apiOrigins } = await chrome.storage.local.get({ apiOrigins: [] });
  return origins.filter((o) => !NOT_SITES.has(o) && !apiOrigins.includes(o));
}
