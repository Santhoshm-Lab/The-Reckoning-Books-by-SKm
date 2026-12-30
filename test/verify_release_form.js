// The form that goes on the website (tools/build.js): same app, code in its own file, short icon list; and service-worker.js
// keeping the page and its code file together. Runs the real release step and the real service worker in a real browser.
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync, spawnSync } = require('child_process'); const { chromium } = require('playwright'); const { open } = require('./harness');
const ROOT = path.join(__dirname, '..'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'rbrel-')), OUT = path.join(TMP, 'dist');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); }; const sleep = ms => new Promise(r => setTimeout(r, ms));
const SW = fs.readFileSync(path.join(ROOT, 'service-worker.js'));
async function site() {
  const st = { v:'a1', js:{ a1:1 }, down:false, slowCode:0 }, socks = new Set();
  const srv = http.createServer(async (q, s) => { if (st.down) return q.socket.destroy(); const p = q.url.split('?')[0], m = p.match(/^\/app\.([0-9a-f]+)\.js$/);
    if (p === '/service-worker.js') { s.writeHead(200, { 'content-type':'text/javascript' }); return s.end(SW); }
    if (m) { if (st.slowCode) await sleep(st.slowCode); if (!st.js[m[1]]) { s.writeHead(404); return s.end('no'); } s.writeHead(200, { 'content-type':'text/javascript', 'cache-control':'no-store' }); return s.end(`document.title='code ${m[1]}'`); }
    if (p === '/' || p === '/index.html') { s.writeHead(200, { 'content-type':'text/html', etag:`"${st.v}"` }); return s.end(`<!doctype html><h1>${st.v}</h1><script src="/app.${st.v}.js"></script><script>navigator.serviceWorker.register('/service-worker.js')</script>`); }
    s.writeHead(200); s.end('x'); });
  srv.on('connection', c => { socks.add(c); c.on('close', () => socks.delete(c)); }); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const port = srv.address().port;
  const b = await chromium.launch({ args:['--no-proxy-server'] }), c = await b.newContext();
  const visit = async () => { const p = await c.newPage(); await p.goto(`http://localhost:${port}/`, { waitUntil:'load' }); return { p, h:await p.textContent('h1'), t:await p.title() }; };
  const saved = p => p.evaluate(async () => { const o = []; for (const n of await caches.keys()) for (const k of await (await caches.open(n)).keys()) o.push(new URL(k.url).pathname); return o.filter(x => /app\.|index/.test(x)).sort().join(' '); });
  return { st, visit, saved, close:async () => { await b.close(); socks.forEach(x => x.destroy()); srv.close(); } };
}
(async () => {
  execFileSync('node', [path.join(ROOT, 'tools/build.js'), '--out', OUT], { stdio:'pipe' });
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), html = fs.readFileSync(path.join(OUT, 'index.html'), 'utf8'), files = fs.readdirSync(OUT), code = (html.match(/<script src="\/(app\.[0-9a-f]{12}\.js)"><\/script>/) || [])[1]; /* the other app.….js files are the parts, see verify_h121_parts.js */
  ok(code && files.includes(code) && html.includes(`<script src="/${code}"></script>`) && html.includes(`<link rel="preload" as="script" href="/${code}" fetchpriority="low">`), 'The code is in its own file, named by its content, and the page asks for it early');
  ok(html.length < 1.5e6 && fs.statSync(path.join(OUT, code)).size < src.length * 0.85, `The page is small (${(html.length / 1e6).toFixed(2)} MB) and the code is trimmed`);
  ok(!files.some(f => /^(test|tools|node_modules|firebase\.json|\.git.*)$/.test(f)) && ['admin.html', 'privacy.html', 'terms.html', 'refund.html', 'service-worker.js', 'manifest.json', '.well-known'].every(f => files.includes(f)), 'Every public page is there; tests and tools are not');
  const fb = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase.json'), 'utf8')).hosting; ok(fb.public === 'dist' && fb.rewrites.some(r => r.source === '!/app.*.js') && !fb.rewrites.some(r => r.source === '**'), 'The website is released from this form, and a missing code file is never answered with a page');
  ok(fb.rewrites[0].source === '/i/**' && fb.rewrites[0].destination === '/invoice.html' && ['invoice.html', 'invoice.js'].every(f => files.includes(f)), 'Online invoice links open the invoice page, which is released too');
  const names = (html.match(/icon_names=([a-z0-9_,]+)/) || [])[1]; if (names) { const have = new Set(names.split(',')); ok([...src.matchAll(/^\s*'[A-Za-z ]+':\s*\{ icon:'([a-z_]+)'/gm)].every(m => have.has(m[1])) && ['chevron_left', 'view_week', 'view_agenda', 'search', 'visibility_off'].every(n => have.has(n)), `Icon font: only the ${have.size} icons in use`); } else console.log('  (Google Fonts not reachable — the full icon font is kept)');
  // a mistake in the page stops the release
  const bad = path.join(TMP, 'bad.html'); fs.writeFileSync(bad, src.replace('\nlet rbPlatform = ', '\nlet let rbPlatform = ')); const r = spawnSync('node', [path.join(ROOT, 'tools/build.js'), '--page', bad, '--out', path.join(TMP, 'x')]); ok(r.status === 1 && /mistake/.test(r.stderr) && !fs.existsSync(path.join(TMP, 'x')), 'A page with a mistake in its code stops the release');
  await Promise.all([
    (async () => { const { browser, page, errors } = await open(path.join(OUT, 'index.html')); await page.waitForFunction(() => screen === 'landing' && document.getElementById('landingNav')); ok(!errors.length, 'The released form opens the landing page without errors ' + errors.slice(0, 2));
      ok(await page.evaluate(b => RB_BUILD === b, src.match(/const RB_BUILD = '([^']+)'/)[1]), 'Same version as index.html'); await browser.close(); })(),
    (async () => { const b = await chromium.launch(), p = await b.newPage(); let n = 0; await p.route('**/*', q => { const u = q.request().url(); if (u.endsWith('.html')) { n++; return q.fulfill({ contentType:'text/html', body:html }); } return /app\./.test(u) ? q.fulfill({ status:404, body:'' }) : q.abort(); });
      await p.goto('http://rb.test/index.html', { waitUntil:'domcontentloaded' }); await p.waitForFunction(() => /could not be downloaded/.test((document.getElementById('rbBootMsg') || {}).textContent)); ok(n === 2 && await p.$eval('#rbBootRetry', e => !e.hidden), 'Code file missing: tries once more by itself, then offers "Try again" (never a loop)'); await sleep(3500); ok(/could not be downloaded/.test(await p.textContent('#rbBootMsg')), '…and the message stays'); await b.close(); })(),
    (async () => { const S = await site(); let v = await S.visit(); await v.p.evaluate(() => navigator.serviceWorker.ready); await sleep(700); ok(await S.saved(v.p) === '/app.a1.js /index.html', 'First visit: the page and its code file are saved together');
      S.st.down = true; v = await S.visit(); ok(v.h === 'a1' && v.t === 'code a1', 'Offline: the saved page opens with its code'); S.st.down = false;
      S.st.v = 'b2'; S.st.js = { b2:1 }; v = await S.visit(); ok(v.h === 'b2' && v.t === 'code b2', 'After a release: the first opening shows the new page with the new code');
      S.st.v = 'c3'; S.st.js = {}; v = await S.visit(); ok(v.h === 'b2' && v.t === 'code b2', 'New code cannot be fetched: the previous version still opens, complete');
      S.st.js = { c3:1 }; v = await S.visit(); ok(v.h === 'c3' && v.t === 'code c3', '…and the next opening gets the new one'); await sleep(300); ok(await S.saved(v.p) === '/app.b2.js /app.c3.js /index.html', 'Only this version and the one before are kept');
      S.st.v = 'd4'; S.st.js = { d4:1 }; S.st.slowCode = 9500; v = await S.visit(); ok(v.h === 'c3' && v.t === 'code c3', 'Very slow download: the saved version opens instead of waiting'); await S.close(); })(),
  ]);
  fs.rmSync(TMP, { recursive:true }); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
