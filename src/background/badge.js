async function updateBadge() {
  const s = await getSettings();
  I18N.set(s.uiLang);
  const ready = (await hasConsent()) && (s.apiKey || s.provider === 'custom');
  chrome.action.setBadgeText({ text: ready ? '' : '!' });
  chrome.action.setBadgeBackgroundColor({ color: '#ff7a45' });
  chrome.action.setTitle({ title: ready ? 'SubContext' : 'SubContext — ' + t('badge_setup') });
}
