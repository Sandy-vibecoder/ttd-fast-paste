// Stands in for the browser-extension features the shared code uses, so phone and laptop run the same content.js.
const local = {
  read: keys => Object.fromEntries((keys === null ? Object.keys(localStorage).filter(k => k.startsWith('ttd:')).map(k => k.slice(4)) : [keys].flat()).map(k => [k, localStorage.getItem('ttd:' + k)]).filter(([, v]) => v !== null).map(([k, v]) => [k, JSON.parse(v)])),
  write: d => { for (const [k, v] of Object.entries(d)) localStorage.setItem('ttd:' + k, JSON.stringify(v)); }
};
const listeners = [];
// On this app's own pages: kept in this browser.
const ownPage = practice => ({
  ttdWeb: true, ttdPractice: practice, runtime: { id: 'web', sendMessage: () => { location.href = './'; } },
  storage: { onChanged: { addListener: f => listeners.push(f) }, local: {
    get: async keys => local.read(keys), set: async d => { local.write(d); },
    clear: async () => { for (const k of Object.keys(localStorage)) if (k.startsWith('ttd:')) localStorage.removeItem(k); }
  } }
});
// On TTD's page: people are held in memory only and are gone when the page closes. Only the tick order (numbers, no names) is remembered.
const onTTD = base => {
  const mem = {}; let app = null;
  try { Object.assign(mem, JSON.parse(sessionStorage.getItem('ttdHelperOrder') || '{}')); } catch {}
  const set = async d => {
    Object.assign(mem, d); try { sessionStorage.setItem('ttdHelperOrder', JSON.stringify({ chosen: mem.chosen, order: mem.order })); } catch {}
    listeners.forEach(f => f(d));
  };
  addEventListener('message', e => {
    if (!app || e.source !== app || e.origin !== new URL(base).origin || !e.data?.ttdHelper) return;
    const { people, general } = e.data;
    if (mem.people && mem.people.length !== people.length) mem.chosen = mem.order = [];
    set({ people, general });
  });
  return {
    ttdWeb: true, runtime: { id: 'web', sendMessage: () => { app = window.open(base + '#send', 'ttdHelperList'); } },
    storage: { onChanged: { addListener: f => listeners.push(f) }, local: { get: async keys => Object.fromEntries([keys].flat().filter(k => mem[k] !== undefined).map(k => [k, mem[k]])), set } }
  };
};
