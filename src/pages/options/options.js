let settings, conn, toastTimer;

function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 1400);
}

let saveTimer,
  pending = {};

function save(o) {
  Object.assign(settings, o);
  Object.assign(pending, o);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const p = pending;
    pending = {};
    await syncSet(p);
    toast(t('s_saved'));
  }, 250);
}

addEventListener('pagehide', () => {
  if (Object.keys(pending).length) syncSet(pending);
});

const keyName = (code) => code.replace(/^(Key|Digit)/, '').replace(/^Arrow/, '');

function paint() {
  for (const k in SUBCTX_DEFAULTS) {
    const el = $(k);
    if (!el || !/^(INPUT|SELECT)$/.test(el.tagName)) continue;
    if (el.type === 'checkbox') el.checked = !!settings[k];
    else if (!['sourceLang', 'target'].includes(k)) el.value = settings[k];
  }
  document.querySelectorAll('[data-seg]').forEach((g) => {
    const i = g.querySelector(`input[value="${settings[g.dataset.seg]}"]`);
    if (i) i.checked = true;
  });
  document.querySelectorAll('[data-key]').forEach((b) => {
    b.textContent = keyName(settings[b.dataset.key]);
  });
  $('keys').style.opacity = settings.hotkeys ? '' : '.5';
  $('altk').textContent = lineKeyLabel('Alt');
  $('panelKey').textContent = lineKeyLabel('Alt') + ' + S';
  look();
}

function look() {
  document.querySelectorAll('input[type=range]').forEach((r) => {
    r.style.setProperty('--fill', ((r.value - r.min) / (r.max - r.min)) * 100 + '%');
    r.nextElementSibling.textContent = r.value + (r.id === 'bgOpacity' ? '%' : ' px');
  });
  const p = $('preview').firstElementChild;
  p.style.color = settings.subColor;
  p.style.fontSize = settings.fontSize + 'px';
  p.style.background =
    settings.bgColor +
    Math.round(settings.bgOpacity * 2.55)
      .toString(16)
      .padStart(2, '0');
  $('preview').classList.toggle('top', settings.position === 'top');
}

function langs() {
  fillLangs($('sourceLang'), settings.sourceLang, t('lang_auto'));
  fillLangs($('target'), subctxTarget(settings));
}

async function local() {
  const l = await chrome.storage.local.get({ consent: false, apiKey: '' });
  const s = await syncGet();
  const on = l.consent && (!!l.apiKey || (s.provider === 'custom' && !!s.baseUrl));
  $('consent').checked = l.consent;
  $('aiState').textContent = t(on ? 'ai_status_on' : 'ai_status_off');
  $('aiState').className = 'pill' + (on ? ' ok' : '');
}

async function sites() {
  const all = await chrome.permissions.contains({ origins: ['<all_urls>'] });
  $('allSites').checked = all;
  const list = (await userSites()).filter((o) => o !== '<all_urls>').sort();
  const box = $('siteList');
  box.innerHTML = list.length ? '' : `<span class="mut">${esc(t('s_sites_none'))}</span>`;
  for (const o of list) {
    const row = document.createElement('div');
    row.className = 'site';
    row.innerHTML = `<span>${esc(o.replace(/^(\*|https?):\/\//, '').replace(/\/\*$/, ''))}</span><button type="button">${esc(t('s_remove'))}</button>`;
    row.lastElementChild.addEventListener('click', async () => {
      await chrome.permissions.remove({ origins: [o] });
      await send({ type: 'syncSites' });
      sites();
    });
    box.append(row);
  }
}

(async () => {
  settings = await initPage();
  langs();
  paint();
  local();
  sites();
  quickModel($('model'));
  conn = await aiConnect($('conn'), local);
  if (location.hash)
    document.querySelector(CSS.escape ? '#' + CSS.escape(location.hash.slice(1)) : 'body')?.scrollIntoView();

  document.querySelector('main').addEventListener('input', (e) => {
    const k = e.target.id;
    if (e.target.type === 'range' || e.target.type === 'color') {
      save({ [k]: e.target.type === 'range' ? +e.target.value : e.target.value });
      look();
    }
  });
  document.querySelector('main').addEventListener('change', async (e) => {
    const el = e.target,
      seg = el.closest('[data-seg]');
    if (seg) {
      save({ [seg.dataset.seg]: el.value });
      look();
      return;
    }
    if (!(el.id in SUBCTX_DEFAULTS) || el.type === 'range' || el.type === 'color') return;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.type === 'number') {
      const n = el.value.trim() === '' ? SUBCTX_DEFAULTS[el.id] : Math.round(+el.value);
      v = el.value = Math.min(+el.max, Math.max(+el.min, n));
      v = +v;
    }
    save({ [el.id]: v });
    if (el.id === 'hotkeys') paint();
    if (el.id === 'uiLang') {
      I18N.set(v);
      localize();
      langs();
      paint();
      local();
      sites();
      conn.render();
      quickModel($('model'));
    }
    if (el.id === 'sourceLang' || el.id === 'target') {
      await syncSet({ [el.id]: v });
      quickModel($('model'));
    }
  });
  $('consent').addEventListener('change', async () => {
    await chrome.storage.local.set({ consent: $('consent').checked });
    toast(t('s_saved'));
    local();
  });
  $('allSites').addEventListener('change', async () => {
    const o = { origins: ['<all_urls>'] };
    await ($('allSites').checked ? chrome.permissions.request(o) : chrome.permissions.remove(o));
    await send({ type: 'syncSites' });
    sites();
  });
  $('resetLook').addEventListener('click', () => {
    const d = {};
    for (const k of ['fontSize', 'subColor', 'bgColor', 'bgOpacity', 'position']) d[k] = SUBCTX_DEFAULTS[k];
    save(d);
    paint();
  });
  $('clearAll').addEventListener('click', async () => {
    if (!confirm(t('s_clear_q'))) return;
    const all = await chrome.storage.local.get(null);
    await chrome.storage.local.remove(
      Object.keys(all).filter(
        (k) => k.startsWith('ep:') || ['episodes', 'vocab', 'stats', 'subSpots', 'ankiKnown'].includes(k),
      ),
    );
    toast(t('s_cleared'));
  });

  document.querySelectorAll('[data-key]').forEach((b) =>
    b.addEventListener('click', () => {
      b.classList.add('rec');
      b.textContent = t('s_press');
      const done = (e) => {
        if (e.type === 'keydown') {
          e.preventDefault();
          e.stopPropagation();
          if (/^(Alt|Control|Shift|Meta)/.test(e.code)) return;
          const other = Object.keys(settings).find(
            (k) => /^key/.test(k) && k !== b.dataset.key && settings[k] === e.code,
          );
          if (e.code !== 'Escape')
            save({ ...(other ? { [other]: settings[b.dataset.key] } : {}), [b.dataset.key]: e.code });
        }
        removeEventListener('keydown', done, true);
        b.removeEventListener('blur', done);
        b.classList.remove('rec');
        paint();
      };
      addEventListener('keydown', done, true);
      b.addEventListener('blur', done);
    }),
  );

  const links = [...document.querySelectorAll('#nav a')];
  const mark = () => {
    const end = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    let cur = links[0];
    for (const a of links)
      if (end || document.querySelector(a.getAttribute('href')).getBoundingClientRect().top < 160) cur = a;
    links.forEach((a) => a.classList.toggle('on', a === cur));
  };
  addEventListener('scroll', mark, { passive: true });
  mark();
  chrome.permissions.onAdded.addListener(sites);
  chrome.permissions.onRemoved.addListener(sites);
})();
