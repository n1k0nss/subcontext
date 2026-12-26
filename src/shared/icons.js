var SUBCTX_ICONS = {
  star: '<path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.6 9.7l5.8-.8z"/>',
  sound:
    '<path d="M11 5.5L6.8 9H4v6h2.8L11 18.5z"/><path d="M15 9.2a4 4 0 010 5.6M17.6 6.6a7.6 7.6 0 010 10.8"/>',
  panel: '<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><path d="M14.5 4.5v15"/>',
  help: '<path d="M9.3 9.2a2.8 2.8 0 115 1.9c-.9.9-2.3 1.4-2.3 3"/><path d="M12 17.6v.1"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  open: '<path d="M13.5 5H19v5.5M19 5l-8 8M17 14v3.5a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 015 17.5v-9A1.5 1.5 0 016.5 7H10"/>',
  prev: '<path d="M18 6.5v11L9.5 12zM6.5 6.5v11"/>',
  next: '<path d="M6 6.5v11l8.5-5.5zM17.5 6.5v11"/>',
  repeat: '<path d="M5 12a7 7 0 107-7H8.5"/><path d="M11 2.2L8 5l3 2.8"/>',
  pause: '<path d="M9 6.5v11M15 6.5v11"/>',
  gear: '<path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9"/><circle cx="15" cy="7.5" r="2"/><circle cx="9" cy="16.5" r="2"/>',
  book: '<path d="M5 5.5A1.5 1.5 0 016.5 4H19v13.5H6.5A1.5 1.5 0 005 19zM5 19a1.5 1.5 0 001.5 1.5H19v-3"/>',
  history:
    '<path d="M4.5 12a7.5 7.5 0 107.5-7.5A7.6 7.6 0 006 7.4L4.5 9"/><path d="M4.5 4.8V9h4.2M12 8.2V12l2.8 1.8"/>',
  chart: '<path d="M5 19.5v-6M12 19.5v-15M19 19.5v-9"/>',
  key: '<circle cx="8.5" cy="15.5" r="4"/><path d="M11.4 12.6L19.5 4.5M16 8l2.8 2.8"/>',
  globe:
    '<circle cx="12" cy="12" r="8"/><path d="M4 12h16M12 4c2.4 2.3 3.4 5 3.4 8s-1 5.7-3.4 8c-2.4-2.3-3.4-5-3.4-8S9.6 6.3 12 4z"/>',
  shield:
    '<path d="M12 3.500l7 2.500v5.500c0 4.2-2.8 7.4-7 9-4.2-1.6-7-4.8-7-9V6z"/><path d="M9 12l2.2 2.200L15.2 10"/>',
  play: '<path d="M8 5.500v13l10.5-6.500z"/>',
  text: '<path d="M4.5 17L9 6.5 13.5 17M6 13.500h6"/><path d="M19.5 11v6"/><circle cx="17" cy="14" r="2.5"/>',
  check: '<path d="M5.5 12.500l4.2 4.2 8.8-9.2"/>',
  bolt: '<path d="M13 3.500L5.5 13.500H12l-1 7 7.5-10H12z"/>',
  spark: '<path d="M12 4l1.8 5.200L19 11l-5.2 1.800L12 18l-1.8-5.200L5 11l5.2-1.800z"/>',
  trash: '<path d="M5 7h14M10 7V4.800h4V7M7 7l.8 12h8.400L17 7"/>',
  arrow: '<path d="M5 12h14M13.5 6.500L19 12l-5.5 5.5"/>',
};

function subctxIcon(name) {
  return `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SUBCTX_ICONS[name] || ''}</svg>`;
}
