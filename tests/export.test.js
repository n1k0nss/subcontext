const test = require('node:test');
const assert = require('node:assert');
const { load } = require('./load.js');

const run = load(['src/pages/library/files.js']);
const quizlet = (words) => run(`quizletText(${JSON.stringify(words)}.map(wordCard))`);

test('makes one tab-separated line per word for Quizlet', () => {
  const text = quizlet([
    { word: 'sacred', tr: 'священний', general: 'святий', note: 'про\tщось  важливе' },
    { form: 'umbrella', tr: 'парасолька', general: 'парасолька' },
    { word: 'untranslated', tr: '' },
  ]);
  assert.equal(text, 'sacred\tсвященний; святий; про щось важливе\numbrella\tпарасолька');
});
