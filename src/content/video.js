const PREVIEW =
  '#video-preview, ytd-video-preview, #inline-preview-player, ytd-miniplayer:not([active]), .previewModal--player_container';

function pickVideo() {
  const vids = [...document.querySelectorAll('video')].filter((v) => {
    const r = v.getBoundingClientRect();
    return r.width > 160 && r.height > 90 && !v.closest(PREVIEW);
  });
  if (!vids.length) return null;
  const playing = vids.filter((v) => !v.paused);
  const pool = playing.length ? playing : vids;
  return pool.sort((a, b) => {
    const ra = a.getBoundingClientRect(),
      rb = b.getBoundingClientRect();
    return rb.width * rb.height - ra.width * ra.height;
  })[0];
}

function setVideo(v) {
  if (!v || v === video || v.closest(PREVIEW)) return;
  video = v;
  v.addEventListener('play', () => {
    if (v === video) releaseHold();
  });
  hookTracks(v);
  ensureUi();
  observeDom();
}

function initVideo() {
  document.addEventListener(
    'play',
    (e) => {
      if (e.target instanceof HTMLVideoElement) setVideo(e.target);
    },
    true,
  );
  document.addEventListener(
    'loadedmetadata',
    (e) => {
      if (e.target instanceof HTMLVideoElement && !video) setVideo(pickVideo());
    },
    true,
  );
}
