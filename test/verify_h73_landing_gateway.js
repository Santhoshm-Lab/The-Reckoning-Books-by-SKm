// h73 — landing page for five countries + what's new; company gateway country chips, filter and Demo for Learning shelf.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out73'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  // ---- 1. landing, desktop
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(() => { try{ localStorage.removeItem('rb_landing_country'); }catch(e){} landingCountry = null; currentUser = null; screen = 'landing'; renderLanding(); });
  await page.waitForTimeout(500);
  const L = await page.evaluate(() => ({
    ann:document.querySelector('.fx-announce').textContent, trust:document.getElementById('lxTrust').textContent,
    sw:document.querySelectorAll('#lxSwitchHero .lx-sw').length, on:(document.querySelector('#lxSwitchHero .lx-sw.is-on')||{}).textContent,
    sect:!!document.getElementById('countries'), tabs:document.querySelectorAll('#lxSwitchSection .lx-sw').length,
    names:[...document.querySelectorAll('#lxSwitchHero .lx-sw')].map(b => b.textContent).join(' '), nav:!!document.querySelector('.landing-nav-links a[href="#countries"]'),
    stat:[...document.querySelectorAll('.landing-stat .l')].map(x => x.textContent).join('|'), sub:document.querySelector('.landing-hero-sub').textContent,
    page:document.querySelector('.landing-page').textContent }));
  ok(/Now in 11 countries/.test(L.ann), 'hero announcement: now in 5 countries');
  ok(L.sw === 11 && /India/.test(L.on) && /GSTR-3B/.test(L.trust) && /ROC filings/.test(L.trust), 'hero “Books for” switch with 5 countries; India ticks by default: ' + L.trust.slice(0, 60));
  ok(/businesses in 11 countries/.test(L.sub) && ['India','USA','UK','Ireland','UAE','Saudi Arabia','Nigeria','Kenya','Ghana','Botswana','Russia'].every(c => L.names.includes(c)), 'the hero says 11 countries and names every one of them: ' + L.names);
  ok(L.sect && L.tabs === 11, 'new “Your country’s rules, built in” section with 5 country tabs');
  ok(L.nav && /Countries’ Tax Rules/.test(L.stat), 'nav links to Countries; stats show 5 countries’ tax rules');
  ok(!/Built for Indian compliance|Does it handle GST\?/.test(await page.content()) && /Which countries and taxes does it handle\?/.test(L.page) && /Can I look around before signing up\?/.test(L.page) && /GST, VAT or sales tax worked out on every voucher/.test(L.page), 'FAQ and comparison no longer India-only');
  ok(/₹1,18,000/.test(L.page) && /IRN e-invoice ready/.test(L.page), 'India sample invoice: ₹1,00,000 + CGST 9% + SGST 9% = ₹1,18,000');
  await page.screenshot({ path: OUT + '/t_land_hero.png' });
  // switch to UAE from the hero
  await page.evaluate(() => document.querySelector('#lxSwitchHero [data-lx-country="ae"]').click()); await page.waitForTimeout(250);
  const U = await page.evaluate(() => ({ trust:document.getElementById('lxTrust').textContent, panel:document.getElementById('lxPanelWrap').textContent, both:[...document.querySelectorAll('.lx-sw.is-on')].map(b => b.dataset.lxCountry).join(), ctl:document.getElementById('control').textContent, ls:localStorage.getItem('rb_landing_country') }));
  ok(/VAT 5% & VAT 201/.test(U.trust) && /Corporate tax 9%/.test(U.trust), 'UAE picked: ticks switch to VAT 201 and corporate tax');
  ok(/AED 10,500\.00/.test(U.panel) && /PINT AE/.test(U.panel) && /WPS salary file/.test(U.panel), 'UAE panel: AED 10,000 + VAT 5% = AED 10,500.00, PINT AE, WPS');
  ok(U.both === 'ae,ae' && U.ls === 'ae', 'both switches agree and the choice is remembered');
  ok(/AED/.test(U.ctl) && /VAT return/.test(U.ctl) && !/₹|GST/.test(U.ctl), 'Plan & Control samples follow the country: AED and VAT');
  // keyboard: arrow right moves to Kenya
  await page.focus('#lxSwitchSection .lx-sw.is-on'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => landingCountry === 'ke' && /KSh 116,000\.00/.test(document.getElementById('lxPanelWrap').textContent)), 'arrow keys move between countries (Kenya: KSh 116,000.00 with VAT 16%)');
  await page.evaluate(() => document.querySelector('#lxSwitchSection [data-lx-country="gh"]').click()); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /GH₵ 12,000\.00/.test(document.getElementById('lxPanelWrap').textContent) && /NHIL 2\.5%/.test(document.getElementById('lxPanelWrap').textContent)), 'Ghana: VAT 15% + NHIL 2.5% + GETFund 2.5% = GH₵ 12,000.00');
  await page.evaluate(() => document.querySelector('#lxSwitchSection [data-lx-country="bw"]').click()); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /P 11,400\.00/.test(document.getElementById('lxPanelWrap').textContent)), 'Botswana: VAT 14% = P 11,400.00');
  await page.evaluate(() => document.getElementById('countries').scrollIntoView()); await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/t_land_countries.png' });
  await page.evaluate(() => document.querySelector('[data-lx-demo]').click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !!document.getElementById('rbDemoAsk') && (document.querySelector('input[name="rbdCo"]:checked')||{}).value === 'bw'), 'the country’s demo button opens Try Demo with that country picked');
  await page.evaluate(() => rbDemoClose());
  // reload keeps Botswana
  await page.evaluate(() => { landingCountry = null; renderLanding(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /BURS e-billing/.test(document.getElementById('lxTrust').textContent)), 'next visit opens on the remembered country');
  ok(clean(errors).length === 0, 'landing: no errors ' + clean(errors).slice(0, 2).join(' | '));
  await browser.close();

  // ---- 2. landing, phone
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:390, height:844 }, ctx:{ isMobile:true, hasTouch:true } }));
  await page.evaluate(() => { currentUser = null; screen = 'landing'; renderLanding(); document.querySelectorAll('.reveal,.reveal-stagger').forEach(e => e.classList.add('in-view')); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'landing fits a phone (no sideways scroll)');
  ok(await page.evaluate(() => !!document.querySelector('.landing-mobile-menu a[href="#countries"]')), 'phone menu links to Countries');
  await browser.close();

  // ---- 3. gateway, a regular user with companies in three countries
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } }));
  await page.evaluate(async () => {
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.removeItem('rb_gw_demo_shelf'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Asha Raman', username:'asha', email:'asha@acme.in', role:'user', plan:'free' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany();
    const mk = (id, name, country) => ({ id, name, ownerId:'u1', groupId:null, country, fyStart:'2026-04-01', vouchers:[], ledgers:[] });
    Object.assign(__fsStore.companies, { co_a:mk('co_a','Asha Textiles Pvt Ltd','India'), co_b:mk('co_b','Raman Exports LLP',undefined), co_c:mk('co_c','Gulf Spice Trading LLC','United Arab Emirates'), co_d:mk('co_d','Nairobi Fresh Foods Ltd','Kenya') });
    await loadFeatureFlags(); await loadCompanies();
    currentCompany = null; screen = 'gateway'; modal = null; gatewayActiveFolder = null; gwCountryFilter = ''; gwDemoShelfOpen = true; renderGateway();
  });
  await page.waitForTimeout(500);
  const G = await page.evaluate(() => {
    const cc = id => (document.querySelector(`[data-select-co="${id}"] .gw-cc`)||{}).textContent || '';
    const order = el => +getComputedStyle(el).order;
    const own = document.querySelector('[data-select-co="co_a"]'), demo = document.querySelector('.gw-demo-card'), head = document.getElementById('gwDemoShelf');
    return { a:cc('co_a'), b:cc('co_b'), c:cc('co_c'), d:cc('co_d'), countries:[...document.querySelectorAll('.gw-country-chip')].map(b => b.textContent.replace(/[^A-Za-z0-9 ]/g,'').replace(/\s+/g,' ').trim()),
      head:!!head, demos:document.querySelectorAll('.gw-demo-card').length, order:[order(own), order(document.getElementById('openCreateCoBtn')), head ? order(head) : -1, demo ? order(demo) : -1],
      empty:document.querySelectorAll('.gw-is-empty .gw-empty-note').length, newBtn:!!document.getElementById('gwNewCoBtn') };
  });
  ok(/India\s*INR/.test(G.a) && /India\s*INR/.test(G.b) && /UAE\s*AED/.test(G.c) && /Kenya\s*KES/.test(G.d), 'every company card shows its country and currency (no country set = India)');
  ok(G.countries.join('|') === 'All|India 2|UAE 1|Kenya 1', 'country filter appears for companies in more than one country: ' + G.countries.join(' | '));
  ok(G.head && G.demos === 13 && G.order.join() === '0,1,2,3', 'your companies first, then Create Company, then the Demo for Learning shelf with the 5 sample companies');
  ok(G.empty === 4, 'companies with no entries say “No entries yet” instead of an empty chart');
  ok(G.newBtn, '“+ New company” button in the toolbar');
  await page.screenshot({ path: OUT + '/t_gw.png', fullPage:true });
  // redraw keeps the same card elements (no rebuild / blink)
  const same = await page.evaluate(() => { const a = document.querySelector('[data-select-co="co_ghdemo"]'), b = document.querySelector('[data-select-co="co_c"]'); renderGateway(); renderGateway(); return a === document.querySelector('[data-select-co="co_ghdemo"]') && b === document.querySelector('[data-select-co="co_c"]') && document.querySelectorAll('#gwDemoShelf').length === 1 && document.querySelectorAll('[data-select-co="co_c"] .gw-cc').length === 1 && document.querySelectorAll('#gwCountryRow').length === 1; });
  ok(same, 'a redraw keeps the same cards and adds nothing twice');
  // filter by UAE
  await page.evaluate(() => document.querySelector('.gw-country-chip[data-gw-country="United Arab Emirates"]').click()); await page.waitForTimeout(250);
  ok(await page.evaluate(() => { const vis = id => { const e = document.querySelector(`[data-select-co="${id}"]`); return e && !e.hidden && e.offsetParent !== null; }; return vis('co_c') && !vis('co_a') && !vis('co_d') && document.querySelector('.gw-country-chip.is-on').dataset.gwCountry === 'United Arab Emirates'; }), 'filtering by UAE shows only the UAE company');
  await page.evaluate(() => document.querySelector('.gw-country-chip[data-gw-country=""]').click()); await page.waitForTimeout(200);
  // fold the shelf
  await page.evaluate(() => document.querySelector('[data-gw-demo-tog]').click()); await page.waitForTimeout(250);
  ok(await page.evaluate(() => [...document.querySelectorAll('.gw-demo-card')].every(e => e.offsetParent === null) && /Show all 13/.test(document.querySelector('[data-gw-demo-tog]').textContent) && localStorage.getItem('rb_gw_demo_shelf') === 'closed'), 'the shelf folds away (remembered)');
  await page.evaluate(() => document.querySelector('[data-gw-demo-tog]').click()); await page.waitForTimeout(200);
  // the toolbar button opens Create Company
  await page.evaluate(() => document.getElementById('gwNewCoBtn').click()); await page.waitForTimeout(250);
  ok(await page.evaluate(() => companyCreateModalOpen === true), '“+ New company” opens the Create Company form');
  await page.evaluate(() => { companyCreateModalOpen = false; renderGateway(); });
  // Open folder
  await page.evaluate(() => document.querySelector('[data-gw-demo-folder]').click()); await page.waitForTimeout(250);
  ok(await page.evaluate(() => gatewayActiveFolder === RB_DEMO_FOLDER_ID && !document.getElementById('gwDemoShelf') && document.querySelectorAll('.company-grid [data-select-co]').length === 13), '“Open folder” shows the Demo for Learning folder (no shelf there)');
  await page.evaluate(() => { gatewayActiveFolder = null; renderGateway(); });
  // opening a demo card from the shelf still works
  await page.evaluate(() => document.querySelector('[data-select-co="co_kedemo"]').click()); await page.waitForTimeout(800);
  ok(await page.evaluate(() => screen === 'app' && currentCompany && currentCompany.id === 'co_kedemo'), 'a sample company in the shelf opens as before');
  ok(await page.evaluate(() => (/^h(7[3-9]|[89]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h73 or later');
  ok(clean(errors).length === 0, 'gateway: no errors ' + clean(errors).slice(0, 2).join(' | '));
  // phone
  await page.setViewportSize({ width:390, height:844 });
  await page.evaluate(() => { currentCompany = null; screen = 'gateway'; modal = null; renderGateway(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'gateway fits a phone');
  await page.screenshot({ path: OUT + '/t_gw_phone.png' });
  await browser.close();
  console.log(`h73 landing + gateway: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
