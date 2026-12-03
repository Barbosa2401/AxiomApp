// Minimal service worker: makes the app installable and shows a friendly page when offline.
// It never caches pages or API responses, so signed-in data is always fresh and private.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

const OFFLINE_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sem conexão</title></head><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0d0f14;color:#e2e8f0;font-family:system-ui,sans-serif;text-align:center;padding:24px"><div><h1 style="font-size:22px">Sem conexão</h1><p style="color:#94a3b8">Conecte-se à internet e abra o app novamente.</p></div></body></html>`

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return
  event.respondWith(
    fetch(event.request).catch(
      () => new Response(OFFLINE_HTML, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
    ),
  )
})
