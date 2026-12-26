let settingsReady = null;

function initSettings() {
  settingsReady = chrome.storage.sync.get(SUBCTX_DEFAULTS).then((s) => {
    settings = { ...settings, ...s };
    I18N.set(settings.uiLang);
    applySettings();
  });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && ch.vocab) {
      setVocab(ch.vocab.newValue);
      applyMarks();
    }
    if (area !== 'sync') return;
    const was = { target: subctxTarget(settings), level: settings.level, src: settings.sourceLang };
    for (const k in ch) settings[k] = 'newValue' in ch[k] ? ch[k].newValue : SUBCTX_DEFAULTS[k];
    if (
      was.target !== subctxTarget(settings) ||
      was.level !== settings.level ||
      was.src !== settings.sourceLang
    ) {
      lineCache.clear();
      failCount.clear();
      wordAiCache.clear();
      detected = '';
      for (const e of entries)
        if (!e.old) {
          e.translation = '';
          e.quick = '';
          e.notes = [];
          e.hard = [];
        }
    }
    if (ch.uiLang) {
      I18N.set(settings.uiLang);
      if (root) {
        I18N.apply(root);
        renderPanelList();
      }
    }
    applySettings();
  });
}

function hexA(hex, pct) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex) || [0, '08080a'];
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(100, Number(pct) || 0)) / 100})`;
}

function applySettings() {
  if (lineEl) {
    lineEl.style.setProperty('--sub-fg', settings.subColor);
    lineEl.style.setProperty('--sub-bg', hexA(settings.bgColor, settings.bgOpacity));
  }
  syncControls();
  applyHideTracks();
  applyHideDom();
  if (host) host.style.display = settings.enabled ? '' : 'none';
  renderLine();
}
