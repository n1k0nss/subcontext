const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { ROOT, read } = require('./load.js');

const manifest = JSON.parse(read('manifest.json'));
const exists = (file) => fs.existsSync(path.join(ROOT, file));

function filesIn(folder, extension) {
  return fs.readdirSync(path.join(ROOT, folder), { withFileTypes: true }).flatMap((entry) => {
    const file = `${folder}/${entry.name}`;
    if (entry.isDirectory()) return filesIn(file, extension);
    return file.endsWith(extension) ? [file] : [];
  });
}

const pages = filesIn('src/pages', '.html');
const pageFiles = pages.flatMap((page) =>
  [...read(page).matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)].map((match) =>
    path.posix.join(path.posix.dirname(page), match[1]),
  ),
);
const worker = manifest.background.service_worker;
const workerFiles = [...read(worker).matchAll(/'\/(src\/[^']+\.js)'/g)].map((match) => match[1]);
const contentFiles = manifest.content_scripts.flatMap((entry) => entry.js);

test('every connected file exists', () => {
  const missing = [worker, ...workerFiles, ...contentFiles, ...pageFiles].filter((file) => !exists(file));
  assert.deepStrictEqual(missing, []);
});

test('every script is connected somewhere', () => {
  const used = new Set([worker, ...workerFiles, ...contentFiles, ...pageFiles]);
  assert.deepStrictEqual(
    filesIn('src', '.js').filter((file) => !used.has(file)),
    [],
  );
});

test('both content script blocks cover the same sites', () => {
  const [first, second] = manifest.content_scripts;
  assert.deepStrictEqual(first.matches, second.matches);
});
