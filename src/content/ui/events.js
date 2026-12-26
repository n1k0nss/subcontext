function bindUi() {
  keepPlayerFocus();
  bindLine();
  bindActions();
  isolateFromSite();
  bindAsk();
}

function keepPlayerFocus() {
  root.addEventListener(
    'mousedown',
    (e) => {
      if (e.target.closest && e.target.closest('button,a,.tab')) e.preventDefault();
    },
    true,
  );
  root.addEventListener(
    'click',
    () => {
      const a = root.activeElement;
      if (a && a.tagName !== 'TEXTAREA') a.blur();
    },
    true,
  );
}

function bindLine() {
  lineEl.addEventListener('mouseenter', () => {
    hovering = true;
    if (settings.pauseOnHover && video && !video.paused) {
      video.pause();
      pausedByUs = true;
    }
  });
  lineEl.addEventListener('mouseleave', () => {
    hovering = false;
    clearTimeout(wordTimer);
    if (!(tipWord && tipWord.phrase)) {
      clearTimeout(aiTimer);
      tipRunAi = null;
    }
    hideTipSoon();
    if (pausedByUs && video && video.paused) video.play().catch(() => {});
    pausedByUs = false;
    if (pendingCue)
      setTimeout(() => {
        if (hovering || tipHovered || drag) return;
        if (!pendingCue || hold) return;
        current = pendingCue;
        pendingCue = null;
        renderLine();
        if (altShown) translateEntry(current);
      }, 300);
  });

  lineEl.addEventListener('mouseover', (ev) => {
    const w = ev.target.closest && ev.target.closest('.w');
    clearTimeout(wordTimer);
    if (w !== tipWord && !(tipWord && tipWord.phrase)) {
      clearTimeout(aiTimer);
      tipRunAi = null;
    }
    if (drag) {
      if (w) {
        drag.b = +w.dataset.i;
        markSel(drag.a, drag.b);
      }
      return;
    }
    if (tipWord && tipWord.phrase) {
      clearTimeout(tipHideTimer);
      return;
    }
    if (!w) {
      hideTipSoon();
      return;
    }
    if (w === tipWord) {
      clearTimeout(tipHideTimer);
      return;
    }
    wordTimer = setTimeout(() => showWord(w), 350);
  });

  lineEl.addEventListener('mousedown', (ev) => {
    const w = ev.target.closest && ev.target.closest('.w');
    if (!w || ev.button !== 0) return;
    ev.preventDefault();
    const i = +w.dataset.i;
    clearTimeout(wordTimer);
    if (ev.shiftKey && anchorIdx != null && anchorIdx !== i) {
      showPhrase(anchorIdx, i);
      return;
    }
    drag = { a: i, b: i };
    markSel(i, i);
  });
  window.addEventListener(
    'mouseup',
    () => {
      if (!drag) return;
      const { a, b } = drag;
      drag = null;
      if (a !== b) showPhrase(a, b);
      else {
        anchorIdx = a;
        clearSel();
        const w = wordEls()[a];
        if (w && tipWord === w && tipRunAi) tipRunAi();
        else if (w && tipWord !== w) showWord(w, true);
      }
    },
    true,
  );

  wordTip.addEventListener('mouseenter', () => {
    tipHovered = true;
    clearTimeout(tipHideTimer);
  });
  wordTip.addEventListener('mouseleave', () => {
    tipHovered = false;
    hideTipSoon(150);
  });
}

function bindActions() {
  root.addEventListener('click', (ev) => {
    const a = ev.target.closest('[data-a]');
    if (!a) return;
    ev.stopPropagation();
    const act = a.dataset.a;
    const div = a.closest('[data-id]');
    const entry = div && entries.find((h) => String(h.id) === div.dataset.id);
    if (act === 'panel') togglePanel();
    else if (act === 'close') togglePanel(false);
    else if (act === 'explain' && current) explainEntry(current);
    else if (act === 'setup') chrome.runtime.sendMessage({ type: 'openSetup' });
    else if (act === 'prev') jump(-1);
    else if (act === 'repeat') jump(0);
    else if (act === 'next') jump(1);
    else if (act === 'autopause') chrome.storage.sync.set({ autoPause: !settings.autoPause });
    else if (act === 'sayline' && current) sayLine(current.text);
    else if (act === 'star') toggleStar();
    else if (act === 'allhist') chrome.runtime.sendMessage({ type: 'openHistory', key: store.key });
    else if (act === 'tab') {
      idiomsVisible = a.dataset.tab === 'idioms';
      root.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t === a));
      listEl.hidden = idiomsVisible;
      root.querySelector('.idioms').hidden = !idiomsVisible;
      if (idiomsVisible) renderIdioms();
    } else if (act === 'tr' && entry) translateEntry(entry);
    else if (act === 'ex' && entry) explainEntry(entry);
    else if (act === 'say') say(a.dataset.text);
    else if (act === 'seek' && entry && video) seekTo(entry.t - 0.3);
  });
}

function isolateFromSite() {
  for (const t of ['mousedown', 'mouseup', 'dblclick', 'wheel', 'pointerdown', 'pointerup']) {
    panel.addEventListener(t, (e) => e.stopPropagation());
    lineEl.addEventListener(t, (e) => e.stopPropagation());
    wordTip.addEventListener(t, (e) => e.stopPropagation());
    fab.addEventListener(t, (e) => e.stopPropagation());
  }
}

function bindAsk() {
  const ta = root.querySelector('.ask textarea');
  for (const t of ['keydown', 'keyup', 'keypress']) ta.addEventListener(t, (e) => e.stopPropagation());
  ta.addEventListener('keydown', async (e) => {
    if (e.key === 'Escape') {
      ta.blur();
      return;
    }
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    const q = ta.value.trim();
    if (!q) return;
    const ans = root.querySelector('.ask .ans');
    ans.innerHTML = `<span class="muted">${esc(t('thinking'))}</span>`;
    try {
      const r = await ai('ask', {
        title: document.title.slice(0, 120),
        src: srcLang(),
        before: entries.slice(-25).map((h) => h.text),
        question: q,
      });
      ans.textContent = r.text;
    } catch (err) {
      ans.innerHTML = `<span class="err">${esc(errText(err))}${I18N.needsSetup(err) ? setupLink() : ''}</span>`;
    }
  });
}
