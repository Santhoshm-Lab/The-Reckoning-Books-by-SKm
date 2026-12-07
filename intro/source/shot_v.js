// usage: node shot.js out.png t1,t2,...   (renders frames and makes a contact sheet via python)
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const root = __dirname; const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.otf': 'font/otf', '.ttf': 'font/ttf' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const port = srv.address().port; const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(`http://localhost:${port}/index.html?render=1&v=1`); await p.waitForFunction(() => window.__ready || false, null, { timeout: 120000 }).catch(e => console.log('TIMEOUT', errs));
  console.log('TOTAL', await p.evaluate(() => window.TOTAL)); const ts = process.argv[3].split(',').map(Number); const outs = [];
  for (const t of ts) { const t0 = Date.now(); await p.evaluate(t => window.renderAt(t), t); const f = `${root}/_f${outs.length}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 85 }); outs.push(f); console.log('t', t, Date.now() - t0, 'ms'); }
  if (errs.length) console.log('ERRORS', errs.slice(0, 8).join('\n'));
  fs.writeFileSync(path.join(root, '_list.txt'), outs.join('\n')); await b.close(); srv.close();
});
