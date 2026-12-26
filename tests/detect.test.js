const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./load.js');

function detector(time = 0) {
  const run = load(
    [
      'src/shared/utils.js',
      'src/content/language.js',
      'src/content/sources/parsers.js',
      'src/content/sources/detect.js',
    ],
    {
      video: { currentTime: time },
      settings: {},
      transcripts: [],
      current: null,
      lastSeekAt: 0,
      location: {},
    },
  );
  run('var s = { hits: new Set(), lines: [] }');
  const say = (at, text) => {
    run(`video.currentTime = ${at}`);
    return run(`behavesLikeSubtitles(s, ${JSON.stringify(text)})`);
  };
  return { run, say };
}

test('trusts changing lines after the fourth one', () => {
  const { say } = detector();
  assert.equal(say(1, 'Are you still working?'), false);
  assert.equal(say(3, 'I am almost done.'), false);
  assert.equal(say(5, 'Let us go home.'), false);
  assert.equal(say(7, 'You always say that.'), true);
});

test('ignores countdowns, rotating ads and chat', () => {
  const countdown = detector();
  for (let i = 0; i < 12; i++) assert.equal(countdown.say(i, `Next episode starts in ${20 - i}`), false);

  const ads = detector();
  const slides = ['Buy the best phone', 'Travel to the sea', 'Fresh pizza for you'];
  for (let i = 0; i < 12; i++) assert.equal(ads.say(i * 3, slides[i % 3]), false);

  const chat = detector();
  const said = Array.from({ length: 12 }, (_, i) => 'message about ' + 'abcdefghijkl'[i]);
  for (let i = 2; i < 12; i++) assert.equal(chat.say(i, said.slice(i - 2, i + 1).join('\n')), false);
});

test('matches screen text with a subtitle file near the current time', () => {
  const { run } = detector(10);
  run(`transcripts.push({ cues: [
    { start: 9, end: 11, text: 'Deal. Grab your coat.' },
    { start: 300, end: 302, text: 'See you on Monday then.' },
  ] })`);
  assert.equal(run(`inSubtitleFile('Deal. Grab your coat.')`), true);
  assert.equal(run(`inSubtitleFile('Deal. Grab your coat.\\nДобре. Бери пальто.')`), true);
  assert.equal(run(`inSubtitleFile('Buy the best phone')`), false);
  assert.equal(run(`inSubtitleFile('See you on Monday then.')`), false);
});
