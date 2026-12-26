let step = 0,
  settings,
  consent = false,
  hasKey = false,
  conn;

function show(n) {
  if (n >= 2 && !consent) n = 1;
  step = n;
  $('hero').hidden = n > 0;
  document.querySelectorAll('[data-step]').forEach((el) => {
    el.hidden = +el.dataset.step !== n;
  });
  document.querySelectorAll('#steps li').forEach((li, i) => {
    li.className = i < n ? 'done' : i === n ? 'now' : '';
    const b = li.firstElementChild;
    b.disabled = i >= 2 && !consent;
    if (i === n) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  });
  if (n === 3) {
    $('doneT').textContent = t(hasKey ? 'w4_h' : 'w4_h_noai');
    $('doneP').textContent =
      (hasKey ? '' : t('w4_noai') + ' ') + t('w4_try', { key: lineKeyLabel(settings.lineKey) });
    quickModel($('model'));
  }
}

function sync() {
  $('consent').checked = consent;
  $('need').hidden = consent;
  $('agree').disabled = !consent;
  $('keyNext').disabled = !hasKey;
  $('skip').hidden = hasKey;
}

function langs() {
  $('uiLang').value = settings.uiLang;
  fillLangs($('sourceLang'), settings.sourceLang, t('lang_auto'));
  fillLangs($('target'), subctxTarget(settings));
}

(async () => {
  settings = await initPage();
  const l = await chrome.storage.local.get({ consent: false, apiKey: '' });
  consent = l.consent;
  hasKey = !!l.apiKey || (settings.provider === 'custom' && !!settings.baseUrl);
  langs();
  conn = await aiConnect($('conn'), (ok) => {
    hasKey = ok;
    sync();
    if (ok) $('keyNext').focus();
  });
  sync();
  show(location.hash === '#key' ? 2 : 0);

  $('uiLang').addEventListener('change', async () => {
    settings.uiLang = $('uiLang').value;
    await syncSet({ uiLang: settings.uiLang });
    I18N.set(settings.uiLang);
    localize();
    langs();
    conn.render();
    show(step);
  });
  $('sourceLang').addEventListener('change', () => {
    settings.sourceLang = $('sourceLang').value;
    syncSet({ sourceLang: settings.sourceLang });
  });
  $('target').addEventListener('change', () => {
    settings.target = $('target').value;
    syncSet({ target: settings.target });
  });
  $('consent').addEventListener('change', async () => {
    consent = $('consent').checked;
    await chrome.storage.local.set({ consent });
    sync();
    show(step);
  });
  document.querySelectorAll('[data-go]').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.go === '1' && step === 0)
        syncSet({ target: $('target').value, sourceLang: $('sourceLang').value });
      show(+b.dataset.go);
      scrollTo(0, 0);
    }),
  );
  document.querySelectorAll('#steps button').forEach((b, i) => b.addEventListener('click', () => show(i)));

  const pop = $('pop');
  const say = (html) => {
    pop.innerHTML = html;
    pop.classList.toggle('on', !!html);
  };
  for (const [on, off] of [
    ['mouseenter', 'mouseleave'],
    ['focus', 'blur'],
  ]) {
    $('demoW').addEventListener(on, () => say(`<b>call it a day</b> — ${esc(t('w4_word'))}`));
    $('demoW').addEventListener(off, () => say(''));
  }
  addEventListener('keydown', (e) => {
    if (step === 3 && e.key === settings.lineKey) {
      e.preventDefault();
      say(esc(t('w4_line')));
    }
  });
  addEventListener('keyup', (e) => {
    if (step === 3 && e.key === settings.lineKey) {
      e.preventDefault();
      say('');
    }
  });
})();
