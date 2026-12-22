// The site opens the newest version after a release, for people whose browser already holds a saved copy.
// The real service-worker.js runs in a real browser against a small local server with an "old" and a "new" page.
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright'); const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html');
const SW = process.env.RB_SW || path.join(path.dirname(fs.realpathSync(FILE)), 'service-worker.js');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PAGE = v => `<!doctype html><title>${v}</title><h1>${v}</h1><script>window.msgs=0;navigator.serviceWorker.addEventListener('message',e=>{if(e.data.type==='rb-sw-updated')msgs++});navigator.serviceWorker.register('service-worker.js')</script>` + '<!-- x -->'.repeat(20000) + '<p id="end">end</p>';
async function site(port) {
  const st = { v:'old', headerMs:0, bodyMs:0, down:false, breakOff:false, status:200, gets:0 }; const socks = new Set();
  const srv = http.createServer(async (q, s) => { const p = q.url.split('?')[0]; if (st.down) return q.socket.destroy();
    if (p === '/service-worker.js') { s.writeHead(200, { 'content-type':'text/javascript', 'cache-control':'no-cache' }); return s.end(fs.readFileSync(SW)); }
    if (p === '/' || p === '/index.html') { st.gets++; const v = st.v, b = Buffer.from(PAGE(v)), brk = st.breakOff; if (st.headerMs) await sleep(st.headerMs);
      if (st.status !== 200) { s.writeHead(st.status, { 'content-type':'text/html' }); return s.end('<h1>error</h1>'); }
      s.writeHead(200, { 'content-type':'text/html', 'cache-control':'no-cache', etag:`"${v}"`, 'content-length':b.length });
      if (st.bodyMs || brk) { s.write(b.subarray(0, 1000)); await sleep(st.bodyMs || 200); if (brk) return s.destroy(); return s.end(b.subarray(1000)); }
      return s.end(b); }
    s.writeHead(200); s.end('x'); });
  srv.on('connection', c => { socks.add(c); c.on('close', () => socks.delete(c)); });
  await new Promise(r => srv.listen(port, '127.0.0.1', r));
  const b = await chromium.launch({ args:['--no-proxy-server'] }), c = await b.newContext();
  const visit = async () => { const p = await c.newPage(), t = Date.now(); await p.goto(`http://localhost:${port}/`, { waitUntil:'load' }); return { p, h:await p.textContent('h1'), end:!!(await p.$('#end')), ms:Date.now() - t }; };
  const first = await visit(); await first.p.evaluate(() => navigator.serviceWorker.ready); await sleep(600); await first.p.close();
  return { st, visit, close:async () => { await b.close(); socks.forEach(x => x.destroy()); srv.close(); } };
}
(async () => {
  const base = 9500 + Math.floor(Math.random() * 300);
  await Promise.all([
    (async () => { const S = await site(base); let r = await S.visit(); ok(r.h === 'old' && r.ms < 1500, `No release: opens the saved copy quickly (${r.ms} ms)`); await r.p.close();
      S.st.v = 'new'; r = await S.visit(); ok(r.h === 'new' && r.end, 'After a release: the very first opening shows the new version, complete'); await sleep(300); ok(await r.p.evaluate(() => msgs) === 0, '…and it is not told to reload'); 
      S.st.v = 'newer'; const r2 = await S.visit(); ok(r2.h === 'newer', 'Next release: shown at once again'); await sleep(300); ok(await r.p.evaluate(() => msgs) === 1, 'A tab still open on the older version is told to offer Reload'); await r2.p.close();
      S.st.down = true; r = await S.visit(); ok(r.h === 'newer' && r.end, 'Offline: the saved copy opens'); { const q = await r.p.context().newPage(); const shown = await q.goto(`http://localhost:${base}/i/${'A'.repeat(40)}`).then(() => q.textContent('body'), () => 'browser message'); ok(!/newer/.test(shown), 'Offline: an online invoice link never shows the app instead'); await q.close(); } S.st.down = false;
      S.st.v = 'x'; S.st.status = 503; r = await S.visit(); ok(r.h === 'newer', 'Server error page: never shown or saved, the saved copy opens'); S.st.status = 200;
      S.st.v = 'half'; S.st.breakOff = true; r = await S.visit(); ok(r.h === 'newer' && r.end, 'Download breaks off half-way: the complete saved copy opens'); S.st.breakOff = false;
      r = await S.visit(); ok(r.h === 'half' && r.end, '…and the next opening gets the new version'); await S.close(); })(),
    (async () => { const S = await site(base + 400); S.st.v = 'new'; S.st.headerMs = 6000; let r = await S.visit(); ok(r.h === 'old' && r.ms < 5000, `Server silent for 6 s: the saved copy opens after about 3 s (${r.ms} ms)`);
      await sleep(4500); ok(await r.p.evaluate(() => msgs) === 1, '…and the page is told when the new version is saved'); S.st.headerMs = 0; r = await S.visit(); ok(r.h === 'new', '…and the next opening shows it'); await S.close(); })(),
    (async () => { const S = await site(base + 800); S.st.v = 'new'; S.st.bodyMs = 11000; let r = await S.visit(); ok(r.h === 'old' && r.ms > 7000 && r.ms < 10000, `Very slow download: the saved copy opens after about 8 s (${r.ms} ms)`);
      await sleep(4500); ok(await r.p.evaluate(() => msgs) === 1, '…and the page is told when the new version is saved'); await S.close(); })(),
    (async () => { const { browser, page, errors } = await open(FILE); await page.waitForFunction(() => screen === 'landing');
      const R = await page.evaluate(() => { const out = {}; let n = 0; rbReloadPage = () => { n++; }; const T = () => (document.getElementById('toastHost').innerText || ''); const again = () => { rbUpdateOffered = false; n = 0; try { sessionStorage.removeItem('rb_quiet_refresh'); } catch (e) {} toastStack.length = 0; renderToastHost(); };
        again(); rbOfferUpdate(); out.landing = [n, T()]; rbUpdateOffered = false; rbOfferUpdate(); out.twice = [n, T()];
        again(); const i = document.createElement('input'); document.body.appendChild(i); i.focus(); rbOfferUpdate(); out.typing = [n, T()]; i.remove();
        again(); const keep = screen; screen = 'app'; rbOfferUpdate(); out.app = [n, T()]; screen = keep; return out; });
      ok(R.landing[0] === 1 && !R.landing[1], 'Landing page: refreshes itself when a new version arrives'); ok(R.twice[0] === 1 && /new version/.test(R.twice[1]), 'Never refreshes itself twice in a minute (no loop); offers Reload instead');
      ok(R.typing[0] === 0 && /new version/.test(R.typing[1]), 'Someone typing is not interrupted: Reload is offered'); ok(R.app[0] === 0 && /new version/.test(R.app[1]), 'Inside a company: never refreshed by itself, Reload is offered');
      ok(!errors.length, 'No errors on the page ' + errors.slice(0, 2)); await browser.close(); })(),
  ]);
  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
