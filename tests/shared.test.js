const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./load.js');

const run = load([
  'src/shared/utils.js',
  'src/shared/languages.js',
  'src/shared/i18n/uk.js',
  'src/shared/i18n/en.js',
  'src/shared/i18n/i18n.js',
]);

test('escapes HTML', () => {
  assert.strictEqual(
    run('esc')('<img src="x" onerror=\'a&b\'>'),
    '&lt;img src=&quot;x&quot; onerror=&#39;a&amp;b&#39;&gt;',
  );
  assert.strictEqual(run('esc')(null), '');
});

test('normalises words and formats time', () => {
  assert.strictEqual(run('norm')('  Let’s GO, їжак! '), 'let s go їжак');
  assert.strictEqual(run('fmtTime')(65.9), '1:05');
  assert.strictEqual(run('fmtTime')(3671), '1:01:11');
});

test('understands old and regional language codes', () => {
  const lang = run('subctxLang');
  assert.deepStrictEqual(['pt-BR', 'iw', 'nb_NO', 'EN'].map(lang), ['pt', 'he', 'no', 'en']);
});

test('has the same texts and placeholders in both languages', () => {
  const uk = run('SUBCTX_STRINGS_UK');
  const en = run('SUBCTX_STRINGS_EN');
  assert.deepStrictEqual(Object.keys(uk).sort(), Object.keys(en).sort());
  const names = (text) => [...new Set(String(text).match(/\{\w+\}/g) || [])].sort().join();
  for (const key of Object.keys(uk)) assert.strictEqual(names(uk[key]), names(en[key]), key);
});

test('shows a clear text for every error code', () => {
  for (const code of ['NO_KEY', 'BAD_KEY', 'RATE_LOCAL:12', 'NETWORK', 'BAD_FORMAT', 'RELOAD'])
    assert.ok(!run('I18N').errText(code).includes(code), code);
});
