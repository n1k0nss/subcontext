const TOGGLES = ['enabled', 'autoTranslate', 'autoPause', 'pauseOnHover'];
const go = (name, hash) => {
  chrome.tabs.create({ url: pageUrl(name, hash) });
  window.close();
};

function matchPattern(pattern, url) {
  const m = pattern.match(/^(\*|https?):\/\/(\*|(?:\*\.)?[^/]+)(\/.*)$/);
  if (!m) return false;
  const [, scheme, host] = m;
  if (scheme !== '*' && scheme + ':' !== url.protocol) return false;
  if (host === '*') return true;
  if (host.startsWith('*.')) return url.hostname === host.slice(2) || url.hostname.endsWith(host.slice(1));
  return url.host === host;
}

(async () => {
  const s = await initPage();
  const paint = () => {
    $('state').textContent = t($('enabled').checked ? 'on' : 'off');
    $('toggles').classList.toggle('off', !$('enabled').checked);
  };
  for (const k of TOGGLES) {
    $(k).checked = !!s[k];
    $(k).addEventListener('change', () => {
      syncSet({ [k]: $(k).checked });
      paint();
    });
  }
  paint();
  fillLangs($('sourceLang'), s.sourceLang, t('lang_auto_short'));
  fillLangs($('target'), subctxTarget(s));
  for (const k of ['sourceLang', 'target'])
    $(k).addEventListener('change', () => syncSet({ [k]: $(k).value }));

  const l = await chrome.storage.local.get({ apiKey: '', consent: false });
  if (!l.consent || !(l.apiKey || (s.provider === 'custom' && s.baseUrl))) {
    $('ctaT').textContent = t(l.consent ? 'pop_noai_t' : 'pop_noconsent_t');
    $('ctaB').textContent = t(l.consent ? 'pop_noai_b' : 'pop_noconsent_b');
    $('cta').hidden = false;
  }
  $('setup').addEventListener('click', () => go('welcome', l.consent ? 'key' : ''));
  $('vocab').addEventListener('click', () => go('library', 'vocab'));
  $('hist').addEventListener('click', () => go('library'));
  $('opts').addEventListener('click', () => go('options'));
  $('panel').addEventListener('click', () => {
    send({ type: 'toggle-panel-active-tab' });
    window.close();
  });
  site();
})();

async function site() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let url;
  try {
    url = new URL(tab.url);
  } catch (_) {
    url = null;
  }
  if (!url || !/^https?:$/.test(url.protocol)) {
    $('panel').disabled = true;
    return;
  }
  const state = (on) => {
    $('siteState').textContent = t(on ? 'pop_site_on' : 'pop_site_off');
    $('siteState').className = 'pill' + (on ? ' ok' : '');
    $('panel').disabled = !on;
  };
  $('host').textContent = url.hostname.replace(/^www\./, '');
  $('site').hidden = false;
  if (BUILTIN_SITES.some((p) => matchPattern(p, url))) return state(true);
  const origin = url.origin + '/*';
  const all = await chrome.permissions.contains({ origins: ['<all_urls>'] });
  const on = all || (await chrome.permissions.contains({ origins: [origin] }));
  state(on);
  if (all) return;
  const origins = [origin];
  if (!on) {
    try {
      const [r] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () =>
          [...document.querySelectorAll('iframe[src]')]
            .filter((f) => {
              const b = f.getBoundingClientRect();
              return b.width >= 300 && b.height >= 150;
            })
            .map((f) => f.src),
      });
      for (const src of (r && r.result) || []) {
        try {
          const u = new URL(src);
          if (/^https?:$/.test(u.protocol)) origins.push(u.origin + '/*');
        } catch (_) {}
      }
    } catch (_) {}
  }
  const btn = $('siteBtn');
  btn.hidden = false;
  btn.textContent = t(on ? 'pop_site_disable' : 'pop_site_enable');
  btn.classList.toggle('primary', !on);
  btn.addEventListener('click', async () => {
    if (on) await chrome.permissions.remove({ origins: [origin] });
    else if (!(await chrome.permissions.request({ origins: [...new Set(origins)] }))) return;
    await send({ type: 'syncSites' });
    chrome.tabs.reload(tab.id);
    window.close();
  });
}
