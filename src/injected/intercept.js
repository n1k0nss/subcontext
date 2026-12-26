(() => {
  if (window.__subctxInjected) return;
  window.__subctxInjected = true;

  const URL_HINT =
    /(\.vtt|\.srt|\.ttml|\.dfxp|\.xml|timedtext|caption|subtitle|subs?[\/_?=-]|texttrack|webvtt)/i;
  const MAX = 4 * 1024 * 1024;
  const NEVER =
    /event-stream|ndjson|x-ndjson|multipart|octet-stream|image\/|video\/|audio\/|font\/|html|javascript|css|protobuf|grpc|wasm/i;
  const SUB_TYPE = /vtt|ttml|srt|dfxp|xml|text\/plain/i;

  function looksLikeSubs(text) {
    if (!text || text.length < 20 || text.length > MAX) return false;
    const head = text.slice(0, 600).trimStart();
    if (head.startsWith('WEBVTT')) return true;
    if (/^\uFEFF?\d+\s*\r?\n\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}\s*-->/.test(head)) return true;
    if (/<tt[\s>]/.test(head) || /xmlns(:\w+)?="http:\/\/www\.w3\.org\/ns\/ttml/.test(head)) return true;
    if (head.startsWith('{') && text.includes('"segs"') && text.includes('"tStartMs"')) return true;
    if (/<transcript>\s*<text start=/.test(head)) return true;
    return false;
  }

  function emit(text, url) {
    try {
      if (looksLikeSubs(text)) {
        window.postMessage({ __subctx: true, type: 'subtitle-file', url: String(url || ''), text }, '*');
      }
    } catch (_) {}
  }

  function wanted(url, ct) {
    if (NEVER.test(ct)) return false;
    return URL_HINT.test(url) || SUB_TYPE.test(ct);
  }

  async function readCapped(res) {
    const body = res.clone().body;
    if (!body) return '';
    const reader = body.getReader();
    const chunks = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX) {
        reader.cancel().catch(() => {});
        return '';
      }
      chunks.push(value);
    }
    const all = new Uint8Array(size);
    let o = 0;
    for (const c of chunks) {
      all.set(c, o);
      o += c.byteLength;
    }
    return new TextDecoder().decode(all);
  }

  const origFetch = window.fetch;
  if (origFetch) {
    window.fetch = function (...args) {
      const p = origFetch.apply(this, args);
      try {
        const req = args[0];
        const url = typeof req === 'string' ? req : (req && req.url) || String(req || '');
        p.then((res) => {
          try {
            const ct = res.headers.get('content-type') || '';
            const len = +res.headers.get('content-length') || 0;
            if (len > MAX || !wanted(url, ct)) return;
            readCapped(res)
              .then((t) => emit(t, url))
              .catch(() => {});
          } catch (_) {}
        }).catch(() => {});
      } catch (_) {}
      return p;
    };
  }

  const XO = XMLHttpRequest.prototype.open;
  const XS = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__subctxUrl = url;
    return XO.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', () => {
      try {
        const url = String(this.__subctxUrl || '');
        const ct = this.getResponseHeader('content-type') || '';
        const rt = this.responseType;
        if (NEVER.test(ct) && !URL_HINT.test(url)) return;
        if (rt === '' || rt === 'text') {
          if (wanted(url, ct)) emit(this.responseText, url);
        } else if (rt === 'arraybuffer' && this.response && this.response.byteLength < MAX) {
          const bytes = new Uint8Array(this.response, 0, Math.min(64, this.response.byteLength));
          const head = new TextDecoder().decode(bytes);
          if (/^\uFEFF?(WEBVTT|<\?xml|<tt|\d+\s*\r?\n\d)/.test(head.trimStart())) {
            emit(new TextDecoder().decode(this.response), url);
          }
        } else if (rt === 'json' && this.response && URL_HINT.test(url)) {
          emit(JSON.stringify(this.response), url);
        } else if (rt === 'document' && this.responseXML && URL_HINT.test(url)) {
          emit(new XMLSerializer().serializeToString(this.responseXML), url);
        }
      } catch (_) {}
    });
    return XS.apply(this, args);
  };
})();
