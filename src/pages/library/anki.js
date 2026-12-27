const ANKI_URL = 'http://127.0.0.1:8765';
const ANKI_DECK = 'SubContext',
  ANKI_MODEL = 'SubContext';
const FIELDS = ['Front', 'IPA', 'Meaning', 'Line', 'LineTranslation', 'Source'];

async function ankiCall(action, params) {
  const res = await fetch(ANKI_URL, {
    method: 'POST',
    body: JSON.stringify({ action, version: 6, ...(params ? { params } : {}) }),
  });
  const j = await res.json();
  if (j && j.error) throw new Error(j.error);
  return j && 'result' in j ? j.result : j;
}

async function sendToAnki(cards) {
  if (!(await chrome.permissions.request({ origins: [ANKI_ORIGIN] }))) throw new Error('PERM');
  let access;
  try {
    access = await ankiCall('requestPermission');
  } catch (_) {
    throw new Error('OFF');
  }
  if (!access || access.permission !== 'granted') throw new Error('DENIED');
  const decks = [...new Set(cards.map(deckFor))];
  for (const deck of decks) await ankiCall('createDeck', { deck });
  if (!(await ankiCall('modelNames')).includes(ANKI_MODEL)) {
    await ankiCall('createModel', {
      modelName: ANKI_MODEL,
      inOrderFields: FIELDS,
      css: '.card{font:20px/1.45 system-ui,sans-serif;text-align:center}.ipa{color:#6b8fd6}.line{margin-top:18px;font-size:17px;font-style:italic}.src{margin-top:18px;font-size:13px;opacity:.6}.m{white-space:pre-line}',
      cardTemplates: [
        {
          Name: 'Card 1',
          Front: '<b>{{Front}}</b><div class="line">{{Line}}</div>',
          Back: '{{FrontSide}}<hr id="answer"><div class="ipa">{{IPA}}</div><div class="m">{{Meaning}}</div><div class="line">{{LineTranslation}}</div><div class="src">{{Source}}</div>',
        },
      ],
    });
  }
  const out = { a: 0, d: 0, ids: [], deck: decks.map((d) => d.split('::').pop()).join('», «') };
  for (let k = 0; k < cards.length; k += 50) {
    const actions = cards.slice(k, k + 50).map((c) => ({
      action: 'addNote',
      version: 6,
      params: {
        note: {
          deckName: deckFor(c),
          modelName: ANKI_MODEL,
          tags: ['subcontext'],
          options: { allowDuplicate: false },
          fields: Object.fromEntries(FIELDS.map((f, i) => [f, esc(cardValues(c)[i])])),
        },
      },
    }));
    for (const r of await ankiCall('multi', { actions })) {
      const err = r && r.error;
      if (err && !/duplicate/i.test(err)) throw new Error(err);
      if (err || r === null) out.d++;
      else {
        out.a++;
        out.ids.push(r && r.result ? r.result : r);
      }
    }
  }
  return out;
}

const showInAnki = (ids) =>
  ankiCall('guiBrowse', { query: ids.length ? 'nid:' + ids.join(',') : `deck:${ANKI_DECK}` });
