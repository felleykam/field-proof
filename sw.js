/* Field Proof offline cache. Bump V when any file changes so phones pick up the new copy. */
const V = "fp-2026-12-15b", FILES = ["./", "index.html", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  /* the page: open the saved copy right away (no waiting on a weak signal), and quietly fetch a fresh one for next time */
  if (r.mode === "navigate"){
    const fresh = fetch(r).then(res => { if (res.ok){ const cp = res.clone(); caches.open(V).then(c => c.put("index.html", cp)); } return res; });
    e.waitUntil(fresh.catch(() => {}));
    e.respondWith(caches.match("index.html", {ignoreSearch: true}).then(m => m || fresh));
    return; }
  e.respondWith(caches.match(r, {ignoreSearch: true}).then(m => m || fetch(r)));
});
