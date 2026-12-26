async function quickModel(el) {
  const s = await syncGet();
  const pair = {
    sourceLanguage: s.sourceLang === 'auto' ? 'en' : s.sourceLang,
    targetLanguage: subctxTarget(s),
  };
  el.classList.add('qm');
  el.innerHTML = `<div class="lbl"><b>${esc(t('qm_t'))}</b><span class="mut small">${esc(t('qm_b'))}</span></div><span class="pill ok" hidden>${esc(t('qm_ready'))}</span><button type="button" hidden>${esc(t('qm_dl'))}</button>`;
  const text = el.querySelector('.small'),
    btn = el.querySelector('button'),
    pill = el.querySelector('.pill');
  if (!('Translator' in self)) {
    text.textContent = t('qm_nosupport');
    return;
  }
  if (pair.sourceLanguage === pair.targetLanguage) {
    text.textContent = t('qm_same');
    return;
  }
  let a = 'unavailable';
  try {
    a = await Translator.availability(pair);
  } catch (_) {}
  if (a === 'unavailable') {
    text.textContent = t('qm_nolang');
    return;
  }
  pill.hidden = a !== 'available';
  btn.hidden = a === 'available';
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    text.textContent = t('qm_progress', { n: 0 });
    try {
      await Translator.create({
        ...pair,
        monitor(m) {
          m.addEventListener('downloadprogress', (e) => {
            text.textContent = t('qm_progress', { n: Math.round(e.loaded * 100) });
          });
        },
      });
      btn.hidden = true;
      pill.hidden = false;
      text.textContent = t('qm_b');
    } catch (e) {
      text.textContent = t('qm_fail', { m: e.message });
      btn.disabled = false;
    }
  });
}
