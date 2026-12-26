let host, root, lineEl, wordTip, panel, listEl, fab;
let hovering = false;
let pausedByUs = false;
let panelOpen = false;

function ensureUi() {
  if (host || !document.body) return;
  host = document.createElement('subctx-root');
  root = host.attachShadow({ mode: 'closed' });
  const btn = (cls, a, key, icon) =>
    `<button class="${cls}" data-a="${a}" data-i18n-title="${key}">${subctxIcon(icon)}</button>`;
  root.innerHTML = `<style>${SUBCTX_OVERLAY_CSS}</style>
    <div class="wrap">
      <div class="line"><div class="orig-wrap"><span class="orig"></span>
        <div class="tools">${btn('', 'sayline', 'tip_say_line', 'sound')}${btn('', 'explain', 'tip_explain', 'help')}${btn('', 'panel', 'tip_panel', 'panel')}</div></div>
        <div class="tr"></div>
      </div>
      <div class="tip"></div>
      ${btn('fab', 'panel', 'tip_panel', 'panel')}
      <div class="panel">
        <div class="ph"><div class="tabs"><button class="tab on" data-a="tab" data-tab="lines" data-i18n="tab_lines"></button><button class="tab" data-a="tab" data-tab="idioms" data-i18n="tab_idioms"></button></div>
          ${btn('btn icon', 'allhist', 'tip_library', 'open')}${btn('btn icon', 'close', 'close', 'close')}</div>
        <div class="ctl">${btn('btn icon', 'prev', 'tip_prev', 'prev')}${btn('btn icon', 'repeat', 'tip_repeat', 'repeat')}${btn('btn icon', 'next', 'tip_next', 'next')}
          <button class="btn ap" data-a="autopause">${subctxIcon('pause')}<span data-i18n="autopause"></span></button></div>
        <div class="idioms" hidden></div>
        <div class="list"></div>
        <div class="ask"><textarea rows="1" data-i18n-ph="ask_ph"></textarea><div class="ans"></div></div>
      </div>
    </div>`;
  I18N.apply(root);
  lineEl = root.querySelector('.line');
  wordTip = root.querySelector('.tip');
  fab = root.querySelector('.fab');
  fab.addEventListener('mouseleave', () => {
    clearTimeout(fabTimer);
    fabTimer = setTimeout(() => fab.classList.remove('show'), 1500);
  });
  panel = root.querySelector('.panel');
  listEl = root.querySelector('.list');
  renderPanelList();
  mountHost();
  bindUi();
  applySettings();
  positionLoop();
}

function mountHost() {
  if (!host) return;
  let fs = document.fullscreenElement || document.webkitFullscreenElement;
  while (fs?.shadowRoot?.fullscreenElement) fs = fs.shadowRoot.fullscreenElement;
  const target =
    fs && !(fs instanceof HTMLVideoElement)
      ? fs.shadowRoot || fs
      : document.body || document.documentElement;
  if (host.parentNode !== target) target.appendChild(host);
}

function positionLoop() {
  let lastKey = '';
  const tick = () => {
    requestAnimationFrame(tick);
    if (!host) return;
    if (!host.isConnected) mountHost();
    if (!video || !video.isConnected) return;
    const r = video.getBoundingClientRect();
    const key = [r.left, r.top, r.width, r.height, settings.fontSize, settings.position].join();
    if (key === lastKey) return;
    lastKey = key;
    lineEl.style.left = r.left + r.width / 2 + 'px';
    const fs = Math.max(14, Math.min(settings.fontSize, r.width / 30));
    lineEl.style.fontSize = fs + 'px';
    lineEl.classList.toggle('bottom', settings.position !== 'top');
    if (settings.position === 'top') {
      lineEl.style.top = r.top + r.height * 0.06 + 'px';
      lineEl.style.bottom = '';
    } else {
      lineEl.style.top = '';
      lineEl.style.bottom = Math.max(8, window.innerHeight - r.bottom + r.height * 0.09) + 'px';
    }
  };
  tick();
}

let fabTimer = null;

function initRoot() {
  document.addEventListener('fullscreenchange', mountHost);
  document.addEventListener('webkitfullscreenchange', mountHost);

  document.addEventListener(
    'mousemove',
    (e) => {
      if (!fab || !video || !settings.enabled || panelOpen) return;
      const r = video.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      fab.style.left = r.right - 58 + 'px';
      fab.style.top = r.top + r.height * 0.42 + 'px';
      fab.classList.add('show');
      clearTimeout(fabTimer);
      fabTimer = setTimeout(() => {
        if (!fab.matches(':hover')) fab.classList.remove('show');
      }, 2500);
    },
    { capture: true, passive: true },
  );
}
