function contextFor(entry, n = settings.contextLines) {
  const i = entries.indexOf(entry);
  const before = entries
    .slice(Math.max(0, i - n), i)
    .filter((h) => !h.old)
    .map((h) => h.text);
  let after = [];
  const key = norm(entry.text);
  for (let k = transcripts.length - 1; k >= 0 && !after.length; k--) {
    const cues = transcripts[k].cues;
    const idx = cues.findIndex((c) => norm(c.text) === key);
    if (idx >= 0) after = cues.slice(idx + 1, idx + 3).map((c) => c.text);
  }
  return { title: document.title.slice(0, 120), src: srcLang(), before, line: entry.text, after };
}

function activeCues() {
  if (!transcripts.length) return null;
  if (current) {
    const k = norm(current.text);
    for (let i = transcripts.length - 1; i >= 0; i--)
      if (transcripts[i].cues.some((c) => norm(c.text) === k)) return transcripts[i].cues;
  }
  return transcripts[transcripts.length - 1].cues;
}
