// Makes tools/parts.json again: the names that opening the app needs, and those it does not.
//
//   node tools/make-parts.js        (about 10 minutes; then run the tests as usual)
//
// Not needed for every change. A new function that is in neither list stays in the main file, which is always right,
// only a little bigger. Run this now and then, after large updates. It opens every sample company, on a computer and on
// a phone, goes through all screens, and notes which pieces of code ran while opening and which only later.
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..'), { split, PARTS_OF } = require('./split'), { open } = require('../test/harness');
const CO = { co_skdemo:'India', co_usdemo:'United States', co_kedemo:'Kenya', co_bwdemo:'Botswana', co_ghdemo:'Ghana', co_ngdemo:'Nigeria', co_sademo:'Saudi Arabia', co_rudemo:'Russia', co_demo:'United Arab Emirates', co_ukdemo:'United Kingdom', co_ukstdemo:'United Kingdom', co_iedemo:'Ireland', co_iestdemo:'Ireland' };
const main = new Set(), rest = new Set(), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'rbmk-')), OUT = path.join(TMP, 'dist');
async function look(id, phone) {
  const { browser, page } = await open(path.join(OUT, 'index.html'), { parts:true, viewport: phone ? { width:390, height:844 } : { width:1366, height:900 }, secure:true }), used = () => page.evaluate(() => { const a = [...__rbUsed]; __rbUsed.clear(); return a; }), wait = ms => page.waitForTimeout(ms);
  await wait(3500); await page.evaluate(() => { screen = 'login'; renderLogin(); }); await wait(400);
  await page.evaluate(async () => { __fsStore.users = { a1:{ id:'a1', name:'Asha', username:'asha', role:'user', plan:'paid', planExpiry:'2099-01-01' } }; currentUser = { ...__fsStore.users.a1, isAdmin:false }; await loadFeatureFlags(); }); const first = await used();
  await page.evaluate(async () => { await ensureSkDemoCompany(); __rbUsed.clear(); try{ localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); }catch(e){} await loadCompanies(); screen = 'gateway'; renderGateway(); }); await wait(800);
  await page.evaluate(async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === id)))); tourStep = -1; modal = null; render(); }, id); await wait(6000); await page.evaluate(() => window.scrollTo(0, 99999)); await wait(500); const dash = await used();
  const mods = await page.evaluate(() => [...new Set(MODULE_ACCESS_LIST.map(m => m.id).concat([...document.querySelectorAll('[data-tab]')].map(e => e.dataset.tab)))]), sel = '#app [role=tab],#app .subtab,#app .tabs button,#app .filter-chip,#app [data-uae-tab],#app [data-sub],#app [data-report],#app details>summary';
  for (const m of mods) { await page.evaluate(m => { modal = null; view = m; render(); }, m).catch(() => {}); await wait(120); const n = await page.evaluate(s => document.querySelectorAll(s).length, sel);
    for (let i = 0; i < Math.min(n, 30); i++) { await page.evaluate(([i, m, s]) => { if (view !== m) { view = m; render(); } modal = null; const e = document.querySelectorAll(s)[i]; if (e) e.click(); }, [i, m, sel]).catch(() => {}); await wait(25); } }
  await wait(500); const later = await used(), own = PARTS_OF[CO[id]]; await browser.close();
  const note = (L, when) => { for (const x of L) { const i = x.indexOf(':'), p = x.slice(0, i), n = x.slice(i + 1); if (p === 'words' || p === 'tahi') continue; if (p === 'rest' || p === 'lists') { if (when < 3) main.add(n); } else if (when === 1) main.add(n); else if (!own.includes(p)) (when === 2 ? main : rest).add(n); } };
  note(first, 1); note(dash, 2); note(later, 3); console.log(`${id}${phone ? ' on a phone' : ''}: ${first.length + dash.length} pieces while opening, ${later.length} later`);
}
// the admin app and the "try the demo" link open on screens of their own
async function door(query) { const { browser, page } = await open(path.join(OUT, 'index.html'), { parts:true, viewport:{ width:390, height:844 }, secure:true, query, waitFor:() => window.__rbUsed && typeof screen === 'string' && screen !== 'loading' }); await page.waitForTimeout(3500); for (const x of await page.evaluate(() => [...__rbUsed])) if (!x.startsWith('words:')) main.add(x.slice(x.indexOf(':') + 1)); await browser.close(); console.log(`${query}: done`); }
(async () => {
  execFileSync('node', [path.join(__dirname, 'build.js'), '--trace', '--out', OUT], { stdio:'inherit' });
  const jobs = Object.keys(CO).map(id => [id, false]).concat([['co_skdemo', true], ['co_kedemo', true], ['co_demo', true]]); await Promise.all([0, 1, 2, 3].map(async () => { while (jobs.length) await look(...jobs.shift()); }));
  await door('?app=admin'); await door('?demo=1');
  const src = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'); let m = null; for (const x of src.matchAll(/<script>([\s\S]*?)<\/script>/g)) if (!m || x[1].length > m[1].length) m = x;
  const { items } = split(require('esbuild').transformSync(m[1], { minifyWhitespace:true, charset:'utf8', target:'es2022', legalComments:'none' }).code, { main:'', rest:'' }, { trace:true });
  for (const it of items) if ((it.part === 'rest' || it.part === 'lists') && !main.has(it.key)) rest.add(it.key); for (const n of main) rest.delete(n);
  fs.writeFileSync(path.join(__dirname, 'parts.json'), JSON.stringify({ main:[...main].sort().join(' '), rest:[...rest].sort().join(' ') }, null, 1) + '\n'); fs.rmSync(TMP, { recursive:true }); console.log(`Needed for opening: ${main.size} names. Not needed: ${rest.size}.`);
})().catch(e => { console.error(e); process.exit(1); });
