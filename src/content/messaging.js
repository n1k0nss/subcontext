function ai(task, data) {
  return new Promise((resolve, reject) => {
    try {
      chrome.runtime.sendMessage({ type: 'ai', task, data }, (r) => {
        if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
        if (!r) return reject(new Error('NO_REPLY'));
        r.ok ? resolve(r.result) : reject(new Error(r.error));
      });
    } catch (e) {
      reject(new Error('RELOAD'));
    }
  });
}

const errText = (e) => I18N.errText(e);

function bg(kind, data) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage({ type: 'quick', kind, data }, (r) => {
        if (chrome.runtime.lastError || !r || !r.ok) return resolve(null);
        resolve(r.result);
      });
    } catch {
      resolve(null);
    }
  });
}

function broadcast(payload) {
  try {
    chrome.runtime.sendMessage({ type: 'broadcast', payload }).catch(() => {});
  } catch (_) {}
}
