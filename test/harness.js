// Loads an index.html under http://rb.test with Firebase replaced by mock-firebase.js and other CDNs stubbed.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const MOCK = fs.readFileSync(path.join(__dirname, 'mock-firebase.js'), 'utf8');
async function open(file, opts = {}) {
  // an old copy (index.hNN.html) that isn't on this computer: open the page under test, see hasBefore()
  if (!fs.existsSync(file) && /index\.(h\d+|before)\.html$/.test(file)) file = process.env.RB_FILE || path.join(__dirname, '..', 'index.html');
  const browser = opts.browser || await chromium.launch();
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1366, height: 900 }, colorScheme: opts.dark ? 'dark' : 'light', ...(opts.ctx || {}) });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_|net::|integrity|Failed to load resource|favicon|service-worker|ServiceWorker/i.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept(opts.promptValue));
  await ctx.route('**/*', async (route) => {
    const u = route.request().url();
    if (/^https?:\/\/rb\.test\//.test(u)) {
      const p = u.replace(/^https?:\/\/rb\.test\//, '').split('?')[0] || 'index.html';
      if (p === 'index.html') return route.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(file) });
      const own = path.join(path.dirname(fs.realpathSync(file)), p); // app.<fingerprint>.js of the released form (tools/build.js)
      if (/^app\.([a-z]+\.)?[0-9a-f]+\.js$/.test(p) && fs.existsSync(own)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(own) });
      const f = path.join(__dirname, '..', p);
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ status: 200, body: fs.readFileSync(f) });
      return route.fulfill({ status: 404, body: '' });
    }
    if (opts.realJs) for (const [re, f] of opts.realJs) if (re.test(u)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(f) });  // a real library instead of the stub
    if (/gstatic\.com\/firebasejs\/.*firebase-app-compat/.test(u)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
    if (/\.js(\?|$)/.test(u)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stub */' });
    if (opts.allowFonts && /fonts\.(googleapis|gstatic)\.com/.test(u)) return route.continue();
    return route.abort();
  });
  await page.addInitScript(() => { try { navigator.serviceWorker && (navigator.serviceWorker.register = () => Promise.resolve({})); } catch (e) {} });
  if (!opts.coLang) await page.addInitScript(() => { try { if (localStorage.getItem('rb_co_lang') === null) localStorage.setItem('rb_co_lang', 'off'); } catch (e) {} });
  if (opts.initScript) await page.addInitScript(opts.initScript, opts.initArg);
  await page.goto((opts.secure ? 'https' : 'http') + '://rb.test/index.html'+(opts.query||''), { waitUntil: 'domcontentloaded' });
  // Storage compression (RBZ) is tested on its own (opts.rbz); everywhere else lists are kept plain so tests can read the store directly.
  if (!opts.rbz) await page.evaluate(() => { try { if (typeof RBZ !== 'undefined') RBZ.enabled = false; } catch (e) {} }).catch(() => {});
  if (opts.realJs) await page.waitForLoadState('load'); // these libraries load in the background
  // the released form comes in parts (tools/split.js): tests start with the shared ones here; verify_h121_parts.js (opts.parts) checks how they arrive
  if (!opts.parts) await page.evaluate(() => typeof __rbWant === 'function' ? Promise.all([__rbWant('rest'), __rbWant('words')]).then(() => {}) : undefined).catch(() => {});
  if (opts.waitFor) { await page.waitForFunction(opts.waitFor, null, { timeout: 30000 }); return { browser, ctx, page, errors }; }
  try { await page.waitForFunction(() => typeof renderGateway === 'function' && typeof screen !== 'undefined' && screen !== 'loading', null, { timeout: 30000 }); } catch (e) { console.log('LOAD FAIL', errors.slice(0, 8), await page.evaluate(() => [typeof renderGateway, String(typeof screen === 'string' ? screen : 'obj')]).catch(x => x.message)); throw e; }
  return { browser, ctx, page, errors };
}
// "Before / after" tests compare the app with an old copy saved when a fix was made (index.hNN.html next to index.html).
// That copy only exists where the fix was made. When it is missing, or is just the current app again (a runner that
// links every name to one file), hasBefore() is false and those tests skip their "before" checks instead of failing.
function hasBefore(before, after) {
  try {
    if (!before || !fs.existsSync(before)) return false;
    const a = fs.realpathSync(before), b = after && fs.existsSync(after) ? fs.realpathSync(after) : '';
    const cur = path.join(path.dirname(before), 'index.html'); // a runner that links every name to one file has no real old copy
    if (a === b || (fs.existsSync(cur) && fs.realpathSync(cur) === a)) return false;
    return !(b && fs.statSync(a).size === fs.statSync(b).size && fs.readFileSync(a).equals(fs.readFileSync(b)));
  } catch (e) { return false; }
}
// The app's source as written, for tests that look at the code itself. In the released form (tools/build.js) the page
// names a separate, trimmed code file, so the source is the index.html it was made from.
function sourceOf(file) {
  const own = fs.readFileSync(file, 'utf8');
  return /<script src="\/app\.[0-9a-f]+\.js">/.test(own) ? fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8') : own;
}
// speak to the assistant the way a person does: Reko in the bar, then Talk; while it is on, the same button talks to it
async function talk(page){
  const btn = await page.evaluate(() => { const v = [...document.querySelectorAll('[data-reko]')].find(b => b.offsetParent); v.setAttribute('data-t-reko', '1'); return rbv.on; });
  await page.click('[data-t-reko]'); if(!btn) await page.click('#rekoTalk');
}
module.exports = { talk,  open, hasBefore, sourceOf };
