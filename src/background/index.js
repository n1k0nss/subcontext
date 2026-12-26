if (typeof importScripts === 'function') {
  importScripts(
    '/src/shared/defaults.js',
    '/src/shared/languages.js',
    '/src/shared/utils.js',
    '/src/shared/pages.js',
    '/src/shared/models.js',
    '/src/shared/sites.js',
    '/src/shared/i18n/uk.js',
    '/src/shared/i18n/en.js',
    '/src/shared/i18n/i18n.js',
    '/src/background/settings.js',
    '/src/background/migrations.js',
    '/src/background/badge.js',
    '/src/background/library.js',
    '/src/background/quick.js',
    '/src/background/sites.js',
    '/src/background/ai/prompts.js',
    '/src/background/ai/providers.js',
    '/src/background/ai/rate-limit.js',
    '/src/background/ai/handler.js',
  );
}

chrome.storage.onChanged.addListener((ch, area) => {
  if (['uiLang', 'provider', 'apiKey', 'consent'].some((k) => k in ch)) updateBadge();
  if ((area === 'local' && ch.apiKey) || (area === 'sync' && (ch.provider || ch.baseUrl))) {
    resetLimits();
  }
});

chrome.runtime.onStartup.addListener(updateBadge);

chrome.runtime.onInstalled.addListener(async (info) => {
  if (info.reason === 'update') await mergePauseSettings();
  if (info.reason === 'update' && parseInt(info.previousVersion, 10) < 2) await migrateTo2();
  updateBadge();
  syncSiteScripts();
  if (info.reason === 'install' || (info.reason === 'update' && !(await hasConsent())))
    chrome.tabs.create({ url: pageUrl('welcome') });
});

async function togglePanelInActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab) chrome.tabs.sendMessage(tab.id, { type: 'toggle-panel' }).catch(() => {});
}

chrome.commands.onCommand.addListener((cmd) => {
  if (cmd === 'toggle-panel') togglePanelInActiveTab();
});

const HANDLERS = {
  quick: (m) => handleQuick(m.kind, m.data),
  ai: (m) => handleAi(m.task, m.data),
  models: () => listModels(),
  vocab: (m) => queued(() => vocabOp(m)),
  stat: (m) => queued(() => addStats(m.data)),
  syncSites: () => syncSiteScripts(),
};

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'openHistory') {
    chrome.tabs.create({ url: pageUrl('library', msg.key) });
    return;
  }
  if (msg.type === 'openSetup') {
    chrome.tabs.create({ url: pageUrl('welcome', 'key') });
    return;
  }
  if (msg.type === 'toggle-panel-active-tab') {
    togglePanelInActiveTab();
    return;
  }
  if (msg.type === 'broadcast') {
    if (sender.tab && msg.payload) chrome.tabs.sendMessage(sender.tab.id, msg.payload).catch(() => {});
    return;
  }
  const h = Object.prototype.hasOwnProperty.call(HANDLERS, msg.type) && HANDLERS[msg.type];
  if (!h) return;
  Promise.resolve()
    .then(() => h(msg))
    .then((result) => sendResponse({ ok: true, result }))
    .catch((e) => sendResponse({ ok: false, error: String((e && e.message) || e) }));
  return true;
});

chrome.permissions.onAdded.addListener(syncSiteScripts);
chrome.permissions.onRemoved.addListener(syncSiteScripts);

moveKeyToLocal();
updateBadge();
