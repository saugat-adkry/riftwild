/* Lets the game start without a network. Pages are always asked for from the network first, past the browser's own cache, so nobody plays an old version while they are online.
   Files under assets/ carry a hash in their name: the same name is always the same file, so those come from the cache. */
const CACHE = 'riftwild-1', LISTS = 'riftwild-lists', HERE = new URL('./', self.location).href;
self.addEventListener('install', (e) => { e.waitUntil((async () => { const c = await caches.open(CACHE); await Promise.all(['./', './manifest.webmanifest', './icon-192.png', './icon-64.png'].map(async (u) => { const r = await fetch(u, { cache: 'no-cache' }); if (r.ok) await c.put(u, r); })); await self.skipWaiting(); })()); });
self.addEventListener('activate', (e) => { e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('riftwild-') && k !== CACHE && k !== LISTS) await caches.delete(k); await self.clients.claim(); })()); });

/** the newest there is; the kept copy only when there is no answer at all */
const fresh = async (req, key) => { const c = await caches.open(CACHE); try { const r = await fetch(req.url, { cache: 'no-cache' }); if (r.ok) await c.put(key, r.clone()); return r; } catch (no) { const had = await c.match(key); if (had) return had; throw no; } };
const hashed = async (req) => { const c = await caches.open(CACHE), had = await c.match(req.url); if (had) return had; const r = await fetch(req); if (r.ok) await c.put(req.url, r.clone()); return r; };
self.addEventListener('fetch', (e) => {
  const { request: q } = e, u = new URL(q.url); if (q.method !== 'GET' || !u.href.startsWith(HERE)) return; const path = u.href.slice(HERE.length).split(/[?#]/)[0];
  if (path.startsWith('assets/')) e.respondWith(hashed(q)); else if (q.mode === 'navigate') e.respondWith(fresh(q, HERE + (path === 'index.html' ? '' : path))); else if (/\.(webmanifest|png)$/.test(path) && !path.startsWith('images/')) e.respondWith(fresh(q, HERE + path));
});
/** a page tells which files it runs on: keep those, and let go of the ones no page needs any more */
self.addEventListener('message', (e) => { const d = e.data; if (!d || typeof d.page !== 'string' || !Array.isArray(d.files)) return; e.waitUntil((async () => {
  const c = await caches.open(CACHE), l = await caches.open(LISTS), page = d.page.replace(/index\.html$/, ''), files = [...new Set(d.files)].filter((f) => typeof f === 'string' && f.startsWith(HERE + 'assets/')); if (!files.length) return;
  await Promise.all(files.map(async (f) => { if (!(await c.match(f))) { const r = await fetch(f); if (r.ok) await c.put(f, r); } })); await l.put(new URL(page, HERE).href, new Response(JSON.stringify(files)));
  const need = new Set(); for (const k of await l.keys()) for (const f of await (await l.match(k)).json()) need.add(f); for (const k of await c.keys()) if (k.url.startsWith(HERE + 'assets/') && !need.has(k.url)) await c.delete(k);
})()); });
