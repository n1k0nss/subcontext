var I18N = (() => {
  const STRINGS = { uk: SUBCTX_STRINGS_UK, en: SUBCTX_STRINGS_EN };
  const api = {
    lang: 'en',
    set(ui) {
      api.lang = ui in STRINGS ? ui : /^uk/i.test(navigator.language || '') ? 'uk' : 'en';
    },
    t(key, vars) {
      let s = STRINGS[api.lang][key] ?? key;
      if (Array.isArray(s)) {
        const n = Number(vars && vars.n) || 0;
        const f = new Intl.PluralRules(api.lang).select(n);
        s = s.length === 2 ? s[f === 'one' ? 0 : 1] : s[f === 'one' ? 0 : f === 'few' ? 1 : 2];
      }
      return s.replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : m));
    },
    apply(root) {
      root.querySelectorAll('[data-i18n]').forEach((el) => {
        el.textContent = api.t(el.dataset.i18n);
      });
      root.querySelectorAll('[data-i18n-title]').forEach((el) => {
        el.title = api.t(el.dataset.i18nTitle);
        el.setAttribute('aria-label', el.title);
      });
      root.querySelectorAll('[data-i18n-ph]').forEach((el) => {
        el.placeholder = api.t(el.dataset.i18nPh);
      });
    },
    needsSetup: (e) => /^(NO_KEY|NO_CONSENT|BAD_KEY|NO_MODEL)$/.test(String((e && e.message) || e)),
    errText(e) {
      const m = String((e && e.message) || e);
      const local = m.match(/^RATE_LOCAL:(\d+)/);
      if (local) return api.t('e_ratelocal', { n: local[1] });
      const k = {
        NO_KEY: 'e_nokey',
        NO_CONSENT: 'e_noconsent',
        BAD_KEY: 'e_badkey',
        NO_MODEL: 'e_nomodel',
        RATE_SERVICE: 'e_rate',
        NETWORK: 'e_network',
        BAD_FORMAT: 'e_format',
        NO_REPLY: 'e_reload',
        RELOAD: 'e_reload',
      }[m];
      return k ? api.t(k) : api.t('e_other', { m });
    },
  };
  api.set('auto');
  return api;
})();
var t = I18N.t;
