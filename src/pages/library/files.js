const wordCard = (v) => ({
  front: v.word || v.form,
  ipa: v.ipa || '',
  meaning: [v.tr, v.general && v.general !== v.tr ? v.general : '', v.note].filter(Boolean).join('\n'),
  line: v.line || '',
  lineTr: v.lineTr || '',
  source: v.title || '',
});

const idiomCard = (i, title) => ({
  front: i.phrase,
  ipa: '',
  meaning: i.meaning,
  line: i.line,
  lineTr: i.tr || '',
  source: title || '',
});

const cardValues = (c) => [c.front, c.ipa, c.meaning, c.line, c.lineTr, c.source].map((x) => String(x || ''));

function saveFile(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function ankiFile(cards) {
  const cell = (x) => esc(x).replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
  return (
    '#separator:tab\n#html:true\n' +
    cards
      .map((c) => {
        const [front, ipa, meaning, line, lineTr, source] = cardValues(c).map(cell);
        return [
          front,
          [ipa, meaning].filter(Boolean).join('<br>') +
            `<br><br><i>${line}</i>` +
            (lineTr ? '<br>' + lineTr : '') +
            (source ? `<br><small>${source}</small>` : ''),
        ].join('\t');
      })
      .join('\n') +
    '\n'
  );
}

function quizletText(cards) {
  const cell = (x) =>
    x
      .split(/\r?\n/)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('; ');
  return cards
    .map(cardValues)
    .map(([front, , meaning]) => [cell(front), cell(meaning)])
    .filter(([front, meaning]) => front && meaning)
    .map((row) => row.join('\t'))
    .join('\n');
}

function csvFile(cards) {
  const cell = (x) =>
    '"' +
    String(x)
      .replace(/^[=+\-@]/, "'$&")
      .replace(/"/g, '""') +
    '"';
  return (
    '\uFEFF' +
    [['Word', 'IPA', 'Meaning', 'Line', 'Line translation', 'Source'], ...cards.map(cardValues)]
      .map((r) => r.map(cell).join(','))
      .join('\r\n') +
    '\r\n'
  );
}
