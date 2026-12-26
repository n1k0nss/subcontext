const PRESETS = [
  ['OpenAI', 'https://api.openai.com/v1'],
  ['OpenRouter', 'https://openrouter.ai/api/v1'],
  ['Groq', 'https://api.groq.com/openai/v1'],
  ['Ollama', 'http://localhost:11434/v1'],
];

const LOCAL_HOST =
  /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|[^.]+\.local)$/;
const isSafeApiUrl = (url) =>
  url.protocol === 'https:' || (url.protocol === 'http:' && LOCAL_HOST.test(url.hostname));

async function aiConnect(el, onChange) {
  let saved = await syncGet();
  saved.apiKey = (await chrome.storage.local.get({ apiKey: '' })).apiKey;
  let { apiOrigins } = await chrome.storage.local.get({ apiOrigins: [] });
  let prov = saved.provider,
    models = [];

  function render() {
    const mine = prov === saved.provider;
    const item = (v, title, d) =>
      `<label><input type="radio" name="provider" value="${v}"${v === prov ? ' checked' : ''}><div><b>${esc(title)}</b><small>${esc(t(d))}</small></div></label>`;
    const link = (href, key) =>
      `<a class="button" href="${href}" target="_blank" rel="noopener">${esc(t(key))}${subctxIcon('open')}</a>`;
    const how = {
      gemini: `<ol class="how"><li><span>${esc(t('ai_g1'))}</span>${link('https://aistudio.google.com/apikey', 'ai_g_open')}</li><li><span>${esc(t('ai_g2'))}</span></li><li><span>${esc(t('ai_g3'))}</span></li></ol>`,
      anthropic: `<ol class="how"><li><span>${esc(t('ai_a1'))}</span>${link('https://console.anthropic.com/settings/keys', 'ai_a_open')}</li><li><span>${esc(t('ai_paste'))}</span></li></ol>`,
      custom: `<div class="field"><span>${esc(t('ai_c1'))}</span><div class="chips">${PRESETS.map(([n, u]) => `<button type="button" data-url="${u}">${n}</button>`).join('')}</div></div>
        <label class="field"><span>${esc(t('ai_base'))}</span><input type="text" class="f-url" placeholder="https://api.example.com/v1" value="${esc(mine ? saved.baseUrl : '')}"></label><p class="small mut ollama" style="margin-top:8px" hidden>${esc(t('ai_c_ollama'))}</p>`,
    }[prov];
    const model = mine ? saved.model : '';
    const modelField =
      prov === 'custom'
        ? `<input type="text" class="f-model" list="models" value="${esc(model)}" placeholder="${esc(t('ai_model_pick'))}"><datalist id="models"></datalist>`
        : '<select class="f-model"></select>';
    el.classList.add('ai');
    el.innerHTML = `<div class="prov">${item('gemini', 'Google Gemini', 'ai_gemini_d')}${item('anthropic', 'Anthropic Claude', 'ai_anthropic_d')}${item('custom', t('ai_custom_t'), 'ai_custom_d')}</div>
      ${how}
      <label class="field"><span>${esc(t('ai_model'))}</span>${modelField}</label>
      <label class="field"><span>${esc(t('ai_key'))}</span></label>
      <div class="keyrow"><input type="password" class="f-key" autocomplete="off" spellcheck="false" aria-label="${esc(t('ai_key'))}" placeholder="${esc(t('ai_key_ph'))}" value="${esc(mine ? saved.apiKey : '')}"><button type="button" class="primary go"></button></div>
      <p class="small mut" style="margin-top:8px">${esc(t('ai_key_safe'))}${prov === 'gemini' ? ' ' + esc(t('ai_g_note')) : ''}</p>
      <div class="msg" role="status"></div>`;
    fillModels(model);
    label();
    ollamaHint();
  }
  const q = (s) => el.querySelector(s);
  function label() {
    q('.go').textContent = t(
      prov === saved.provider && saved.apiKey && q('.f-key').value.trim() === saved.apiKey
        ? 'ai_check'
        : 'ai_connect',
    );
  }
  function ollamaHint() {
    const h = q('.ollama');
    if (h) h.hidden = !/:11434/.test(q('.f-url').value);
  }
  function fillModels(value) {
    const f = q('.f-model');
    const opts = (list) => list.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join('');
    if (prov === 'custom') {
      q('#models').innerHTML = opts(models);
      return;
    }
    const list = value && !models.includes(value) ? [value, ...models] : models;
    f.innerHTML =
      `<option value="">${esc(t('ai_model_def', { m: DEFAULT_MODEL[prov] }))}</option>` + opts(list);
    f.value = value || '';
    f.title = models.length ? '' : t('ai_model_hint');
  }
  function msg(text, cls) {
    const m = q('.msg');
    m.textContent = text;
    m.className = 'msg ' + (cls || '');
  }
  async function loadModels() {
    try {
      models = await ask({ type: 'models' });
    } catch (_) {
      models = [];
    }
    if (prov === saved.provider) fillModels(q('.f-model').value.trim());
  }

  async function connect() {
    const key = q('.f-key').value.trim(),
      model = q('.f-model').value.trim();
    let baseUrl = saved.baseUrl;
    if (prov !== 'custom' && !key) return msg(t('ai_need_key'), 'bad');
    if (prov === 'custom') {
      baseUrl = q('.f-url').value.trim().replace(/\/+$/, '');
      let origin;
      try {
        const url = new URL(baseUrl);
        if (!isSafeApiUrl(url)) return msg(t('ai_insecure_url'), 'bad');
        origin = url.origin + '/*';
      } catch (_) {
        return msg(t('ai_bad_url'), 'bad');
      }
      if (!NOT_SITES.has(origin)) {
        apiOrigins = [...new Set([...apiOrigins, origin])];
        chrome.storage.local.set({ apiOrigins });
        if (!(await chrome.permissions.request({ origins: [origin] })))
          return msg(t('ai_no_perm', { o: origin.replace('/*', '') }), 'bad');
      }
    }
    msg(t('ai_checking'));
    q('.go').disabled = true;
    await chrome.storage.local.set({ apiKey: key });
    await syncSet({ provider: prov, baseUrl, model });
    saved = { ...saved, provider: prov, baseUrl, model, apiKey: key };
    let ok = false;
    try {
      await loadModels();
      const r = await ask({
        type: 'ai',
        task: 'line',
        data: {
          test: true,
          src: 'en',
          title: 'Friends',
          before: ['So, how’s the new job?'],
          line: 'Honestly? It’s a dead end.',
          after: [],
        },
      });
      msg(t('ai_ok', { x: r.translation }), 'ok');
      ok = true;
    } catch (e) {
      msg(I18N.errText(e), 'bad');
    }
    q('.go').disabled = false;
    label();
    onChange && onChange(ok);
  }

  el.addEventListener('change', (e) => {
    if (e.target.name === 'provider') {
      prov = e.target.value;
      models = [];
      render();
      el.querySelector(`[value="${prov}"]`).focus();
      if (prov === saved.provider) loadModels();
    } else if (e.target.classList.contains('f-model') && prov === saved.provider && saved.apiKey) {
      saved.model = e.target.value.trim();
      syncSet({ model: saved.model });
    }
  });
  el.addEventListener('input', () => {
    label();
    ollamaHint();
  });
  el.addEventListener('click', (e) => {
    const u = e.target.closest('[data-url]');
    if (u) {
      q('.f-url').value = u.dataset.url;
      ollamaHint();
    }
    if (e.target.closest('.go')) connect();
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('f-key')) connect();
  });
  render();
  if (saved.apiKey || saved.provider === 'custom') loadModels();
  return { render };
}
