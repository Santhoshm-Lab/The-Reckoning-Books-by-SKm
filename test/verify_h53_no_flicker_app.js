// h53 — no flicker anywhere: a click updates the screen in place instead of rebuilding it.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h52.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out53';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
async function books(file){
  const h = await open(file, { viewport:{ width:1366, height:860 } });
  await h.page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c; delete __fsStore.companies.co_skdemo;
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    await loadFeatureFlags(); await loadCompanies(); screen='gateway'; renderGateway();
  });
  await h.page.waitForTimeout(600); return h;
}
// how many elements are thrown away by one action, and whether the page frame survives it
async function measure(page, action){
  await page.evaluate(() => {
    window.__removed = 0; window.__marker = document.querySelector('.rb-top') || document.querySelector('.fx-gw-top') || document.querySelector('#app > *');
    window.__mo && window.__mo.disconnect();
    window.__mo = new MutationObserver(l => l.forEach(m => m.removedNodes.forEach(n => { if(n.nodeType===1) window.__removed += 1 + n.querySelectorAll('*').length; })));
    window.__mo.observe(document.getElementById('app'), { childList:true, subtree:true });
  });
  await action(); await page.waitForTimeout(450);
  return page.evaluate(() => ({ removed: window.__removed, kept: document.body.contains(window.__marker), total: document.querySelectorAll('#app *').length }));
}
const ACTIONS = [
  ['Dashboard → Day Book', p => p.evaluate(() => document.querySelector('[data-tab="daybook"]').click())],
  ['Day Book filter chip', p => p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /^Journal$/.test(x.textContent.trim())); b && b.click(); })],
  ['Day Book → Ledgers', p => p.evaluate(() => document.querySelector('[data-tab="ledgers"]').click())],
  ['pick another ledger', p => p.evaluate(() => { const r = document.querySelectorAll('[data-select-ledger]'); r[3] && r[3].click(); })],
  ['Ledgers → Voucher', p => p.evaluate(() => document.querySelector('[data-tab="voucher"]').click())],
  ['voucher type Payment → Receipt', p => p.evaluate(() => { const b = [...document.querySelectorAll('.vtype-tabs button')].find(x => /Receipt/.test(x.textContent)); b && b.click(); })],
];
(async () => {
  const res = {};
  for (const [tag, file] of [['before', BEFORE], ['after', AFTER]]) {
    const { browser, page, errors } = await books(file);
    const g = await measure(page, () => page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1))); const b=[...document.querySelectorAll('button')].find(x=>/FY 2026-27/.test(x.textContent)); if(b) b.click(); tourStep=-1; modal=null; try{ daybookPeriodCo=currentCompany.id; daybookDateFilter=''; }catch(e){} /* the whole list, not one month: rows that leave are not a redraw */ render(); }));
    await page.waitForTimeout(800);
    res[tag] = [];
    for (const [name, act] of ACTIONS) { const r = await measure(page, () => act(page)); res[tag].push([name, r]); }
    if (tag==='after') {
      console.log(res.before.map(([n, r], i) => `   ${n}: before ${r.removed} of ${r.total} elements rebuilt → after ${res.after[i][1].removed}`).join('\n'));
      ok(res.before.every(([n, r]) => !r.kept), 'before (problem reproduced): every click rebuilt the whole screen, frame included');
      ok(res.after.every(([n, r]) => r.kept), 'after: the screen frame (title bar, menus, sidebar) is never rebuilt');
      if (HAS_OLD) ok(res.after.every(([n, r], i) => r.removed < res.before[i][1].removed), 'after: every click rebuilds less — when moving to another module only the module area changes');
      // Dec 2026: a Receipt now shows its own panels (bills it clears, cash notes), so switching Payment → Receipt
      // rightly redraws more of the form than a filter chip or a ledger pick does — it still rebuilds well under half.
      if (HAS_OLD) ok([1,3].every(i => res.after[i][1].removed < res.before[i][1].removed / 3) && res.after[5][1].removed < res.before[5][1].removed / 2, 'after: clicks inside a module rebuild only what changed');
      ok(res.after[1][1].removed < 300 && res.after[3][1].removed < 400 && res.after[5][1].removed < 400, 'after: small actions (filter, pick a ledger, voucher type) touch only a small part');
      // every button still works exactly once, after many redraws
      for (let i = 0; i < 4; i++) await page.evaluate(() => render());
      const before = await page.evaluate(() => sidebarCollapsed);
      await page.evaluate(() => document.getElementById('sidebarCollapseBtn').click()); await page.waitForTimeout(300);
      ok(await page.evaluate((b) => sidebarCollapsed === !b, before), 'a toggle button still toggles exactly once after many redraws (no doubled handlers)');
      await page.evaluate(() => document.getElementById('sidebarCollapseBtn').click()); await page.waitForTimeout(300);
      await page.evaluate(() => document.querySelector('[data-tab="ledgers"]').click()); await page.waitForTimeout(400);
      await page.evaluate(() => document.getElementById('newLedgerFromLedgersTabBtn').click()); await page.waitForTimeout(400);
      ok(await page.evaluate(() => modal === 'alterLedger' || modal === 'quickAddLedger'), '“+ New Ledger” opens its window');
      await page.evaluate(() => { modal = null; render(); });
      // typing survives a background redraw
      await page.evaluate(() => document.querySelector('[data-tab="voucher"]').click()); await page.waitForTimeout(400);
      const nar = await page.$('#vNarration, textarea[id*="arration"], input[id*="arration"]');
      if (nar) {
        await nar.click(); await page.keyboard.type('Paid office rent');
        await page.evaluate(() => render()); await page.waitForTimeout(200);
        ok(await page.evaluate(() => { const a = document.activeElement; return a && /arration/.test(a.id) && /Paid office rent/.test(a.value); }), 'what you are typing (and the cursor) stays put when the screen redraws');
      } else ok(true, 'narration field not present (skipped)');
      // scroll position is kept
      await page.evaluate(() => { document.querySelector('[data-tab="daybook"]').click(); try{ daybookGo(''); }catch(e){} }); await page.waitForTimeout(400);
      await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForTimeout(100);
      const at = await page.evaluate(() => { const y = window.scrollY; render(); return y; }); await page.waitForTimeout(200);
      ok(at > 100 && await page.evaluate(() => window.scrollY) === at, 'the page does not jump to the top when it redraws');
      // a modal opens and closes without rebuilding the page behind it
      const r = await measure(page, () => page.evaluate(() => { modal = 'whatsNew'; render(); }));
      ok(r.kept, 'opening a window does not rebuild the page behind it');
      await page.evaluate(() => { modal = null; render(); });
      // the companies screen
      const r2 = await measure(page, () => page.evaluate(() => { screen = 'gateway'; currentCompany = null; renderGateway(); }));
      await page.waitForTimeout(300);
      const r3 = await measure(page, () => page.evaluate(() => { userProfileMenuOpen = true; renderGateway(); }));
      ok(r3.kept && r3.removed < 100, 'companies screen: opening the account menu does not rebuild the screen');
      await page.screenshot({ path: `${OUT}/after_companies.png` });
      ok(errors.length === 0, 'no errors ' + errors.join(' | '));
    }
    await browser.close();
  }
  // safety switch
  { const { browser, page } = await books(AFTER);
    await page.evaluate(() => localStorage.setItem('rb_morph_off','1'));
    const r = await measure(page, () => page.evaluate(() => { userProfileMenuOpen = true; renderGateway(); }));
    ok(!r.kept, 'safety switch rb_morph_off=1 brings back the old full rebuild');
    await browser.close(); }
  console.log(`h53 no flicker: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
