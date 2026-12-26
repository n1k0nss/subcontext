const SUBCTX_PAGES = {
  welcome: 'src/pages/welcome/welcome.html',
  options: 'src/pages/options/options.html',
  library: 'src/pages/library/library.html',
};

function pageUrl(name, hash) {
  return chrome.runtime.getURL(SUBCTX_PAGES[name]) + (hash ? '#' + encodeURIComponent(hash) : '');
}
