// Runs the test files in test/ against the page that will be released.
//
//   node tools/build.js && node tools/run-tests.js                 all of them
//   node tools/run-tests.js --part 2/8                             one of eight equal parts (GitHub runs the parts side by side)
//   node tools/run-tests.js --page index.html --only two_step      another page, or only files whose name has these letters
//   RB_TODAY=real node tools/run-tests.js                          with the real date (test/clock.js says why they have a day of their own)
//
// A file that fails is run once more, alone, before it counts: a busy machine can make a timing check miss.
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.join(__dirname, '..'), arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const PAGE = path.resolve(ROOT, arg('--page', 'dist/index.html')), [part, parts] = arg('--part', '1/1').split('/').map(Number), only = arg('--only', ''), together = Number(arg('--together', 3));
if (!fs.existsSync(PAGE)) { console.error(PAGE + ' is missing — run "node tools/build.js" first'); process.exit(1); }
let secs = {}; try { secs = JSON.parse(fs.readFileSync(path.join(ROOT, 'test/seconds.json'), 'utf8')); } catch (e) {}
// These download real voice models from other sites, so another site's bad day would stop a release: run them by name.
const OUTSIDE = ['verify_voice_real_models.js'];
const all = fs.readdirSync(path.join(ROOT, 'test')).filter(f => /^verify_.*\.js$/.test(f) && f.includes(only) && (only || !OUTSIDE.includes(f))).sort((a, b) => (secs[b] || 20) - (secs[a] || 20) || (a < b ? -1 : 1));
const bins = Array.from({ length: parts }, () => ({ t: 0, f: [] })); for (const f of all) { const b = bins.reduce((m, x) => x.t < m.t ? x : m); b.t += secs[f] || 20; b.f.push(f); }
const mine = bins[part - 1].f, bad = [], took = {};
const OUT = process.env.RB_OUT || path.join(require('os').tmpdir(), 'rb-test-pictures'); fs.mkdirSync(OUT, { recursive: true }); // screenshots some tests take
const env = { ...process.env, RB_FILE: PAGE, RB_OUT: OUT, NODE_PATH: [path.join(ROOT, 'tools/node_modules'), process.env.NODE_PATH].filter(Boolean).join(path.delimiter), NODE_OPTIONS: [process.env.NODE_OPTIONS, `--require ${JSON.stringify(path.join(ROOT, 'test/clock.js'))}`].filter(Boolean).join(' ') }; // every test starts on the same day
const run = f => new Promise(done => { const t = Date.now(), p = spawn('node', [path.join('test', f), PAGE], { cwd: ROOT, env }); let out = ''; p.stdout.on('data', d => out += d); p.stderr.on('data', d => out += d);
  const kill = setTimeout(() => { out += '\n(stopped after 6 minutes)'; p.kill('SIGKILL'); }, 360000); p.on('close', c => { clearTimeout(kill); took[f] = Math.round((Date.now() - t) / 1000); done({ f, ok: c === 0, out }); }); });
(async () => {
  console.log(`Part ${part} of ${parts}: ${mine.length} of ${all.length} test files, page ${path.relative(ROOT, PAGE)}`);
  const queue = mine.slice(), again = [];
  await Promise.all(Array.from({ length: together }, async () => { while (queue.length) { const r = await run(queue.shift()); console.log(`${r.ok ? 'ok    ' : 'retry '} ${r.f} (${took[r.f]} s)`); if (!r.ok) again.push(r); } }));
  for (const r of again) { const s = await run(r.f); if (s.ok) { console.log(`ok     ${r.f} on the second try`); continue; } bad.push(r.f); console.log(`FAILED ${r.f}\n${s.out.split('\n').filter(l => !/^\s*✓/.test(l)).slice(-40).join('\n')}`); }
  if (process.argv.includes('--save-seconds')) fs.writeFileSync(path.join(ROOT, 'test/seconds.json'), JSON.stringify(Object.fromEntries(Object.entries({ ...secs, ...took }).sort()), null, 1) + '\n');
  console.log(bad.length ? `\n${bad.length} test file(s) failed: ${bad.join(', ')}` : `\nAll ${mine.length} test files passed`); process.exit(bad.length ? 1 : 0);
})();
