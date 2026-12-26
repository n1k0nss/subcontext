(() => {
  if (window.__subctxNetflix) return;
  window.__subctxNetflix = true;
  if (/(^|\.)netflix\.com$/.test(location.hostname)) {
    window.addEventListener('message', (e) => {
      const d = e.data;
      if (e.source !== window || !d || !d.__subctx || d.type !== 'seek' || !Number.isFinite(d.t)) return;
      try {
        const vp = window.netflix.appContext.state.playerApp.getAPI().videoPlayer;
        const id =
          vp.getAllPlayerSessionIds().find((x) => /^watch/.test(x)) || vp.getAllPlayerSessionIds()[0];
        vp.getVideoPlayerBySessionId(id).seek(Math.round(d.t * 1000));
      } catch (_) {}
    });
  }
})();
