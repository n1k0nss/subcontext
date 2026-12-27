const DECK_PER_FILM = '*film';
const DECK_NEW = '*new';
const READ_GAP_MS = 3000;
let ankiKnown = new Map();
let ankiDecks = [ANKI_DECK];
let ankiDeck = ANKI_DECK;
let lastRead = 0;

const plainText = (html) => new DOMParser().parseFromString(html, 'text/html').body.textContent;

const deckName = (name) =>
  String(name || '')
    .replace(/["*_\\]|:+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60)
    .trim();

const deckFor = (card) =>
  ankiDeck === DECK_PER_FILM ? `${ANKI_DECK}::${deckName(card.source) || t('l_deck_other')}` : ankiDeck;

function fillDecks() {
  const names = [...new Set([ANKI_DECK, ...ankiDecks, ankiDeck])].filter((d) => d !== DECK_PER_FILM);
  const option = (value, text) =>
    `<option value="${esc(value)}"${value === ankiDeck ? ' selected' : ''}>${esc(text)}</option>`;
  $('deck').innerHTML =
    names.map((d) => option(d, d.replace(/::/g, ' › '))).join('') +
    `<hr>${option(DECK_PER_FILM, t('l_deck_film'))}${option(DECK_NEW, t('l_deck_new'))}`;
}

async function setDeck(name) {
  ankiDeck = name;
  fillDecks();
  await chrome.storage.local.set({ ankiDeck });
}

async function loadKnown() {
  const saved = await chrome.storage.local.get({ ankiKnown: {}, ankiDeck: ANKI_DECK });
  ankiKnown = new Map(Object.entries(saved.ankiKnown));
  ankiDeck = saved.ankiDeck;
  fillDecks();
}

async function readAnki() {
  if (Date.now() - lastRead < READ_GAP_MS) return;
  lastRead = Date.now();
  if (!(await chrome.permissions.contains({ origins: [ANKI_ORIGIN] }))) return;
  try {
    const [decks, notes] = await Promise.all([
      ankiCall('deckNames'),
      ankiCall('notesInfo', { query: `note:${ANKI_MODEL}` }),
    ]);
    const byDeck = await ankiCall('getDecks', { cards: notes.flatMap((n) => n.cards) });
    const deckOf = new Map(Object.entries(byDeck).flatMap(([deck, cards]) => cards.map((c) => [c, deck])));
    ankiDecks = decks;
    ankiKnown = new Map(
      notes.map((n) => [
        norm(plainText(n.fields.Front.value)),
        [(deckOf.get(n.cards[0]) || '').split('::').pop(), n.noteId],
      ]),
    );
  } catch (_) {
    return;
  }
  await chrome.storage.local.set({ ankiKnown: Object.fromEntries(ankiKnown) });
  if (document.activeElement !== $('deck')) fillDecks();
  showKnown();
}

$('deck').addEventListener('change', () => {
  if ($('deck').value !== DECK_NEW) return setDeck($('deck').value);
  $('deck').hidden = true;
  $('deckNew').hidden = false;
  $('deckNew').value = '';
  $('deckNew').focus();
});

$('deckNew').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('deckNew').value = '';
  if (e.key === 'Enter' || e.key === 'Escape') $('deckNew').blur();
});

$('deckNew').addEventListener('blur', () => {
  $('deckNew').hidden = true;
  $('deck').hidden = false;
  setDeck(deckName($('deckNew').value) || ankiDeck);
});

addEventListener('focus', readAnki);
