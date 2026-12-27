const V = "ttd-f52950993e-8262f6d7"
addEventListener("install", (e) => { skipWaiting(); e.waitUntil(caches.open(V).then((c) => c.addAll(["./","practice.html","app-bundle.js","practice-bundle.js","template.xlsx","icon48.png","icon128.png","manifest.webmanifest"]))) })
addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith("ttd-") && x !== V).map((x) => caches.delete(x)))).then(() => clients.claim())))
// Newest version when online, saved copy when not
addEventListener("fetch", (e) => { if (e.request.method === "GET" && new URL(e.request.url).origin === location.origin) e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true }))) })
