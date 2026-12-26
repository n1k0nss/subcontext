function say(text, onend) {
  try {
    speechSynthesis.cancel();
    const lang = srcLang();
    const u = new SpeechSynthesisUtterance(text.replace(/\n/g, ' '));
    u.lang = lang === 'en' ? 'en-US' : lang;
    u.rate = 0.9;
    const voices = speechSynthesis.getVoices().filter((x) => subctxLang(x.lang) === lang);
    const v = voices.find((x) => /^en[-_]US/i.test(x.lang)) || voices[0];
    if (v) u.voice = v;
    if (onend) u.onend = u.onerror = onend;
    speechSynthesis.speak(u);
  } catch (_) {
    onend && onend();
  }
}

function sayLine(text) {
  const v = video && !video.paused ? video : null;
  if (v) v.pause();
  say(text, () => {
    if (v && v.paused) v.play().catch(() => {});
  });
}
