const HOVER_DELAY = 350;
const PAUSE_DELAY = 120;
const RESUME_DELAY = 300;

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

let pauseTimer = null,
  resumeTimer = null;
let resuming = false,
  resumedByHand = false;
let pointerAt = '',
  pointerMoved = false;

const pointOf = (e) => e.screenX + ',' + e.screenY;
const overText = () => !!lineEl && (lineEl.matches(':hover') || wordTip.matches(':hover'));

function trackPointer() {
  window.addEventListener(
    'mousemove',
    (e) => {
      pointerMoved = pointOf(e) !== pointerAt;
      pointerAt = pointOf(e);
      if (pointerMoved && !e.composedPath().includes(host)) resumedByHand = false;
    },
    { capture: true, passive: true },
  );
}

function onResume() {
  if (!resuming && overText()) {
    resumedByHand = true;
    showPendingCue();
  }
  resuming = false;
  pausedByUs = false;
}

function startReading() {
  clearTimeout(resumeTimer);
  clearTimeout(pauseTimer);
  pauseTimer = setTimeout(() => {
    if (!settings.pauseOnHover || !video || video.paused) return;
    if (resumedByHand || !overText()) return;
    video.pause();
    pausedByUs = true;
  }, PAUSE_DELAY);
}

function stopReadingSoon() {
  clearTimeout(pauseTimer);
  clearTimeout(resumeTimer);
  resumeTimer = setTimeout(() => {
    if (drag || overText()) return;
    if (pointerMoved) resumedByHand = false;
    if (pausedByUs && video && video.paused) {
      resuming = true;
      video.play().catch(() => {
        resuming = false;
      });
    }
    pausedByUs = false;
    showPendingCue();
  }, RESUME_DELAY);
}

function overWord(ev) {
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
  wordTimer = setTimeout(() => showWord(w), HOVER_DELAY);
}

function bindLine() {
  trackPointer();
  lineEl.addEventListener('mousemove', (ev) => {
    if (!pointerMoved || hovering) return;
    hovering = true;
    startReading();
    overWord(ev);
  });
  lineEl.addEventListener('mouseleave', () => {
    hovering = false;
    clearTimeout(wordTimer);
    if (!(tipWord && tipWord.phrase)) {
      clearTimeout(aiTimer);
      tipRunAi = null;
    }
    hideTipSoon();
    stopReadingSoon();
  });

  lineEl.addEventListener('mouseover', (ev) => {
    if (hovering && pointOf(ev) !== pointerAt) overWord(ev);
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
      if (!hovering) stopReadingSoon();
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
    startReading();
  });
  wordTip.addEventListener('mouseleave', () => {
    tipHovered = false;
    hideTipSoon(150);
    stopReadingSoon();
  });
}

const ACTIONS = {
  panel: () => togglePanel(),
  close: () => togglePanel(false),
  tab: ({ button }) => showTab(button.dataset.tab),
  setup: () => notify({ type: 'openSetup' }),
  allhist: () => notify({ type: 'openHistory', key: store.key }),
  prev: () => jump(-1),
  repeat: () => jump(0),
  next: () => jump(1),
  autopause: () => chrome.storage.sync.set({ pauseOnHover: !settings.pauseOnHover }),
  star: () => toggleStar(),
  say: ({ button }) => say(button.dataset.text),
  sayline: () => current && sayLine(current.text),
  explain: () => current && explainEntry(current),
  tr: ({ entry }) => entry && translateEntry(entry),
  ex: ({ entry }) => entry && explainEntry(entry),
  seek: ({ entry }) => entry && seekTo(entry.t - 0.3),
};

function bindActions() {
  root.addEventListener('click', (ev) => {
    const button = ev.target.closest('[data-a]');
    if (!button) return;
    ev.stopPropagation();
    const id = button.closest('[data-id]')?.dataset.id;
    ACTIONS[button.dataset.a]({ button, entry: entries.find((e) => String(e.id) === id) });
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

const linesSoFar = () => {
  const i = entries.indexOf(current);
  return entries.slice(0, i < 0 ? entries.length : i + 1).slice(-25);
};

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
        before: linesSoFar().map((h) => h.text),
        question: q,
      });
      ans.textContent = r.text;
    } catch (err) {
      ans.innerHTML = `<span class="err">${esc(errText(err))}${I18N.needsSetup(err) ? setupLink() : ''}</span>`;
    }
  });
}
