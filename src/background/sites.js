const SCRIPT_IDS = ['subctx-main', 'subctx-iso'];
let siteQueue = Promise.resolve();

function syncSiteScripts() {
  siteQueue = siteQueue
    .then(async () => {
      const sites = await userSites();
      const existing = await chrome.scripting
        .getRegisteredContentScripts({ ids: SCRIPT_IDS })
        .catch(() => []);
      if (existing.length)
        await chrome.scripting.unregisterContentScripts({ ids: existing.map((x) => x.id) });
      if (!sites.length) return;
      const common = {
        matches: sites,
        allFrames: true,
        runAt: 'document_start',
        persistAcrossSessions: true,
      };
      const main = MANIFEST.content_scripts.find((c) => c.world === 'MAIN'),
        iso = MANIFEST.content_scripts.find((c) => c.world !== 'MAIN');
      await chrome.scripting.registerContentScripts([
        { ...common, id: 'subctx-main', js: main.js, world: 'MAIN' },
        { ...common, id: 'subctx-iso', js: iso.js },
      ]);
    })
    .catch((e) => console.warn('SubContext: site scripts', e));
  return siteQueue;
}
