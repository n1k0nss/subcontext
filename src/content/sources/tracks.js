const hooked = new WeakSet();

function hookTracks(v) {
  if (hooked.has(v)) return;
  hooked.add(v);
  const onTrack = (track) => {
    if (!/subtitles|captions/.test(track.kind)) return;
    track.addEventListener('cuechange', () => {
      if (track.mode === 'disabled') return;
      const cues = [...(track.activeCues || [])];
      const text = SubParsers.clean(cues.map((c) => c.text || '').join('\n'));
      onCue(text, 'track');
    });
  };
  [...v.textTracks].forEach(onTrack);
  v.textTracks.addEventListener('addtrack', (e) => onTrack(e.track));
  v.textTracks.addEventListener('change', () => applyHideTracks());
  applyHideTracks();
}

function applyHideTracks() {
  if (!video) return;
  for (const t of video.textTracks) {
    if (!/subtitles|captions/.test(t.kind)) continue;
    if (settings.enabled && settings.hideOriginal && t.mode === 'showing') {
      t.mode = 'hidden';
      t.__subctxHidden = true;
    }
    if ((!settings.enabled || !settings.hideOriginal) && t.__subctxHidden && t.mode === 'hidden') {
      t.mode = 'showing';
      t.__subctxHidden = false;
    }
  }
}
