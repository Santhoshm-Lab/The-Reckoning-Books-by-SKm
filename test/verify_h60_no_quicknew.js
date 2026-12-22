// h60 — the sidebar "+ New" button is gone; vouchers still open from the Voucher module.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out60'; fs.mkdirSync(OUT, { recursive:true });
const HAS_OLD = require('./harness').hasBefore('/home/claude/rb/index.h59.html', (process.env.RB_FILE || '/home/claude/rb/index.html'));
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
(async () => {
  for(const [file, tag] of [['/home/claude/rb/index.h59.html','before'], [(process.env.RB_FILE || '/home/claude/rb/index.html'),'after']]){
    const { browser, page, errors } = await open(file, { viewport:{ width:1366, height:900 } });
    await page.evaluate(async () => {
      __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
      await ensureSkDemoCompany(); const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c; delete __fsStore.companies.co_skdemo;
      try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
      await loadFeatureFlags(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1))); tourStep=-1; modal=null; view='dashboard'; render(); });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${tag}_sidebar.png`, clip:{ x:0, y:90, width:250, height:300 } });
    if(tag==='after'){
      ok(await page.evaluate(() => !document.getElementById('sidebarQuickNewBtn') && !document.querySelector('.sidebar-quicknew-wrap')), 'sidebar has no “+ New” button');
      ok(await page.evaluate(() => /h[6-9]\d|h1\d\d/.test(RB_BUILD)), 'version h60');
      await page.evaluate(() => document.querySelector('#appSidebar .navtab[data-tab="voucher"]')?.click() || (view='voucher', render())); await page.waitForTimeout(300);
      ok(await page.evaluate(() => view==='voucher' && !!document.getElementById('saveVoucher')), 'Voucher module still opens for new entries');
      await page.setViewportSize({ width:390, height:844 }); await page.evaluate(() => { view='dashboard'; render(); }); await page.waitForTimeout(300);
      ok(await page.evaluate(() => !document.getElementById('sidebarQuickNewBtn')), 'not on phone either');
      ok(!errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e)).length, 'no page errors: ' + errors.slice(0,2).join(' | '));
    } else ok(await page.evaluate(() => !!document.getElementById('sidebarQuickNewBtn')), 'before: the button was there');
    await browser.close();
  }
  console.log(`h60 no quick new: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
