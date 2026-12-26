const PREVIEW =
  '#video-preview, ytd-video-preview, #inline-preview-player, ytd-miniplayer:not([active]), .previewModal--player_container';

const SCAN_MS = 1500;
let shadowRoots = [];

const deepAll = (sel) => [document, ...shadowRoots].flatMap((r) => [...r.querySelectorAll(sel)]);

function innerRoot(el) {
  if (el.shadowRoot || el === host || !(el instanceof HTMLElement)) return el.shadowRoot;
  const closed = chrome.dom?.openOrClosedShadowRoot(el);
  return closed && closed.querySelector('video') ? closed : null;
}

function findShadowRoots(from) {
  for (const el of from.querySelectorAll('*')) {
    const inner = innerRoot(el);
    if (!inner) continue;
    if (!shadowRoots.includes(inner)) {
      shadowRoots.push(inner);
      listenTo(inner);
      if (observing) observeRoot(inner);
    }
    findShadowRoots(inner);
  }
}

function scanShadow() {
  if (IS_YT || document.hidden || !settings.enabled) return;
  if (video && video.isConnected && !video.paused) return;
  shadowRoots = shadowRoots.filter((r) => r.host.isConnected);
  findShadowRoots(document);
  const v = pickVideo();
  if (v && (!video || !video.isConnected || (!v.paused && video.paused))) setVideo(v);
}

function pickVideo() {
  const vids = deepAll('video').filter((v) => {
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
  observeDom();
  startWatching();
  hookTracks(v);
  ensureUi();
}

let watching = false;

async function startWatching() {
  if (watching) return;
  watching = true;
  await settingsReady.catch(warn);
  store.start();
  startStats();
  startPrefetch();
  startFileSync();
}

function listenTo(target) {
  for (const type of ['seeking', 'seeked'])
    target.addEventListener(
      type,
      (e) => {
        if (e.target === video) onSeek();
      },
      true,
    );
  target.addEventListener(
    'play',
    (e) => {
      if (!(e.target instanceof HTMLVideoElement)) return;
      setVideo(e.target);
      if (e.target !== video) return;
      onResume();
    },
    true,
  );
  target.addEventListener(
    'loadedmetadata',
    (e) => {
      if (e.target instanceof HTMLVideoElement && !video) setVideo(pickVideo());
    },
    true,
  );
}

function initVideo() {
  listenTo(document);
  setInterval(scanShadow, SCAN_MS);
}
