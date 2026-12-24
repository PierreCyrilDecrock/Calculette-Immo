// Page : réseau d'abord, pour recevoir les nouvelles versions. Fichiers datés par leur nom : cache d'abord.
const CACHE = 'calculette-immo-1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) =>
  e.waitUntil(
    caches.keys().then((noms) => Promise.all(noms.filter((n) => n.startsWith('calculette-immo-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim()),
  ))
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  const reseau = () =>
    fetch(request).then((r) => {
      if (r.ok) {
        const copie = r.clone()
        e.waitUntil(caches.open(CACHE).then((c) => c.put(request, copie)))
      }
      return r
    })
  e.respondWith(
    request.url.includes('/assets/')
      ? caches.match(request).then((r) => r ?? reseau())
      : reseau().catch(() => caches.match(request, { ignoreSearch: true }).then((r) => r ?? Response.error())),
  )
})
