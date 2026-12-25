// h125/h127 — the loading screen (logo above waves), and the same screen while a company opens.
// Run: RB_FILE=/path/index.html node test/verify_h125_loading_screen.js
const { chromium } = require('playwright'); const fs = require('fs');
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html', SHOTS = process.env.SHOTS || '';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
// the page as it looks before the app's code is there
const early = fs.readFileSync(FILE, 'utf8').replace(/<script src="\/app\.[0-9a-f]+\.js"><\/script>\s*<script>[\s\S]*?<\/script>/, '').replace(/<script>[\s\S]*?<\/script>/g, m => m.length > 1e6 ? '' : m);
async function boot(b, { w, h, dark, used, phone, reduce }) {
  const ctx = await b.newContext({ viewport:{ width:w, height:h }, isMobile:!!phone, hasTouch:!!phone, deviceScaleFactor:SHOTS ? 2 : 1, reducedMotion:reduce ? 'reduce' : 'no-preference' }), p = await ctx.newPage(), er = [];
  p.on('pageerror', e => er.push(e.message));
  await p.route('**/*', r => r.request().url().endsWith('/index.html') ? r.fulfill({ contentType:'text/html', body:early }) : r.abort());
  await p.addInitScript(o => { if (o.dark) localStorage.setItem('rb_darkMode', '1'); if (o.used) localStorage.setItem('rb_lastTab_c1', 'daybook'); }, { dark, used });
  await p.goto('http://rb.test/index.html', { waitUntil:'commit' }); await p.waitForSelector('#rbBootMsg'); return { p, er, ctx };
}
const look = p => p.evaluate(() => { const r = q => document.querySelector(q).getBoundingClientRect(), s = r('.rb-splash'), v = [...document.querySelectorAll('.rb-waves svg')], d = document.documentElement; return { x:s.left + s.width / 2, top:s.top, bottom:s.bottom, wavesTop:r('.rb-waves').top, waves:v.length, reach:v.every(e => { const b = e.getBoundingClientRect(); return b.left <= 1 && b.right >= innerWidth - 1 && Math.abs(b.bottom - innerHeight) < 2; }), strip:innerWidth - d.clientWidth, sw:d.scrollWidth, cw:document.getElementById('app').getBoundingClientRect().width, sh:d.scrollHeight, th:d.dataset.theme, bg:getComputedStyle(document.querySelector('.rb-boot')).backgroundColor, ink:getComputedStyle(document.querySelector('.rb-boot-name')).color, name:document.querySelector('.rb-boot-name').textContent, msg:document.getElementById('rbBootMsg').textContent, retry:!document.getElementById('rbBootRetry').hidden }; });
const lum = c => { const v = c.match(/[\d.]+/g).map(Number); return (v[0] + v[1] + v[2]) / 3; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([
    (async () => { const { p, er } = await boot(b, { w:1440, h:800, used:true }); const L = await look(p);
      ok(Math.abs(L.x - L.cw / 2) < 2 && L.top > 60 && L.bottom < L.wavesTop && L.sh <= 801, 'computer: the logo and name are in the middle, above the waves, and nothing scrolls ' + JSON.stringify(L));
      ok(L.name === 'The Reckoning Books' && L.msg === 'Loading…' && !L.retry, 'it says the name and that it is loading');
      ok(L.waves === 3 && L.reach && L.strip === 0 && Math.abs(L.cw - 1440) < 1, 'three waves from edge to edge along the bottom');
      const at = () => p.evaluate(() => [...document.querySelectorAll('.rb-waves svg')].map(e => e.getBoundingClientRect().left)); const a = await at(); await p.waitForTimeout(700); const c = await at(); ok(a.every((v, i) => Math.abs(v - c[i]) > 5), 'the waves move');
      if (SHOTS) await p.screenshot({ path:SHOTS + '/boot_light.png' });
      await p.waitForTimeout(2300); ok(/Loading your accounts/.test((await look(p)).msg), 'the message changes while waiting');
      await p.waitForFunction(() => !document.getElementById('rbBootRetry').hidden, null, { timeout:14000 }); const R = await look(p); ok(/longer than usual/.test(R.msg) && R.bottom < R.wavesTop && R.reach, 'after 12 seconds: Try again is offered, clear of the waves');
      if (SHOTS) await p.screenshot({ path:SHOTS + '/boot_retry.png' });
      ok(!er.length, 'no errors ' + er.slice(0, 2)); })(),
    (async () => { const { p } = await boot(b, { w:1440, h:800, dark:true }); const L = await look(p); ok(L.th === 'dark' && lum(L.bg) < 60 && lum(L.ink) > 180, 'dark mode from the very first moment ' + L.bg + L.ink); if (SHOTS) await p.screenshot({ path:SHOTS + '/boot_dark.png' }); })(),
    ...[[390, 844], [320, 568], [740, 360]].map(async ([w, h]) => { const { p } = await boot(b, { w, h, phone:true }); await p.evaluate(() => { document.getElementById('rbBootMsg').textContent = 'This is taking longer than usual. Please check your internet connection.'; document.getElementById('rbBootRetry').hidden = false; }); const L = await look(p); ok(Math.abs(L.x - w / 2) < 2 && L.sw <= w && L.sh <= h + 1 && L.top >= 0 && L.bottom <= L.wavesTop + 4, `phone ${w}x${h}: fits with Try again, without scrolling ` + JSON.stringify(L)); if (SHOTS) await p.screenshot({ path:SHOTS + `/boot_${w}.png` }); }),
    (async () => { const { p } = await boot(b, { w:1024, h:700, reduce:true }); ok(await p.evaluate(() => [...document.querySelectorAll('.rb-waves svg')].every(i => getComputedStyle(i).animationName === 'none')), 'less motion: the waves stand still'); })(),
  ]);
  await b.close();

  // ---- opening a company
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:800 } });
  ok(await page.evaluate(() => !document.querySelector('.rb-boot')), 'the loading screen is gone once the app is ready');
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Asha', username:'asha', role:'user', plan:'free', email:'a@x.com' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies(); screen = 'gateway'; renderGateway();
    window.__real = readCompanyBooks; window.__slow = ms => { readCompanyBooks = async id => { await new Promise(r => setTimeout(r, ms)); return __real(id); }; }; });
  const go = () => page.evaluate(() => { const c = companies.find(x => x.id === SK_DEMO_COMPANY_ID) || companies[0]; window.__name = c.name; window.__p = enterCompanyApp(c); });
  const card = () => page.evaluate(() => { const e = document.getElementById('rbSplashCo'); return e ? { op:+getComputedStyle(e).opacity, t:e.innerText, name:e.querySelector('.rb-boot-name').textContent === window.__name, full:e.clientWidth === innerWidth && e.clientHeight === innerHeight, waves:e.querySelectorAll('.rb-waves svg').length, bar:document.documentElement.classList.contains('rb-opening'), gw:!!document.querySelector('.company-card') } : null; });
  await page.evaluate(() => __slow(1800)); await go(); await page.waitForTimeout(120); const q = await card(); ok(q && q.op < .05, 'opening quickly shows no card (no flicker)');
  await page.waitForTimeout(1000); const s = await card(); ok(s && s.op === 1 && s.name && s.full && s.waves === 3 && /Opening the books/.test(s.t) && s.bar && s.gw, 'opening slowly: the full screen with the company name and the waves ' + JSON.stringify(s));
  if (SHOTS) { await page.screenshot({ path:SHOTS + '/company_open.png' }); }
  await page.evaluate(() => window.__p); ok(await card() === null && await page.evaluate(() => screen === 'app' && !!document.querySelector('.navtab') && !document.documentElement.classList.contains('rb-splash-full')), 'the card goes when the company is open');
  // switching while a company is open, then a failure
  await page.evaluate(() => { readCompanyBooks = async () => { await new Promise(r => setTimeout(r, 1300)); throw new Error('no connection'); }; }); await go(); await page.waitForTimeout(900); ok((await card() || {}).op === 1, 'the card also shows when switching from one company to another');
  await page.evaluate(() => window.__p); ok(await card() === null && await page.evaluate(() => !!document.getElementById('coOpenFailBg') && !document.documentElement.classList.contains('rb-opening')), 'could not open: the card goes and "Try again" is shown');
  await page.evaluate(() => { document.getElementById('coOpenFailBg').remove(); screen = 'gateway'; renderGateway(); }); await go(); await page.evaluate(() => window.__p);
  ok(await card() === null && await page.evaluate(() => !document.documentElement.classList.contains('rb-opening') && !!document.querySelector('.company-card')), 'could not open from the companies screen: nothing stays in the way');
  ok(await page.evaluate(() => { rbSplashCard({ name:'<img src=x onerror=alert(1)>', country:'<b>x</b>', logo:'javascript:alert(1)' }); const e = document.getElementById('rbSplashCo'), r = !e.querySelector('img,b'); rbSplashDone(); return r; }), 'a company name is shown as text only');
  ok(!clean(errors).length, 'no errors ' + clean(errors).slice(0, 2).join(' | '));
  await browser.close();
  console.log(`h125 loading screen: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
