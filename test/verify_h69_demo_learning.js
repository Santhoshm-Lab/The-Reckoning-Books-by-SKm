// h69 — all five demo companies for demo visitors, "Demo for Learning" folder, India = "(Indian Model)", nothing Pro-locked inside demos (view-only).
const { open } = require('./harness'); const fs = require('fs');
const OUT = '/home/claude/rb/out69'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const DEMOS = ['co_skdemo','co_demo','co_kedemo','co_bwdemo','co_ghdemo','co_usdemo','co_ukdemo','co_iedemo','co_ukstdemo','co_iestdemo','co_rudemo','co_sademo','co_ngdemo'];
const ALL_PAID = () => { const f = {}; Object.keys(DEFAULT_FEATURE_FLAGS).forEach(k => { if(/RequiresPaid$/.test(k)) f[k] = true; }); featureFlags = { ...featureFlags, ...f }; };
(async () => {
  // ---- 1. a demo visitor
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } });
  await page.evaluate(() => { fbAuth.signInAnonymously = async () => ({ user:{ uid:'anon_g' } }); try{ localStorage.clear(); localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){} screen='landing'; renderLanding(); rbDemoAsk(); });
  await page.waitForTimeout(300);
  const w = await page.evaluate(() => ({ opts:[...document.querySelectorAll('input[name="rbdCo"]')].map(i => i.value), labels:[...document.querySelectorAll('.rbd-opt b')].map(b => b.textContent), note:(document.querySelector('.rbd-co-note')||{}).textContent||'', checked:(document.querySelector('input[name="rbdCo"]:checked')||{}).value }));
  ok(w.opts.join()==='india,uae,ke,bw,gh,us,uk,ie,ukst,iest,ru,sa,ng' && w.checked==='india', 'Try Demo offers all five sample companies: ' + w.labels.join(', '));
  ok(/Demo for Learning/.test(w.note), 'the window says the others are in the “Demo for Learning” folder');
  await page.screenshot({ path: OUT + '/t_window.png' });
  await page.evaluate(() => { document.getElementById('rbdName').value = 'Kwame Mensah'; document.getElementById('rbdEmail').value = 'kwame@acme.com.gh'; document.querySelector('input[name="rbdCo"][value="gh"]').checked = true; document.getElementById('rbdGo').click(); });
  await page.waitForFunction(() => !document.getElementById('rbDemoAsk'), null, { timeout:30000 }).catch(() => {}); await page.waitForTimeout(600);
  const g = await page.evaluate(() => ({ demo:isDemoUser, co:currentCompany && currentCompany.id, ro:isReadOnlyMode(), vis:visibleCompanies().map(c => c.id).sort(), detail:(Object.values(__fsStore.auditLog||{}).find(a => a.action==='demo_login')||{}).detail }));
  ok(g.demo && g.co==='co_ghdemo' && g.ro, 'choosing Ghana opens the Ghana Model, view-only');
  ok(/opened SKm Group of Companies \(Ghana Model\)$/.test(g.detail || ''), 'the visit records which demo was opened: ' + g.detail);
  ok(JSON.stringify(g.vis)===JSON.stringify([...DEMOS].sort()), 'the demo visitor can see all five demo companies: ' + g.vis.join(','));
  // company list
  await page.evaluate(() => { currentCompany = null; screen='gateway'; modal=null; gatewayActiveFolder=null; renderGateway(); });
  await page.waitForTimeout(400);
  const gw = await page.evaluate(() => ({ cards:document.querySelectorAll('[data-pin-co]').length, chips:[...document.querySelectorAll('.gw-folder-chip')].map(c => c.textContent.replace(/\s+/g, ' ').trim()), names:companies.filter(c => isSharedDemoId(c.id)).map(c => c.name) }));
  ok(gw.cards===13, 'the company list shows the five demo companies: ' + gw.cards);
  ok(gw.chips.some(c => /🎓 Demo for Learning 13/.test(c)), 'a “🎓 Demo for Learning” folder holds all five: ' + gw.chips.join(' | '));
  ok(gw.names.includes('SKm Group of Companies (Indian Model)') && !gw.names.includes('SKm Group of Companies'), 'the India sample is now “SKm Group of Companies (Indian Model)”');
  await page.screenshot({ path: OUT + '/t_demo_gateway.png' });
  await page.evaluate(() => document.querySelector('[data-folder-chip="__demo"]').click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => gatewayActiveFolder==='__demo' && document.querySelectorAll('[data-pin-co]').length===13), 'opening the folder lists the five demo companies');
  // every demo: open, view-only, nothing behind Pro even when the Administrator has switched every Pro lock on
  const each = await page.evaluate(async (DEMOS) => {
    const ALL = {}; Object.keys(DEFAULT_FEATURE_FLAGS).forEach(k => { if(/RequiresPaid$/.test(k)) ALL[k] = true; }); featureFlags = { ...featureFlags, ...ALL };
    const out = [];
    for(const id of DEMOS){
      await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id===id)))); tourStep=-1; modal=null;
      const gated = PRO_FLAGS.filter(f => isFeatureGated(f.key)).map(f => f.key).concat(Object.keys(GATED_TABS).filter(t => isTabGated(t)));
      view='inventory'; render(); await new Promise(r => setTimeout(r, 80));
      const locked = /Paid-plan feature|★ Pro/.test(document.getElementById('app').textContent);
      out.push({ id, name:currentCompany.name, ro:isReadOnlyMode(), gated, locked });
    }
    return out;
  }, DEMOS);
  ok(each.every(x => x.ro), 'every demo company is view-only for the visitor');
  ok(each.every(x => !x.gated.length && !x.locked), 'inside every demo company no module or feature is locked behind Pro: ' + JSON.stringify(each.filter(x => x.gated.length || x.locked).map(x => x.id + ':' + x.gated.slice(0,3))));
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_skdemo')))); tourStep=-1; modal=null; view='reports'; render(); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => currentCompany.name==='SKm Group of Companies (Indian Model)' && /Indian Model/.test(document.getElementById('app').textContent)), 'the Indian Model opens under its new name');
  await page.screenshot({ path: OUT + '/t_demo_reports.png' });
  await page.setViewportSize({ width:390, height:844 });
  await page.evaluate(() => { isDemoUser=false; currentUser=null; currentCompany=null; screen='landing'; renderLanding(); rbDemoAsk(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => { const r = document.querySelector('.rbd-card').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }), 'the five-company window fits a phone');
  await page.screenshot({ path: OUT + '/t_window_phone.png' });
  const errs1 = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  await browser.close();

  // ---- 2. a regular free user: demo companies in the folder, still view-only, unlocked only inside the demo
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } }));
  const u = await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Asha Free', username:'asha', role:'user', plan:'free' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany();
    __fsStore.companies.co_mine = { id:'co_mine', name:'Asha Traders', ownerId:'u1', groupId:null, fyStart:'2026-04-01', vouchers:[], ledgers:[] };
    await loadFeatureFlags(); await loadCompanies();
    const ALL = {}; Object.keys(DEFAULT_FEATURE_FLAGS).forEach(k => { if(/RequiresPaid$/.test(k)) ALL[k] = true; }); featureFlags = { ...featureFlags, ...ALL };
    const lockedAtGateway = isFeatureGated('roc');
    setCompanyFolder('co_mine', '__demo'); setCompanyFolder('co_skdemo', ''); setCompanyFolder('co_ghdemo', '__archived');
    const map = getCompanyFolderMap(), raw = JSON.parse(localStorage.getItem(companyFolderMapKey()) || '{}');
    screen='gateway'; modal=null; gatewayActiveFolder=null; gatewayCardMenuOpenId='co_mine'; renderGateway(); await new Promise(r => setTimeout(r, 200));
    const menu = [...document.querySelectorAll('[data-set-folder-co="co_mine"]')].map(b => b.textContent);
    const chips = [...document.querySelectorAll('.gw-folder-chip')].map(c => c.textContent.replace(/\s+/g, ' ').trim());
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_kedemo')))); tourStep=-1; modal=null;
    const inDemo = { ro:isReadOnlyMode(), gated:isFeatureGated('roc') || isTabGated('inventory') };
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_mine')))); tourStep=-1; modal=null;
    const inOwn = { ro:isReadOnlyMode(), gated:isFeatureGated('roc') && isTabGated('inventory') };
    gatewayCardMenuOpenId = null;
    return { lockedAtGateway, mineFolder:map.co_mine || null, demoFolders:['co_skdemo','co_ghdemo','co_demo','co_kedemo','co_bwdemo'].map(id => map[id]), raw, menu, chips, inDemo, inOwn };
  });
  ok(u.demoFolders.every(f => f==='__demo') && !u.mineFolder, 'demo companies always stay in the folder; a user’s own company can’t be moved into it');
  ok(!Object.keys(u.raw).some(k => /demo/.test(k)) && !Object.values(u.raw).includes('__demo'), 'nothing about the built-in folder is written to the user’s saved folders');
  ok(!u.menu.some(t => /Demo for Learning/.test(t)), 'the “Move to” menu of an own company doesn’t offer “Demo for Learning”');
  ok(u.chips.some(c => /Demo for Learning 13/.test(c)) && u.chips.some(c => /^All 14/.test(c)), 'a regular user also sees the “Demo for Learning” folder: ' + u.chips.join(' | '));
  ok(u.inDemo.ro && !u.inDemo.gated, 'a free user inside a demo company: everything open, view-only');
  ok(!u.inOwn.ro && u.inOwn.gated && u.lockedAtGateway, 'in the user’s own company the Pro locks still apply as before');
  await page.evaluate(() => { currentCompany=null; screen='gateway'; modal=null; gatewayActiveFolder=null; renderGateway(); }); await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/t_user_gateway.png' });
  // ---- 3. the Administrator: can edit demos; the new India name is saved
  const a = await page.evaluate(async () => {
    __fsStore.users.adm = { id:'adm', name:'Administrator', username:'admin', role:'admin' }; currentUser = { ...__fsStore.users.adm, isAdmin:true };
    __fsStore.companies.co_skdemo.name = 'SKm Group of Companies'; rbSkNameSaved = false;
    await loadCompanies(); await new Promise(r => setTimeout(r, 200));
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_bwdemo')))); tourStep=-1; modal=null;
    return { ro:isReadOnlyMode(), saved:__fsStore.companies.co_skdemo.name };
  });
  ok(!a.ro, 'the Administrator can still edit the demo companies');
  ok(a.saved==='SKm Group of Companies (Indian Model)', 'the Administrator’s login saves the new India name: ' + a.saved);
  ok(await page.evaluate(() => (/^h69/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD)) || /^h[7-9]/.test(RB_BUILD)), 'build label h69 or later');
  const errs = [...errs1, ...errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e))];
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h69 demo for learning: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
