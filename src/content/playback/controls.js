function navCues() {
  const e = current || entries[entries.length - 1];
  if (!e || e.old) return null;
  const k = norm(e.text);
  for (let i = transcripts.length - 1; i >= 0; i--) {
    if (
      transcripts[i].cues.some(
        (c) => Math.abs(c.start - e.t) < 4 && (norm(c.text) === k || k.includes(norm(c.text))),
      )
    )
      return transcripts[i].cues;
  }
  return null;
}

function seekTo(t) {
  if (!video) return;
  t = Math.max(0, t);
  hold = false;
  pendingCue = null;
  apDone = -1;
  apEntry = 0;
  if (/(^|\.)netflix\.com$/.test(location.hostname))
    window.postMessage({ __subctx: true, type: 'seek', t }, location.origin);
  else video.currentTime = t;
}

function jump(dir) {
  if (!video) return;
  const list = navCues() || entries.map((h) => ({ start: h.t })).sort((a, b) => a.start - b.start);
  const now = video.currentTime + 0.12;
  let i = -1;
  for (let k = 0; k < list.length && list[k].start <= now; k++) i = k;
  const c = list[Math.max(0, i + dir)];
  if (!c || (dir > 0 && i + 1 >= list.length)) return;
  seekTo(c.start - 0.05);
  if (video.paused) video.play().catch(() => {});
}

let hold = false,
  apDone = -1,
  apCue = null,
  apEntry = 0;

function holdPause() {
  hold = true;
  video.pause();
}

function releaseHold() {
  if (!hold) return;
  hold = false;
  if (pendingCue) {
    current = pendingCue;
    pendingCue = null;
    renderLine();
    if (settings.autoTranslate || altShown) translateEntry(current);
  } else onCue('', 'release');
}

function initAutoPause() {
  setInterval(() => {
    if (!settings.enabled || !settings.autoPause || !video || video.paused || !current) return;
    const cues = navCues();
    if (!cues) return;
    const now = video.currentTime;
    const c = cues.find((x) => now >= x.start && now < x.end);
    if (c) apCue = c;
    if (!apCue || apDone === apCue.start) return;
    if (now >= apCue.end - 0.12 && now < apCue.end + 1.5) {
      apDone = apCue.start;
      holdPause();
    }
  }, 50);
}
