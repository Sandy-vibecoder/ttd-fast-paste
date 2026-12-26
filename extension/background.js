const openSetup = () => chrome.tabs.create({ url: chrome.runtime.getURL('setup.html') });
chrome.action.onClicked.addListener(openSetup);
chrome.runtime.onInstalled.addListener(d => { if (d.reason === 'install') openSetup(); });
chrome.runtime.onMessage.addListener(m => { if (m === 'open-setup') openSetup(); });
