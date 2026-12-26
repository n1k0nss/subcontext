const ALT_DELAY = 120;
let altShown = false,
  altTimer = null,
  altWant = false;

function setAlt(on) {
  if (on === altWant) return;
  altWant = on;
  clearTimeout(altTimer);
  altTimer = null;
  if (on) {
    altTimer = setTimeout(() => {
      altTimer = null;
      altShown = true;
      lineEl && lineEl.classList.add('alt');
      if (current) translateEntry(current);
    }, ALT_DELAY);
  } else {
    altShown = false;
    lineEl && lineEl.classList.remove('alt');
  }
}

function broadcastAlt(on) {
  setAlt(on);
  broadcast({ type: 'alt', on });
}

const isTextField = (el) =>
  !!el && el.nodeType === 1 && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const typing = (e) => isTextField(e.composedPath()[0] === host ? root.activeElement : e.composedPath()[0]);

function initKeyboard() {
  window.addEventListener(
    'keydown',
    (e) => {
      if (!e.isTrusted || !settings.enabled) return;
      if (e.key === settings.lineKey) {
        if (!e.repeat) broadcastAlt(true);
        if (e.key === 'Alt') e.preventDefault();
      } else if (altShown || altTimer) {
        if (e.getModifierState && e.getModifierState(settings.lineKey)) broadcastAlt(false);
      }
    },
    true,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      if (!e.isTrusted || e.key !== settings.lineKey) return;
      broadcastAlt(false);
      if (e.key === 'Alt') e.preventDefault();
    },
    true,
  );
  window.addEventListener('blur', () => broadcastAlt(false));

  window.addEventListener(
    'keydown',
    (e) => {
      if (
        !e.isTrusted ||
        !settings.enabled ||
        !settings.hotkeys ||
        !video ||
        !entries.length ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.shiftKey ||
        typing(e)
      )
        return;
      const dir = { [settings.keyPrev]: -1, [settings.keyRepeat]: 0, [settings.keyNext]: 1 }[e.code];
      if (dir === undefined) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) jump(dir);
    },
    true,
  );

  window.addEventListener(
    'keydown',
    (e) => {
      if (!e.isTrusted || !settings.enabled || !e.altKey || e.ctrlKey || e.metaKey || e.code !== 'KeyS')
        return;
      e.preventDefault();
      e.stopPropagation();
      broadcast({ type: 'toggle-panel' });
    },
    true,
  );
}
