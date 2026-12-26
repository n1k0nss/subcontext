const test = require('node:test');
const assert = require('node:assert');
const { load, plain } = require('./load.js');

function background() {
  const chrome = { storage: { session: { get: async () => ({}), set: async () => {} } } };
  return load(
    [
      'src/shared/defaults.js',
      'src/shared/languages.js',
      'src/shared/models.js',
      'src/background/ai/prompts.js',
      'src/background/ai/providers.js',
      'src/background/ai/rate-limit.js',
    ],
    { chrome, setTimeout },
  );
}

test('finds JSON inside a chatty reply', () => {
  const run = background();
  const reply = 'Sure!\n```json\n{"translation": "Так"}\n```';
  assert.deepStrictEqual(plain(run('parseJson')(reply)), { translation: 'Так' });
  assert.throws(() => run('parseJson')('no data'), /BAD_FORMAT/);
  assert.throws(() => run('parseJson')('{"a": }'), /BAD_FORMAT/);
});

test('turns service errors into codes', () => {
  const apiError = background()('apiError');
  assert.strictEqual(apiError({ status: 401 }, {}).message, 'BAD_KEY');
  assert.strictEqual(
    apiError({ status: 400 }, { error: { message: 'API key not valid' } }).message,
    'BAD_KEY',
  );
  assert.strictEqual(apiError({ status: 429 }, {}).message, 'RATE_SERVICE');
  assert.strictEqual(apiError({ status: 500 }, {}).message, 'HTTP 500');
});

test('stops at the request limit and keeps a reserve for words', async () => {
  const run = background();
  const takeSlot = run('takeSlot');
  const settings = { rpmLimit: 5 };
  await takeSlot(settings, 'batch');
  await takeSlot(settings, 'batch');
  await assert.rejects(takeSlot(settings, 'batch'), /^Error: RATE_LOCAL:\d+$/);
  for (let i = 0; i < 3; i++) await takeSlot(settings, 'word');
  await assert.rejects(takeSlot(settings, 'word'), /RATE_LOCAL/);
});

test('pauses after the service refuses and resumes after a reset', async () => {
  const run = background();
  await run('pauseRequests')();
  await assert.rejects(run('takeSlot')({}, 'word'), /RATE_LOCAL/);
  run('resetLimits')();
  await run('takeSlot')({}, 'word');
});

test('builds a numbered batch prompt', () => {
  const prompt = background()('buildPrompt')(
    'batch',
    { lines: ['One', 'Two\nthree'], src: 'en', level: 'B1' },
    { target: 'uk' },
  );
  assert.match(prompt.user, /1\. One\n2\. Two \/ three/);
  assert.match(prompt.user, /CEFR level B1/);
  assert.match(prompt.sys, /Translate into Ukrainian/);
});
