function navCues() {
  const e = current || entries[entries.length - 1];
  if (!e || e.old) return null;
  const k = norm(e.text);
  for (let i = transcripts.length - 1; i >= 0; i--) {
    if (
      transcripts[i].cues.some(
        (c) =>
          (Math.abs(c.start - e.t) < 4 || (e.t >= c.start && e.t <= c.end)) &&
          (norm(c.text) === k || k.includes(norm(c.text))),
      )
    )
      return transcripts[i].cues;
  }
  return null;
}

let lastSeekAt = 0;

function onSeek() {
  lastSeekAt = Date.now();
  pendingCue = null;
  hovering = false;
  tipHovered = false;
  if (wordTip) hideTipSoon(0);
}

function seekTo(t) {
  if (!video) return;
  t = Math.max(0, t);
  onSeek();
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
  if (c) seekTo(c.start - 0.05);
  if (video.paused) video.play().catch(() => {});
}
