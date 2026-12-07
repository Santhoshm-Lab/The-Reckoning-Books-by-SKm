// node render.js i n  -> part_i.mp4 (frames i*N/n .. (i+1)*N/n)
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const { spawn } = require('child_process');
const root = __dirname; const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.otf': 'font/otf', '.ttf': 'font/ttf' };
const [I, N] = process.argv.slice(2).map(Number); const FPS = 30;
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } }); p.on('pageerror', e => console.log('ERR', String(e)));
  await p.goto(`http://localhost:${srv.address().port}/index.html?render=1&v=1`); await p.waitForFunction(() => window.__ready, null, { timeout: 180000 });
  const TOTAL = await p.evaluate(() => window.TOTAL); const NF = Math.round(TOTAL * FPS); const a = Math.floor(NF * I / N), z = Math.floor(NF * (I + 1) / N);
  if (I === 0) 0 && fs.writeFileSync(path.join(root, 'sfx.json'), JSON.stringify({ TOTAL, SFX: await p.evaluate(() => window.__SFX) }));
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', path.join(root, `vpart${I}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  // warm-up: render a frame before the range so per-frame state (camera, canvases) is current
  if (a > 0) await p.evaluate(t => window.renderAt(t), (a - 1) / FPS);
  const t0 = Date.now();
  for (let k = a; k < z; k++) {
    await p.evaluate(t => window.renderAt(t), k / FPS);
    const buf = await p.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((k - a) % 150 === 0) console.log(`part${I} ${k - a}/${z - a} ${((Date.now() - t0) / Math.max(1, k - a) / 1000).toFixed(2)}s/f`);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r)); console.log(`part${I} done`); await b.close(); srv.close();
});
