function siteSubsOff() {
  const player = video?.closest('.html5-video-player') || document;
  const yt = player.querySelector('.ytp-subtitles-button');
  return !!(yt && yt.getAttribute('aria-pressed') === 'false');
}

const READABLE_PLAYERS =
  '.html5-video-player, .watch-video, [data-uia="player"], .atvwebplayersdk-overlays-container, .btm-media-client-element, .video-js, .jwplayer, .plyr, .shaka-video-container';
const LIVE_TIMEOUT_MS = 6000;
let everLive = false;
let lastShownAt = 0;

function initFileSource() {
  window.addEventListener('message', (e) => {
    const d = e.data;
    if (e.source !== window || !d || !d.__subctx || d.type !== 'subtitle-file') return;
    const cues = SubParsers.parse(d.text);
    if (cues.length < 2) return;
    const i = transcripts.findIndex((t) => t.url === d.url);
    if (i >= 0) transcripts.splice(i, 1);
    transcripts.push({ url: d.url, cues, at: Date.now() });
    if (transcripts.length > 6) transcripts.shift();
  });
}

function startFileSync() {
  setInterval(() => {
    if (!settings.enabled || !video || video.paused || !transcripts.length) return;
    if (everLive || siteSubsOff() || document.querySelector(READABLE_PLAYERS)) return;
    if (Date.now() - lastSourceAt < LIVE_TIMEOUT_MS) return;
    const t = video.currentTime;
    const cues = transcripts[transcripts.length - 1].cues;
    const c = cues.find((x) => t >= x.start && t <= x.end);
    onCue(c ? c.text : '', 'file', { start: c?.start });
  }, 250);
}
