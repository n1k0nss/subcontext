const ANTHROPIC_API = 'https://api.anthropic.com/v1';
const NOT_TEXT_MODEL =
  /embed|image|tts|audio|live|whisper|dall-e|moderation|veo|imagen|transcribe|realtime|robotics|computer-use/i;
let geminiEffort = 'minimal';

function apiBase(s) {
  return s.provider === 'gemini'
    ? 'https://generativelanguage.googleapis.com/v1beta/openai'
    : (s.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
}

function anthropicHeaders(s) {
  return {
    'content-type': 'application/json',
    'x-api-key': s.apiKey,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true',
  };
}

function openAiHeaders(s) {
  return {
    'content-type': 'application/json',
    ...(s.apiKey ? { authorization: `Bearer ${s.apiKey}` } : {}),
  };
}

function apiError(res, data) {
  const err = Array.isArray(data) ? data[0]?.error : data.error;
  const msg = (typeof err === 'string' ? err : err?.message) || `HTTP ${res.status}`;
  if (
    res.status === 401 ||
    res.status === 403 ||
    /api[ _-]?key.*(not valid|invalid|incorrect)|(invalid|incorrect).*api[ _-]?key/i.test(msg)
  )
    return new Error('BAD_KEY');
  if (res.status === 429) return new Error('RATE_SERVICE');
  return new Error(msg);
}

async function requestJson(url, headers, body) {
  const res = await fetch(url, body ? { method: 'POST', headers, body: JSON.stringify(body) } : { headers });
  return { res, data: await res.json().catch(() => ({})) };
}

async function checkReply({ res, data }) {
  if (res.ok) return data;
  if (res.status === 429) await pauseRequests();
  throw apiError(res, data);
}

async function callAnthropic(s, { sys, user, maxTokens }) {
  const reply = await requestJson(`${ANTHROPIC_API}/messages`, anthropicHeaders(s), {
    model: s.model || DEFAULT_MODEL.anthropic,
    max_tokens: maxTokens,
    system: sys,
    messages: [{ role: 'user', content: user }],
  });
  const data = await checkReply(reply);
  return (data.content || [])
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('');
}

const effortRejected = ({ res, data }) =>
  res.status === 400 && /reason|think|effort|budget/i.test(JSON.stringify(data));

async function callOpenAi(s, { sys, user, json }) {
  const isGemini = s.provider === 'gemini';
  const body = {
    model: s.model || DEFAULT_MODEL[s.provider],
    messages: [
      { role: 'system', content: sys },
      { role: 'user', content: user },
    ],
  };
  if (!body.model) throw new Error('NO_MODEL');
  if (isGemini) body.reasoning_effort = geminiEffort;
  if (isGemini && json) body.response_format = { type: 'json_object' };

  const send = () => requestJson(`${apiBase(s)}/chat/completions`, openAiHeaders(s), body);
  let reply = await send();
  if (body.reasoning_effort === 'minimal' && effortRejected(reply)) {
    geminiEffort = body.reasoning_effort = 'low';
    reply = await send();
  }
  const data = await checkReply(reply);
  return data.choices?.[0]?.message?.content || '';
}

const callModel = (s, prompt) =>
  s.provider === 'anthropic' ? callAnthropic(s, prompt) : callOpenAi(s, prompt);

async function requireAccess(s) {
  if (!(await hasConsent())) throw new Error('NO_CONSENT');
  if (!s.apiKey && s.provider !== 'custom') throw new Error('NO_KEY');
}

async function listModels() {
  const s = await getSettings();
  await requireAccess(s);
  const { res, data } =
    s.provider === 'anthropic'
      ? await requestJson(`${ANTHROPIC_API}/models?limit=100`, anthropicHeaders(s))
      : await requestJson(`${apiBase(s)}/models`, openAiHeaders(s));
  if (!res.ok) throw apiError(res, data);
  const ids = (data.data || [])
    .map((m) => String(m.id || '').replace(/^models\//, ''))
    .filter((id) => id && !NOT_TEXT_MODEL.test(id))
    .filter((id) => s.provider !== 'gemini' || /^gem/i.test(id));
  return [...new Set(ids)].sort();
}

function parseJson(text) {
  const x = text.replace(/```(?:json)?/g, '');
  const a = x.indexOf('{');
  const b = x.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('BAD_FORMAT');
  try {
    return JSON.parse(x.slice(a, b + 1));
  } catch (_) {
    throw new Error('BAD_FORMAT');
  }
}
