const test = require('node:test');
const assert = require('node:assert');
const { load, plain } = require('./load.js');

const parse = load(['src/content/sources/parsers.js'])('SubParsers.parse');

test('reads WebVTT with settings and tags', () => {
  const cues = parse('WEBVTT\n\n00:01.000 --> 00:02.500 align:start\n<i>Hello</i> &amp; welcome\n');
  assert.deepStrictEqual(plain(cues), [{ start: 1, end: 2.5, text: 'Hello & welcome' }]);
});

test('reads SRT with Windows line breaks', () => {
  const cues = parse(
    '1\r\n01:00:01,500 --> 01:00:03,000\r\nFirst\r\nsecond\r\n\r\n2\r\n01:00:04,000 --> 01:00:05,000\r\nThird',
  );
  assert.deepStrictEqual(plain(cues), [
    { start: 3601.5, end: 3603, text: 'First\nsecond' },
    { start: 3604, end: 3605, text: 'Third' },
  ]);
});

test('reads YouTube JSON and skips empty events', () => {
  const events = [
    { tStartMs: 1000, dDurationMs: 500, segs: [{ utf8: 'Good ' }, { utf8: 'morning' }] },
    { tStartMs: 2000, segs: [{ utf8: '\n' }] },
    { tStartMs: 3000 },
  ];
  assert.deepStrictEqual(plain(parse(JSON.stringify({ events }))), [
    { start: 1, end: 1.5, text: 'Good morning' },
  ]);
});

test('joins the same line repeated without a gap', () => {
  const cues = parse('WEBVTT\n\n00:01.000 --> 00:02.000\nWait\n\n00:02.100 --> 00:03.000\nWait\n');
  assert.deepStrictEqual(plain(cues), [{ start: 1, end: 3, text: 'Wait' }]);
});

test('returns nothing for broken data', () => {
  assert.strictEqual(parse('{"events": [').length, 0);
  assert.strictEqual(parse('just some text').length, 0);
});

test('joins YouTube auto captions into phrases', () => {
  const line = (start, words) => ({
    tStartMs: start,
    dDurationMs: 5000,
    segs: words.map(([utf8, tOffsetMs]) => ({ utf8, tOffsetMs })),
  });
  const events = [
    line(42000, [['okay', 0], [' now', 300], [' let', 600], [' me', 800], [' get', 1200], [' a', 1500]]),
    { tStartMs: 45990, dDurationMs: 10, aAppend: 1, segs: [{ utf8: '\n' }] },
    line(44000, [['closer', 0], [" don't", 500], [' worry', 700], [' I', 1000], [' will', 1200], [' be', 1400]]),
    line(46000, [['carefully', 0]]),
    line(54000, [['okay', 0], [' all', 300]]),
    line(55000, [['right', 0]]),
  ];
  assert.deepStrictEqual(
    plain(parse(JSON.stringify({ events }))).map((c) => [c.start, c.text]),
    [
      [42, "okay now let me get a closer don't worry I will be carefully"],
      [54, 'okay all right'],
    ],
  );
});
