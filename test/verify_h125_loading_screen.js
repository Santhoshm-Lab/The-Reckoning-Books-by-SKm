// h125 — new loading screen, and the matching card while a company opens.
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
const look = p => p.evaluate(() => { const s = document.querySelector('.rb-splash').getBoundingClientRect(), d = document.documentElement; return { x:s.left + s.width / 2, y:s.top + s.height / 2, w:s.width, sw:d.scrollWidth, cw:document.getElementById('app').getBoundingClientRect().width, sh:d.scrollHeight, th:d.dataset.theme, bg:getComputedStyle(document.querySelector('.rb-splash')).backgroundColor, ink:getComputedStyle(document.querySelector('.rb-boot-name')).color, tip:document.getElementById('rbBootTip').textContent, msg:document.getElementById('rbBootMsg').textContent, retry:!document.getElementById('rbBootRetry').hidden }; });
const lum = c => { const v = c.match(/[\d.]+/g).map(Number); return (v[0] + v[1] + v[2]) / 3; };
(async () => {
  const b = await chromium.launch();
  await Promise.all([
    (async () => { const { p, er } = await boot(b, { w:1440, h:800, used:true }); const L = await look(p);
      ok(Math.abs(L.x - L.cw / 2) < 2 && L.y > 330 && L.y < 440 && L.w === 400 && L.sh <= 801, 'computer: the card is in the middle and nothing scrolls ' + JSON.stringify(L));
      ok(L.msg === 'Opening the books…' && /Ctrl|Inside a company/.test(L.tip) && !L.retry, 'it says what is happening, with a tip for someone who has used the app');
      const at = () => p.evaluate(() => document.getElementById('rbBootBar').getBoundingClientRect().left); const a = await at(); await p.waitForTimeout(1500); const c = await at(); ok(c > a + 30, 'the bar moves on');
      if (SHOTS) await p.screenshot({ path:SHOTS + '/boot_light.png' });
      await p.waitForTimeout(1500); ok(/Loading your accounts/.test((await look(p)).msg), 'the message changes while waiting');
      await p.waitForFunction(() => !document.getElementById('rbBootRetry').hidden, null, { timeout:14000 }); ok(/longer than usual/.test((await look(p)).msg) && await at() < 921, 'after 12 seconds: Try again is offered and the bar has not claimed to be finished');
      if (SHOTS) await p.screenshot({ path:SHOTS + '/boot_retry.png' });
      ok(!er.length, 'no errors ' + er.slice(0, 2)); })(),
    (async () => { const { p } = await boot(b, { w:1440, h:800, dark:true }); const L = await look(p); ok(L.th === 'dark' && lum(L.bg) < 60 && lum(L.ink) > 180, 'dark mode from the very first moment ' + L.bg + L.ink); ok(L.tip === '', 'a first-time visitor sees no shortcut tip'); await p.waitForTimeout(1600); if (SHOTS) await p.screenshot({ path:SHOTS + '/boot_dark.png' }); })(),
    (async () => { const { p } = await boot(b, { w:390, h:844, used:true, phone:true }); const L = await look(p); ok(Math.abs(L.x - 195) < 2 && L.sw <= 390 && L.sh <= 845 && L.w <= 350, 'phone: fits without scrolling'); ok(L.tip === '', 'phone: no keyboard tips'); await p.waitForTimeout(1600); if (SHOTS) await p.screenshot({ path:SHOTS + '/boot_phone.png' }); })(),
    (async () => { const { p } = await boot(b, { w:1024, h:700, reduce:true }); ok(await p.evaluate(() => [...document.querySelectorAll('.rb-splash-book i')].every(i => getComputedStyle(i).animationName === 'none')), 'less motion: the page of the books stands still'); })(),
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
  const card = () => page.evaluate(() => { const e = document.getElementById('rbSplashCo'); return e ? { op:+getComputedStyle(e).opacity, t:e.innerText, name:e.querySelector('.rb-boot-name').textContent === window.__name, bar:document.documentElement.classList.contains('rb-opening'), gw:!!document.querySelector('.company-card') } : null; });
  await page.evaluate(() => __slow(1800)); await go(); await page.waitForTimeout(120); const q = await card(); ok(q && q.op < .05, 'opening quickly shows no card (no flicker)');
  await page.waitForTimeout(1000); const s = await card(); ok(s && s.op === 1 && s.name && /India/.test(s.t) && /Opening the books/.test(s.t) && s.bar && s.gw, 'opening slowly: a card with the company name over the companies screen ' + JSON.stringify(s));
  if (SHOTS) await page.screenshot({ path:SHOTS + '/company_open.png' });
  await page.evaluate(() => window.__p); ok(await card() === null && await page.evaluate(() => screen === 'app' && !!document.querySelector('.navtab')), 'the card goes when the company is open');
  // switching while a company is open, then a failure
  await page.evaluate(() => { readCompanyBooks = async () => { await new Promise(r => setTimeout(r, 700)); throw new Error('no connection'); }; }); await go(); await page.waitForTimeout(600); ok(!!(await card()), 'the card also shows when switching from one company to another');
  await page.evaluate(() => window.__p); ok(await card() === null && await page.evaluate(() => !!document.getElementById('coOpenFailBg') && !document.documentElement.classList.contains('rb-opening')), 'could not open: the card goes and "Try again" is shown');
  await page.evaluate(() => { document.getElementById('coOpenFailBg').remove(); screen = 'gateway'; renderGateway(); }); await go(); await page.evaluate(() => window.__p);
  ok(await card() === null && await page.evaluate(() => !document.documentElement.classList.contains('rb-opening') && !!document.querySelector('.company-card')), 'could not open from the companies screen: nothing stays in the way');
  ok(await page.evaluate(() => { rbSplashCard({ name:'<img src=x onerror=alert(1)>', country:'<b>x</b>', logo:'javascript:alert(1)' }); const e = document.getElementById('rbSplashCo'), r = !e.querySelector('img,b'); rbSplashDone(); return r; }), 'a company name is shown as text only');
  ok(!clean(errors).length, 'no errors ' + clean(errors).slice(0, 2).join(' | '));
  await browser.close();
  console.log(`h125 loading screen: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
