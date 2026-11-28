import { defineConfig, type Plugin } from 'vite'

function pwaShell(): Plugin {
  return {
    name: 'kaamsaathi-pwa',
    apply: 'build',
    generateBundle(_, bundle) {
      const assets = Object.keys(bundle).sort().filter(path => path.startsWith('assets/') && !path.endsWith('.map'))
      const shell = ['/', '/manifest.webmanifest', '/brand-mark.png', '/icon-192.png', '/icon-512.png', '/icon-maskable.png',
        ...assets.map(path => '/' + path)]
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `
const SHELL = ${JSON.stringify(shell)}
const PREFIX = 'kaamsaathi-shell-'
const VERSION = PREFIX + ${JSON.stringify('v2:' + assets.join(','))}
const FILES = new Set(SHELL.slice(1))

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(
    SHELL.map(path => new Request(new URL(path, self.location.origin), { cache: 'reload' }))
  )))
})

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(PREFIX) && key !== VERSION).map(key => caches.delete(key))
  )).then(() => self.clients.claim()))
})

self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname === '/api' || url.pathname.startsWith('/api/')) return
  // Use the installed HTML and its matching hashed assets together. A new worker
  // takes over when existing app tabs close, without reloading any open drafts.
  if (request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html' || url.pathname === '/app' || url.pathname === '/app/')) {
    event.respondWith(caches.open(VERSION).then(cache => cache.match('/')).then(page => page ?? fetch(request)))
  } else if (FILES.has(url.pathname)) {
    event.respondWith(caches.open(VERSION).then(cache => cache.match(url.pathname)).then(asset => asset ?? fetch(request)))
  }
})
` })
    },
  }
}

export default defineConfig({
  plugins: [pwaShell()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
})
