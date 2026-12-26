const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

function load(files, globals = {}) {
  const context = vm.createContext({ console, URL, navigator: { language: 'en-US' }, ...globals });
  for (const file of files) vm.runInContext(read(file), context, { filename: file });
  return (code) => vm.runInContext(code, context);
}

const plain = (value) => JSON.parse(JSON.stringify(value));

module.exports = { ROOT, read, load, plain };
