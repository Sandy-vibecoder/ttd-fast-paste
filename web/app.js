// The phone app's own page: saves the list, hands out the bookmark, and sends the list to TTD's page when asked.
const TTD = 'https://ttdevasthanams.ap.gov.in';
const loader = `javascript:(()=>{const s=document.createElement('script');s.src='${new URL(HELPER.file, location.href)}';s.integrity='${HELPER.integrity}';s.crossOrigin='anonymous';s.onerror=()=>alert('TTD%20Fast-Paste:%20no%20internet,%20or%20the%20bookmark%20is%20old.%20Copy%20it%20again%20from%20the%20app.');document.body.append(s)})()`.replace(/ /g, '%20');
const flash = (id, text) => { $(id).textContent = text; };
$('copy').addEventListener('click', async () => {
  $('code').value = loader;
  let ok = false;
  try { await navigator.clipboard.writeText(loader); ok = true; } catch { $('code').hidden = false; $('code').select(); ok = document.execCommand('copy'); }
  flash('copied', ok ? 'Copied. Now follow the steps below.' : 'Select the text above and copy it.');
});
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$(ios ? 'ios' : 'android').open = true;

// Opened by the helper on TTD's page. The browser only delivers this to TTD's own address.
if (location.hash === '#send' && window.opener) {
  const send = async () => {
    const d = await chrome.storage.local.get(['people', 'general']);
    if (!d.people?.length) return false;
    window.opener.postMessage({ ttdHelper: 1, people: d.people, general: d.general || {} }, TTD);
    $('sent').hidden = false; setTimeout(() => window.close(), 150);
    return true;
  };
  send().then(ok => { if (!ok) { $('sendbar').hidden = false; $('send').addEventListener('click', async () => { if (!await send()) flash('sendmsg', 'Load your sheet first.'); }); } });
}
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
