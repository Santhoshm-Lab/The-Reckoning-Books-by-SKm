// Makes the folder that goes on the website ("dist") from the files in this repository.
//
//   node tools/build.js            -> writes dist/
//
// index.html stays the ONE file to edit or upload. This step only changes how it is delivered:
//   1. The app's code is put in its own file (app.<fingerprint>.js) with comments and spare spaces removed.
//      Browsers download it alongside the page, and keep a ready-to-run copy, so opening is much faster.
//      Names inside the code are not changed.
//   2. The icon font is asked for with only the icons the app uses (about 85 KB instead of 4 MB).
//   3. That code is cut into parts: what opening needs, the rest (fetched right after opening), and one part per country,
//      so nobody downloads the rules of other countries (see tools/split.js).
//   4. service-worker.js is copied as it is; it saves the page and its code file together.
// If anything looks wrong the step stops with an error and nothing is released.
const fs = require('fs'), path = require('path'), crypto = require('crypto'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const SRC = path.resolve(arg('--page') || path.join(ROOT, 'index.html'));
const OUT = path.resolve(arg('--out') || path.join(ROOT, 'dist'));
const esbuild = require('esbuild');
const stop = m => { console.error('Release step stopped: ' + m); process.exit(1); };

function iconNames(code) {
  const known = new Set(fs.readFileSync(path.join(__dirname, 'icon-names.txt'), 'utf8').split(/\s+/).filter(Boolean)), used = new Set(['call_made']);
  for (const m of code.matchAll(/['"`]([a-z][a-z0-9_]+)['"`]/g)) if (known.has(m[1])) used.add(m[1]);                 // icon:'receipt_long'
  for (const m of code.matchAll(/tab-msym[^>]*>([^<]*)</g)) for (const w of m[1].match(/[a-z][a-z0-9_]+/g) || []) if (known.has(w)) used.add(w); // <span class="tab-msym">add</span>
  return [...used].sort();
}

(async () => {
  const src = fs.readFileSync(SRC, 'utf8');
  // the app's code: by far the largest plain <script> in the page
  let main = null; for (const m of src.matchAll(/<script>([\s\S]*?)<\/script>/g)) if (!main || m[1].length > main[1].length) main = m;
  if (!main || main[1].length < 1e6) stop('the app code was not found in index.html');
  let code;
  try { code = esbuild.transformSync(main[1], { minifyWhitespace: true, charset: 'utf8', target: 'es2022', legalComments: 'none' }).code; new vm.Script(code); }
  catch (e) { stop('the app code in index.html has a mistake in it — ' + e.message.slice(0, 600)); }
  // cut into parts (tools/split.js). If that is ever not possible the app is released in one piece, as before.
  const name = (p, t) => `app.${p ? p + '.' : ''}${crypto.createHash('sha256').update(t).digest('hex').slice(0, 12)}.js`, parts = {}; let where = {};
  if (!process.argv.includes('--one-file')) try {
    const small = t => esbuild.transformSync('x=' + t, { minify: true, target: 'es2022', charset: 'utf8' }).code.trim().slice(2).replace(/;$/, '');
    const cut = require('./split').split(code, JSON.parse(fs.readFileSync(path.join(__dirname, 'parts.json'), 'utf8')), { trace: process.argv.includes('--trace'), small });
    for (const p in cut.files) { new vm.Script(cut.files[p]); where[p] = '/' + name(p === 'rest' ? '' : p, cut.files[p]); parts[where[p].slice(1)] = cut.files[p]; }
    const main2 = cut.main(where); new vm.Script(main2); code = main2;
  } catch (e) { for (const k in parts) delete parts[k]; where = {}; console.warn('The code could not be cut into parts, so it is released in one file: ' + e.message); }
  const file = 'app.' + crypto.createHash('sha256').update(code).digest('hex').slice(0, 12) + '.js';
  // If the code file did not arrive (a release happened between the two downloads, or the connection dropped): fetch it
  // once more past any stored copy, then offer "Try again" instead of a page that never finishes opening.
  const recover = `<script>(function(){if(typeof renderGateway==='function')return;var k='rb_app_retry',n=0;try{n=Number(sessionStorage.getItem(k)||0);sessionStorage.setItem(k,String(Date.now()));}catch(e){n=Date.now();}if(Date.now()-n>30000){location.reload();return;}document.documentElement.classList.remove('rb-first');if(window.__rbBoot)window.__rbBoot.off=1;var m=document.getElementById('rbBootMsg'),b=document.getElementById('rbBootRetry');if(m)m.textContent='The app could not be downloaded. Please check your internet connection.';if(b){b.hidden=false;b.onclick=function(){location.reload();};}})();</script>`;
  let html = src.slice(0, main.index) + `<script src="/${file}"></script>\n${recover}` + src.slice(main.index + main[0].length);
  const once = (a, b, what) => { if (html.split(a).length !== 2) stop(what + ' was not found exactly once in index.html'); html = html.replace(a, () => b); };
  // The flag pictures (a font inside the page) come after the first screen: they were a third of what had to arrive before any text could show.
  const flags = (html.match(/<style id="rb-h85">[\s\S]*?<\/style>/) || [])[0], face = flags && (flags.match(/@font-face\{[^}]*\}/) || [])[0];
  if (!face) stop('The flag font was not found in index.html');
  once(flags, flags.replace(' id="rb-h85"', '').replace(face, ''), 'the flag style'); once(`<script src="/${file}"></script>`, `<style id="rb-h85">${face}</style>\n<script src="/${file}"></script>`, 'the app file');
  const list = Object.values(where); // read by service-worker.js, which saves the parts a person uses together with the page
  once('<meta charset="UTF-8">', `<meta charset="UTF-8">\n<link rel="preload" as="script" href="/${file}" fetchpriority="low">${list.length ? `\n<meta name="rb-parts" content="${list.join(' ')}">` : ''}`, 'the first line of the page head');

  // icon font: only the icons in use. Checked with Google first; the full font stays if the short list is refused.
  const names = iconNames(main[1]), full = (html.match(/https:\/\/fonts\.googleapis\.com\/css2\?family=Material\+Symbols\+Outlined:[^"]*/) || [])[0];
  if (full) {
    const small = `https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400..500,0..1,0&icon_names=${names.join(',')}&display=block`;
    let ok = false; try { const r = await fetch(small, { headers: { 'user-agent': 'Mozilla/5.0 Chrome/140.0 Safari/537.36' } }); ok = r.ok && /font-face/.test(await r.text()); } catch (e) {}
    if (ok) { html = html.replace(full, () => small); console.log(`Icon font: ${names.length} icons`); } else console.log('Icon font: the short list could not be confirmed, so the full font is kept');
  }

  if (fs.existsSync(OUT)) { if (!fs.existsSync(path.join(OUT, '.built-by-release-step'))) stop(`${OUT} already exists and was not made by this step`); fs.rmSync(OUT, { recursive: true }); }
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, '.built-by-release-step'), '');
  const skip = new Set(['index.html', 'firebase.json', 'skills-lock.json', 'node_modules', 'test', 'tools', 'functions', 'server', path.basename(OUT)]);
  for (const n of fs.readdirSync(ROOT)) {
    if (skip.has(n) || (n.startsWith('.') && n !== '.well-known') || /\.(md|zip)$/i.test(n)) continue;
    fs.cpSync(path.join(ROOT, n), path.join(OUT, n), { recursive: true });
  }
  fs.writeFileSync(path.join(OUT, 'index.html'), html); fs.writeFileSync(path.join(OUT, file), code); for (const p in parts) fs.writeFileSync(path.join(OUT, p), parts[p]);
  console.log(`dist/index.html ${(html.length / 1e6).toFixed(2)} MB, ${file} ${(code.length / 1e6).toFixed(2)} MB (was ${(src.length / 1e6).toFixed(2)} MB in one file)`);
  if (list.length) console.log('Parts: ' + Object.entries(where).map(([p, f]) => `${p} ${(parts[f.slice(1)].length / 1e6).toFixed(2)} MB`).join(', '));
})().catch(e => stop(e.stack));
