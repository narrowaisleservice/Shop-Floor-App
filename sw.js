/* Shop Floor Parts service worker.
   - The page itself: always fetched fresh when there's a connection (so an update you upload
     shows next time the app opens); the saved copy is only used when there's no signal.
   - Supabase (trucks, orders): never cached, always live.
   - Icons, fonts and the libraries: saved copy used straight away, refreshed in the background.
   - Parts manuals: the app keeps its own copies in the 'sfp-manuals' cache; this file never deletes it.
   Change VERSION if you ever edit this file. */
const VERSION = 'sfp-v3';
const KEEP = ['sfp-manuals'];
const CORE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './favicon-32.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && !KEEP.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.hostname.endsWith('supabase.co') || url.hostname.endsWith('supabase.in')) return;
  if (/\.pdf$/i.test(url.pathname)) return;   // manuals are saved by the app itself, not twice

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put('./index.html', copy)); }
          return res;
        })
        .catch(() => caches.match('./index.html').then((hit) => hit || caches.match('./')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => {
      const fresh = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
          return res;
        })
        .catch(() => hit);
      return hit || fresh;
    })
  );
});
