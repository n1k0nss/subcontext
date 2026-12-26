async function request(message) {
  let reply;
  try {
    reply = await chrome.runtime.sendMessage(message);
  } catch (_) {
    throw new Error('RELOAD');
  }
  if (!reply) throw new Error('NO_REPLY');
  if (!reply.ok) throw new Error(reply.error);
  return reply.result;
}

const ai = (task, data) => request({ type: 'ai', task, data });
const bg = (kind, data) => request({ type: 'quick', kind, data }).catch(() => null);
const errText = (e) => I18N.errText(e);

function notify(message) {
  try {
    chrome.runtime.sendMessage(message).catch(() => {});
  } catch (_) {}
}

function warn(error) {
  if (chrome.runtime?.id) console.warn('SubContext:', error);
}

const broadcast = (payload) => notify({ type: 'broadcast', payload });
