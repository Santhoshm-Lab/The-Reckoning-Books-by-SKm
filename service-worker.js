// The Reckoning Books by SKm — service worker
// Two jobs: (1) app-shell caching: the newest app page is opened whenever the server can be reached,
// and the saved copy when it cannot (offline or a very slow connection); (2) the PWA Share Target handler, so "The Reckoning Books" can appear as a destination when
// someone shares a photo (e.g. a receipt from WhatsApp) from their phone's share sheet — see
// manifest.json's share_target block and index.html's openSharedReceiptIntoScan().

const CACHE_NAME = 'rb-shell-v6'; // bump this string on any future shell-asset change to bust old caches
const SHARE_CACHE_NAME = 'rb-share-target';
const CHECK_WAIT_MS = 3000;    // how long opening waits for the server to say whether there is a newer version
const DOWNLOAD_WAIT_MS = 8000; // how long opening waits, in all, for that newer version to arrive
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(SHELL_ASSETS)).catch(()=>{ /* best-effort — a missing icon file shouldn't block install */ })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(async names => {
      const old = names.filter(n => n !== CACHE_NAME && n !== SHARE_CACHE_NAME);
      await Promise.all(old.map(n => caches.delete(n)));
      if(old.some(n => n.startsWith('rb-shell-'))) await tellWindows(); // pages opened by the previous worker may be an older version
    })
  );
  self.clients.claim();
});

// The Share Target POST — the browser sends the shared image (and whatever title/text accompanied
// it) as multipart/form-data straight to manifest.json's share_target.action, which is this same
// origin/scope, so no special hosting route or rewrite is needed: this fetch handler answers it
// directly without ever touching the network. The file is stashed in a dedicated cache (not
// IndexedDB — simplest thing that can hold a Blob) for index.html to retrieve once a company is open
// (see openSharedReceiptIntoScan()), then the browser is redirected back into the app as a normal GET
// so the page loads exactly as it would from any other link.
async function handleShareTarget(event){
  try{
    const formData = await event.request.formData();
    const file = formData.get('image');
    if(file){
      const cache = await caches.open(SHARE_CACHE_NAME);
      await cache.put('/shared-receipt', new Response(file, { headers: { 'Content-Type': file.type || 'image/jpeg' } }));
    }
  }catch(e){ /* best-effort — a share-target hiccup just means the user scans manually instead */ }
  return Response.redirect('./?shared-receipt=1', 303);
}

// Tells open windows that a newer version has been saved, so they can offer "Reload".
async function tellWindows(exceptId){
  const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  list.forEach(c => { if(c.id !== exceptId) c.postMessage({ type: 'rb-sw-updated' }); });
}
const pageSig = r => r ? (r.headers.get('etag') || r.headers.get('last-modified') || r.headers.get('content-length') || '') : '';
const isRealPage = r => !!(r && r.ok && r.type === 'basic' && (r.headers.get('content-type') || '').includes('text/html'));
const wait = ms => new Promise(r => setTimeout(() => r('late'), ms));

// Opening the app: ask the server which version is the newest (only the reply's headers are needed, so
// this is quick), then
//   same version as the saved copy  -> open the saved copy at once, nothing is downloaded;
//   newer version                   -> save it completely, then open it;
//   no reply in CHECK_WAIT_MS, or the download needs longer than DOWNLOAD_WAIT_MS, or offline
//                                   -> open the saved copy; the download carries on and the page is told
//                                      when it is ready.
// (Until v5 the saved copy was always opened first, so people saw the previous version after every release.)
// Only a genuine, successful same-origin page ever becomes the saved copy.
async function openAppPage(event){
  const started = Date.now();
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match('./index.html');
  const network = fetch(event.request, { cache: 'no-cache' }).catch(() => null);
  if(!cached){ // first visit: the page comes straight from the server
    const fresh = await network;
    if(isRealPage(fresh)) event.waitUntil(cache.put('./index.html', fresh.clone()).catch(() => {}));
    return fresh || Response.error();
  }
  let openedSaved = false;
  // resolves true once a newer version is completely saved, false when there is none
  const update = network.then(async resp => {
    if(!isRealPage(resp)) return false;
    if(pageSig(resp) && pageSig(resp) === pageSig(cached)){ if(resp.body) resp.body.cancel().catch(() => {}); return false; }
    await cache.put('./index.html', resp);
    await tellWindows(openedSaved ? undefined : (event.resultingClientId || event.clientId));
    return true;
  }).catch(() => false); // a download that breaks off leaves the saved copy as it was
  event.waitUntil(update); // keep the worker alive until the download is finished
  const reply = await Promise.race([network, wait(CHECK_WAIT_MS)]);
  if(reply && reply !== 'late'){
    const saved = await Promise.race([update, wait(Math.max(0, DOWNLOAD_WAIT_MS - (Date.now() - started)))]);
    if(saved === true){ const fresh = await cache.match('./index.html'); if(fresh) return fresh; }
  }
  openedSaved = true;
  return cached;
}

// Clicking a local notification (see index.html's showLocalNotification()) focuses an already-open
// app window/tab if one exists, or opens a new one otherwise, rather than doing nothing.
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for(const client of clientList){
        if('focus' in client) return client.focus();
      }
      if(self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const scopePath = new URL(self.registration.scope).pathname;

  // Share Target: a POST to our own scope carrying the shared file.
  if(event.request.method === 'POST' && url.pathname === scopePath){
    event.respondWith(handleShareTarget(event));
    return;
  }

  if(event.request.method !== 'GET') return; // let everything else (Firestore, Google Fonts, etc.) go straight to the network, untouched

  // The app page itself (/, /index.html, /?app=play …): see openAppPage(). Other pages (privacy.html,
  // terms.html, admin.html, .well-known …) are never answered from this cache and never saved as the app page.
  const isAppPage = event.request.mode === 'navigate'
    ? (url.pathname === scopePath || url.pathname === scopePath + 'index.html')
    : url.pathname.endsWith('/index.html');
  if(isAppPage && !url.searchParams.has('shared-receipt')){
    event.respondWith(openAppPage(event));
    return;
  }
  // Any other page: straight to the network, falling back to the saved app page only when offline.
  if(event.request.mode === 'navigate'){
    event.respondWith(fetch(event.request).catch(() => caches.match('./index.html')));
    return;
  }

  // Everything else same-origin (icons, manifest): cache-first, falling back to network.
  if(url.origin === self.location.origin){
    event.respondWith(
      caches.match(event.request).then(cached => cached || fetch(event.request))
    );
  }
});
