const back = (n) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
};

function renderStats() {
  const days = Object.values(stats),
    sum = (k) => days.reduce((a, d) => a + (d[k] || 0), 0);
  if (!days.length && !vocab.length) {
    $('statsView').innerHTML = empty('st_empty');
    return;
  }
  let streak = 0;
  for (let i = stats[dayKey(back(0))] ? 0 : 1; stats[dayKey(back(i))]; i++) streak++;
  const min = Math.round(sum('sec') / 60),
    nf = (n) => n.toLocaleString(I18N.lang);
  const time =
    min >= 60 ? `${Math.floor(min / 60)} ${t('u_h')} ${min % 60} ${t('u_m')}` : `${min} ${t('u_m')}`;
  const tiles = [
    ['st_time', time],
    ['st_lines', nf(sum('lines'))],
    ['st_looks', nf(sum('looks'))],
    ['st_saved', nf(vocab.length)],
    ['st_streak', nf(streak)],
    ['st_eps', nf(episodes.filter((e) => !isShort(e)).length)],
  ];
  const data = [...Array(14)].map((_, i) => {
    const d = back(13 - i);
    return { d, v: Math.round(((stats[dayKey(d)] || {}).sec || 0) / 60) };
  });
  const top = Math.max(...data.map((x) => x.v), 1);
  const step = [1, 2, 5, 10, 15, 30, 60, 120, 240].find((s) => top / s <= 4) || Math.ceil(top / 4);
  const max = Math.ceil(top / step) * step;
  const short = (d) => d.toLocaleDateString(I18N.lang, { day: 'numeric', month: 'short' });
  $('statsView').innerHTML =
    `<div class="tiles">${tiles.map(([k, v]) => `<div class="tile"><b>${esc(v)}</b><span>${esc(t(k))}</span></div>`).join('')}</div>
    <div class="chart"><h2>${esc(t('st_chart'))}</h2><div class="plot">
      ${data.map((x) => `<div class="col" tabindex="0" aria-label="${esc(short(x.d))}: ${x.v} ${esc(t('u_m'))}"><i style="height:${(x.v / max) * 100}%"></i><span class="tipb">${esc(short(x.d))}: ${x.v} ${esc(t('u_m'))}</span><span class="d">${esc(short(x.d))}</span></div>`).join('')}
      ${[...Array(Math.round(max / step))].map((_, i) => `<span class="grid" style="bottom:${(((i + 1) * step) / max) * 100}%"><span>${(i + 1) * step}</span></span>`).join('')}
    </div><details><summary class="mut small">${esc(t('st_table'))}</summary><table><tr><th>${esc(t('st_day'))}</th><th>${esc(t('st_min'))}</th></tr>${data.map((x) => `<tr><td>${esc(short(x.d))}</td><td>${x.v}</td></tr>`).join('')}</table></details></div>`;
}
