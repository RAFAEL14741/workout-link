// Workout Link service worker: makes the link open with no signal.
// - Page loads: network first (3.5 s cap for gym "lie-fi"), else the cached app shell
// - /assets/* (hashed, never change): cache first
// - icons, logo, Google Fonts, YouTube thumbnails: show cached, refresh in background
// Supabase data is NOT cached here; the app caches it itself (src/lib/api.js).
const V = 'wl-v4'
const SCOPE = new URL(self.registration.scope)
const SHELL = new URL('index.html', SCOPE).href

// Precache the shell AND every /assets/ file it links. The first visit loads the page before
// this worker exists, so without this the JS/CSS were never cached → blank page offline.
self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil((async () => {
    const c = await caches.open(V)
    const res = await fetch(new Request(SCOPE.href, { cache: 'reload' }))
    const html = await res.clone().text()
    await c.put(SHELL, res)
    const files = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], SCOPE).href)
    // fonts are linked from INSIDE the CSS, not index.html: read each CSS file for url(...) too
    for (const f of files.filter((x) => x.endsWith('.css'))) {
      const css = await (await fetch(f)).text()
      for (const m of css.matchAll(/url\(["']?([^"')]+\.(?:woff2?|ttf|svg|png|jpg|webp))["']?\)/g)) files.push(new URL(m[1], f).href)
    }
    await c.addAll([...new Set(files)])
  })().catch(() => {}))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))

self.addEventListener('fetch', (e) => {
  const r = e.request
  if (r.method !== 'GET') return
  const u = new URL(r.url)

  if (r.mode === 'navigate' && u.origin === SCOPE.origin && u.pathname.startsWith(SCOPE.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(V)
      try {
        const res = await Promise.race([fetch(r), timeout(3500)])
        // GitHub Pages answers /w/<slug> with 404.html (= the app), so keep any HTML answer
        if (res.status < 500 && (res.headers.get('content-type') || '').includes('text/html')) c.put(SHELL, res.clone())
        return res
      } catch {
        return (await c.match(SHELL, { ignoreVary: true })) || Response.error()
      }
    })())
    return
  }

  if (u.origin === SCOPE.origin && u.pathname.startsWith(SCOPE.pathname + 'assets/')) {
    // ignoreVary: hosts that send `Vary: Origin` made module scripts miss the cache → blank page offline
    e.respondWith(caches.open(V).then(async (c) => (await c.match(r, { ignoreVary: true })) || fetch(r).then((res) => { if (res.ok) c.put(r, res.clone()); return res })))
    return
  }

  const swr = (u.origin === SCOPE.origin && /\.(png|svg|webp|jpg|ico)$/.test(u.pathname)) ||
    /^(fonts\.googleapis\.com|fonts\.gstatic\.com|i\.ytimg\.com)$/.test(u.hostname)
  if (swr) {
    e.respondWith(caches.open(V).then(async (c) => {
      const hit = await c.match(r, { ignoreVary: true })
      const net = fetch(r).then((res) => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res }).catch(() => hit)
      return hit || net
    }))
  }
})
