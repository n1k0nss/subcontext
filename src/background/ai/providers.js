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

async function callModel(s, { sys, user, json, maxTokens }) {
  if (!s.apiKey && s.provider !== 'custom') throw new Error('NO_KEY');
  let res, data;
  if (s.provider === 'anthropic') {
    res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: anthropicHeaders(s),
      body: JSON.stringify({
        model: s.model || DEFAULT_MODEL.anthropic,
        max_tokens: maxTokens || 1200,
        system: sys,
        messages: [{ role: 'user', content: user }],
      }),
    });
    data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 429) await serviceSaidStop();
      throw apiError(res, data);
    }
    return (data.content || [])
      .filter((b) => b.type === 'text')
      .map((b) => b.text)
      .join('');
  }

  const body = {
    model: s.model || DEFAULT_MODEL[s.provider] || '',
    messages: [
      { role: 'system', content: sys },
      { role: 'user', content: user },
    ],
  };
  if (!body.model) throw new Error('NO_MODEL');
  if (s.provider === 'gemini') body.reasoning_effort = geminiEffort;
  if (json && s.provider === 'gemini') body.response_format = { type: 'json_object' };
  const headers = { 'content-type': 'application/json' };
  if (s.apiKey) headers.authorization = `Bearer ${s.apiKey}`;
  const post = async () => {
    res = await fetch(`${apiBase(s)}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    data = await res.json().catch(() => ({}));
  };
  await post();
  if (
    res.status === 400 &&
    body.reasoning_effort === 'minimal' &&
    /reason|think|effort|budget/i.test(JSON.stringify(data))
  ) {
    geminiEffort = body.reasoning_effort = 'low';
    await post();
  }
  if (!res.ok) {
    if (res.status === 429) await serviceSaidStop();
    throw apiError(res, data);
  }
  return data.choices?.[0]?.message?.content || '';
}

async function listModels() {
  const s = await getSettings();
  if (!(await hasConsent())) throw new Error('NO_CONSENT');
  if (!s.apiKey && s.provider !== 'custom') throw new Error('NO_KEY');
  const url =
    s.provider === 'anthropic' ? 'https://api.anthropic.com/v1/models?limit=100' : `${apiBase(s)}/models`;
  const headers =
    s.provider === 'anthropic'
      ? anthropicHeaders(s)
      : s.apiKey
        ? { authorization: `Bearer ${s.apiKey}` }
        : {};
  const res = await fetch(url, { headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw apiError(res, data);
  const ids = (data.data || [])
    .map((m) => String(m.id || '').replace(/^models\//, ''))
    .filter(Boolean)
    .filter(
      (id) =>
        !/embed|image|tts|audio|live|whisper|dall-e|moderation|veo|imagen|transcribe|realtime|robotics|computer-use/i.test(
          id,
        ),
    )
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
