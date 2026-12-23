// The Reckoning Books by SKm — service worker
// Two jobs: (1) app-shell caching: the newest app page is opened whenever the server can be reached,
// and the saved copy when it cannot (offline or a very slow connection); (2) the PWA Share Target handler, so "The Reckoning Books" can appear as a destination when
// someone shares a photo (e.g. a receipt from WhatsApp) from their phone's share sheet — see
// manifest.json's share_target block and index.html's openSharedReceiptIntoScan().

const CACHE_NAME = 'rb-shell-v7'; // bump this string on any future shell-asset change to bust old caches
const SHARE_CACHE_NAME = 'rb-share-target';
const REMINDER_CACHE = 'rb-reminders'; // the filing dates the app saved on this device (see index.html, remCacheSave)
const CHECK_WAIT_MS = 3000;    // how long opening waits for the server to say whether there is a newer version
const DOWNLOAD_WAIT_MS = 8000; // how long opening waits, in all, for that newer version to arrive
const SHELL_ASSETS = [
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      await cache.addAll(SHELL_ASSETS).catch(()=>{ /* best-effort — a missing icon file shouldn't block install */ });
      await savePage(cache, await fetch('./index.html', { cache: 'no-cache' }));
    }).catch(()=>{ /* the page is saved on a later visit instead */ })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(async names => {
      const old = names.filter(n => n !== CACHE_NAME && n !== SHARE_CACHE_NAME && n !== REMINDER_CACHE);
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

// The app's code is in its own files (see tools/build.js), named in the page:
//   app.<fingerprint>.js         what every person needs: always saved together with the page
//   app.<part>.<fingerprint>.js  one country's screens, or the Arabic and Russian words: saved once this device has used that part
// A page is only saved once the code it needs is saved too, so the saved copy always opens; code older than the previous version is removed.
const CODE_FILE = /\/app\.(?:[a-z]+\.)?[0-9a-f]+\.js/g;
const partOf = p => (p.match(/\/app\.([a-z]+)\.[0-9a-f]+\.js$/) || [])[1] || '';
const isCode = r => !!(r && r.ok && (r.headers.get('content-type') || '').includes('javascript'));
async function savePage(cache, resp){
  if(!isRealPage(resp)) return false;
  const codeOf = async r => [...new Set((await r.clone().text()).match(CODE_FILE) || [])].map(p => new URL(p, self.location.origin).href);
  const named = await codeOf(resp), before = await cache.match('./index.html');
  const used = new Set((await cache.keys()).map(k => partOf(new URL(k.url).pathname))); // the parts this device has used so far
  const need = named.filter(u => { const p = partOf(new URL(u).pathname); return !p || used.has(p); });
  const keep = before ? named.concat(await codeOf(before)) : named; // the previous page may be opening at this very moment
  for(const u of need){
    if(await cache.match(u)) continue;
    const r = await fetch(u);
    if(!isCode(r)) return false;
    await cache.put(u, r);
  }
  await cache.put('./index.html', resp);
  for(const k of await cache.keys()) if(new URL(k.url).pathname.search(CODE_FILE) === 0 && !keep.includes(k.url)) await cache.delete(k);
  return true;
}
// A part that is used for the first time: saved for the next time, also without internet.
async function openPart(event){
  const saved = await caches.match(event.request); if(saved) return saved;
  const r = await fetch(event.request);
  if(isCode(r)){ const copy = r.clone(); event.waitUntil(caches.open(CACHE_NAME).then(c => c.put(event.request.url, copy)).catch(() => {})); }
  return r;
}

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
    if(isRealPage(fresh)) event.waitUntil(savePage(cache, fresh.clone()).catch(() => {}));
    return fresh || Response.error();
  }
  let openedSaved = false;
  // resolves true once a newer version is completely saved, false when there is none
  const update = network.then(async resp => {
    if(!isRealPage(resp)) return false;
    if(pageSig(resp) && pageSig(resp) === pageSig(cached)){ if(resp.body) resp.body.cancel().catch(() => {}); return false; }
    if(!await savePage(cache, resp)) return false;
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

// Reminders while the app is closed: the browser wakes this worker about once a day (installed app, Chrome and Edge)
// and it looks at the saved dates. A day the browser skips is caught up the next time: each date has one alert per
// chosen lead time (7, 3, 1 or 0 days before), sent at the first check on or after that day, and one when it is late.
async function checkDue(now = new Date()){
  if(self.Notification && Notification.permission !== 'granted') return 0;
  const cache = await caches.open(REMINDER_CACHE), r = await cache.match('/rb-reminders.json');
  if(!r) return 0;
  const D = await r.json(), sent = D.sent = D.sent || {}, pad = n => String(n).padStart(2, '0'), today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const dayNo = d => Math.round(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000), due = [];
  for(const [cid, co] of Object.entries(D.cos || {})) for(const it of co.items || []){
    const n = dayNo(it.d) - dayNo(today), lead = n < 0 ? (n >= -30 ? 'late' : null) : (co.days || []).slice().sort((a, b) => a - b).find(x => n <= x);
    if(lead == null) continue;
    const key = [cid, it.k, it.d, lead].join('|'); if(sent[key]) continue;
    sent[key] = today; due.push({ n, t: it.t, co: co.name });
  }
  if(!due.length) return 0;
  due.sort((a, b) => a.n - b.n);
  const when = n => n < 0 ? 'Overdue' : n === 0 ? 'Due today' : n === 1 ? 'Due tomorrow' : `Due in ${n} days`, one = due.length === 1, hour = now.getHours();
  await self.registration.showNotification(one ? `${when(due[0].n)}: ${due[0].t}` : `${due.length} filing dates need attention`, {
    body: one ? due[0].co : due.slice(0, 4).map(x => `${when(x.n)}: ${x.t} — ${x.co}`).join('\n') + (due.length > 4 ? `\nand ${due.length - 4} more` : ''),
    icon: 'icon-192.png', badge: 'icon-192.png', tag: 'rb-due', renotify: true, silent: hour < 8 || hour >= 21 });
  await cache.put('/rb-reminders.json', new Response(JSON.stringify(D), { headers: { 'Content-Type': 'application/json' } }));
  return due.length;
}
self.addEventListener('periodicsync', event => { if(event.tag === 'rb-due') event.waitUntil(checkDue().catch(() => {})); });
// Parts the page fetched before this worker was in charge (the very first visit).
self.addEventListener('message', event => { const d = event.data; if(!d || d.type !== 'rb-part' || typeof d.path !== 'string' || !partOf(d.path)) return;
  event.waitUntil(caches.open(CACHE_NAME).then(async c => { const u = new URL(d.path, self.location.origin); if(u.origin !== self.location.origin || await c.match(u.href)) return; const r = await fetch(u.href); if(isCode(r)) await c.put(u.href, r); }).catch(() => {})); });
self.addEventListener('message', event => { if(event.data && event.data.type === 'rb-check-due') event.waitUntil(checkDue().catch(() => {})); });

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
  if(event.request.mode === 'navigate' && url.pathname.startsWith(scopePath + 'i/')) return; // a customer's online invoice: never the app page instead
  // Any other page: straight to the network, falling back to the saved app page only when offline.
  if(event.request.mode === 'navigate'){
    event.respondWith(fetch(event.request).catch(() => caches.match('./index.html')));
    return;
  }

  if(url.origin === self.location.origin && partOf(url.pathname)){ event.respondWith(openPart(event)); return; }

  // Everything else same-origin (icons, manifest): cache-first, falling back to network.
  if(url.origin === self.location.origin){
    event.respondWith(
      caches.match(event.request).then(cached => cached || fetch(event.request))
    );
  }
});
