// h55 — calm screen: no page jumps, no fade-ins, no colour fades, no blank screen when opening a company.
const { open } = require('./harness');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const F = (process.env.RB_FILE || '/home/claude/rb/index.html');
async function books(o){
  const h = await open(F, { viewport:{ width:1366, height:860 }, ...(o||{}) });
  await h.page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c; delete __fsStore.companies.co_skdemo;
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    await loadFeatureFlags(); await loadCompanies(); screen='gateway'; renderGateway(); });
  await h.page.waitForTimeout(500); return h;
}
const enter = p => p.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1))); tourStep=-1; modal=null; render(); });
(async () => {
  // 1. opening a company: the companies screen stays until the books are ready (no blank / grey screen)
  { const { browser, page } = await books();
    const seen = await page.evaluate(async () => {
      window.__fsLag = 300; const shots = []; let stop = false;
      (function f(){ shots.push({ gw: !!document.querySelector('.company-card'), app: !!document.querySelector('.navtab'), skel: !!document.querySelector('.skel-tab'), bar: document.documentElement.classList.contains('rb-opening') }); if(!stop) requestAnimationFrame(f); })();
      await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1))); await new Promise(r => setTimeout(r, 100)); stop = true; window.__fsLag = 0; return shots; });
    ok(seen.every(s => !s.skel), 'opening a company never shows the grey placeholder screen');
    ok(seen.every(s => s.gw || s.app), 'every frame shows either the companies screen or the books — never a blank page');
    ok(seen.some(s => s.bar) && !seen[seen.length-1].bar, 'a loading bar shows while the books load, and goes away after');
    await browser.close(); }
  const { browser, page, errors } = await books(); await enter(page); await page.waitForTimeout(500);
  // 2. no fade-in when moving between modules
  const anims = await page.evaluate(async () => { const got = []; const h = e => got.push(e.animationName); document.addEventListener('animationstart', h, true);
    for (const t of ['daybook','ledgers','reports','gst','dashboard']) { document.querySelector(`[data-tab="${t}"]`).click(); await new Promise(r => setTimeout(r, 250)); }
    document.removeEventListener('animationstart', h, true); return got; });
  ok(!anims.some(n => /mainFadeIn|cardEnter|navIconPop|isFade|isUp|fxIn/.test(n)), 'moving between modules replays no fade-in / pop: ' + [...new Set(anims)].join(','));
  // 3. dashboard numbers do not count up again on return
  const counts = await page.evaluate(async () => { document.querySelector('[data-tab="daybook"]').click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('[data-tab="dashboard"]').click(); const a = [...document.querySelectorAll('.stat .val, [data-countup]')].map(e => e.textContent); await new Promise(r => setTimeout(r, 900)); const b = [...document.querySelectorAll('.stat .val, [data-countup]')].map(e => e.textContent); return { a, b }; });
  ok(JSON.stringify(counts.a) === JSON.stringify(counts.b), 'returning to the Dashboard shows the numbers straight away (no counting up from zero)');
  // 4. a new module opens at the top
  await page.evaluate(() => { window.scrollTo(0, 900); goToTab('daybook'); });
  ok(await page.evaluate(() => scrollY === 0), 'a module opens at the top of the page');
  // 5. filters don't move the page; jumps are instant
  await page.evaluate(() => { goToTab('inventory'); });
  await page.waitForTimeout(300);
  const inv = await page.evaluate(async () => { const b = document.querySelector('[data-inv-filter]'); if(!b) return null; b.scrollIntoView({ block:'center' }); const y0 = scrollY; const ys = []; let stop = false; (function f(){ ys.push(scrollY); if(!stop) requestAnimationFrame(f); })(); b.click(); await new Promise(r => setTimeout(r, 600)); stop = true; return { y0, ys: [...new Set(ys)] }; });
  ok(!inv || inv.ys.length <= 2, 'an Inventory filter does not slide the page: ' + (inv && inv.ys.slice(0, 6).join(',')));
  const gst = await page.evaluate(async () => { goToTab('gst'); await new Promise(r => setTimeout(r, 300)); const b = [...document.querySelectorAll('button')].find(x => /^Registers$/.test(x.textContent.trim())); if(!b) return null; const ys = []; let stop = false; (function f(){ ys.push(scrollY); if(!stop) requestAnimationFrame(f); })(); b.click(); await new Promise(r => setTimeout(r, 700)); stop = true; return [...new Set(ys)]; });
  ok(!gst || gst.length <= 2, 'GST shortcuts jump to their section at once (no long animated scroll): ' + (gst && gst.length + ' positions'));
  // 6. colours switch at once on a filter chip (h54) — still true for any button state after a click
  ok(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior === 'auto'), 'no smooth page scrolling');
  // 7. windows still open
  await page.evaluate(() => { modal = 'whatsNew'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !!document.querySelector('.modal-overlay, .modal-card, [role="dialog"]')), 'windows still open normally');
  await page.evaluate(() => { modal = null; render(); });
  ok(errors.length === 0, 'no errors ' + errors.join(' | '));
  await browser.close();
  // 8. safety switch
  { const { browser, page } = await books(); await page.evaluate(() => localStorage.setItem('rb_calm_off', '1')); await enter(page); await page.waitForTimeout(600);
    const ss = await page.evaluate(() => { let morphing = false; const mo = new MutationObserver(() => { if(document.getElementById('app').classList.contains('rb-morphing')) morphing = true; }); mo.observe(document.getElementById('app'), { attributes:true }); render(); goToTab('daybook'); mo.disconnect(); return { morphing, cls: document.documentElement.className }; });
    ok(!ss.morphing && !/rb-calm/.test(ss.cls), 'safety switch rb_calm_off=1 brings back the old behaviour ' + JSON.stringify(ss));
    await browser.close(); }
  console.log(`h55 calm: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
