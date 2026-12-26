// h54 — chips and tabs: the label never fades when you click; the version shows so you can tell which copy is live.
const { open } = require('./harness'); const fs = require('fs');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  const { browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1280, height:800 } });
  await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c; delete __fsStore.companies.co_skdemo;
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    await loadFeatureFlags(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1)));
    const b=[...document.querySelectorAll('button')].find(x=>/FY 2026-27/.test(x.textContent)); if(b) b.click(); tourStep=-1; modal=null; render();
    document.querySelector('[data-tab="daybook"]').click(); });
  await page.waitForTimeout(1500);
  const cols = await page.evaluate(() => new Promise(done => {
    const find = () => [...document.querySelectorAll('button')].find(x => /^Journal$/.test(x.textContent.trim()));
    const out = []; const t0 = performance.now(); find().click();
    (function tick(){ out.push(getComputedStyle(find()).color); if (performance.now() - t0 < 300) requestAnimationFrame(tick); else done(out); })();
  }));
  ok(cols.every(c => c === cols[cols.length - 1]), 'a clicked filter chip shows its final colour from the first frame (no fade) ' + [...new Set(cols)].join(','));
  const tp = await page.evaluate(() => getComputedStyle(document.querySelector('.navtab')).transitionProperty);
  ok(!/color|background|all/.test(tp.replace(/border-color/g,'')), 'menu tabs do not fade their colours: ' + tp);
  ok(await page.evaluate(() => typeof RB_BUILD === 'string' && /h5[4-9]|h[6-9]\d|h1\d\d/.test(RB_BUILD)), 'the build version is set');
  await page.evaluate(() => document.getElementById('sidebarUserCardBtn').click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => [...document.querySelectorAll('.rb-ver')].some(e => /Version h(5[4-9]|[6-9]\d|1\d\d)/.test(e.textContent))), 'the version shows in the side panel');
  ok(errors.length === 0, 'no errors ' + errors.join(' | '));
  await browser.close();
  const fb = fs.existsSync('/home/claude/rb/deliver54/firebase.json') && JSON.parse(fs.readFileSync('/home/claude/rb/deliver54/firebase.json', 'utf8'));
  if (fb) { const h = fb.hosting.headers; ok(['/', '**/*.html', '/service-worker.js'].every(s => h.some(x => x.source === s && x.headers.some(k => k.key === 'Cache-Control' && k.value === 'no-cache'))), 'hosting: the page and service worker are always checked for a newer copy');
    ok(/cache:\s*'no-cache'/.test(fs.readFileSync('/home/claude/rb/deliver54/service-worker.js', 'utf8')), 'service worker asks the server for the newest page'); }
  console.log(`h54 no blink: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
