// h74 — RB Admin logo + app 1.6 support (phone) and Admin Panel next level (web).
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out74'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const src = fs.readFileSync(__dirname + '/verify_h72_admin_app_security.js', 'utf8');
const seed = src.slice(src.indexOf('const seed = () =>') + 'const seed = '.length, src.indexOf('};\n(async') + 1);
const nativeMock = ver => `(() => { window.__calls = []; const c = (n) => (...a) => { window.__calls.push([n, ...a]); };
  window.RBNative = { available:() => true, version:() => '${ver}', setSecure:c('setSecure'), deviceCheck:() => JSON.stringify({ android:'15', sdk:35, patch:'2026-11-01', model:'Pixel 9', rooted:false, emulator:false, adb:false, devOptions:false, screenLock:true, signed:true, app:'${ver}' }),
    notify(){}, setAuth(){}, clearAuth(){}, markChecked(){}, micStatus:() => 'granted', notifStatus:() => 'granted', bgStatus:() => true,
    haptic:c('haptic'), setBars:c('setBars'), share:c('share'), copySecret:c('copySecret'), appInfo:() => JSON.stringify({ version:'${ver}', code:7, installed:Date.parse('2026-11-20'), updated:Date.parse('2026-12-08'), secure:true, overlaysHidden:true }) }; })()`;
(async () => {
  // ---- 1. Admin Panel (web)
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async (seed) => {
    eval('(' + seed + ')')();
    const iso = d => new Date(Date.now() - d * 86400000).toISOString();
    Object.assign(__fsStore.supportTickets, { p1:{ id:'p1', type:'subscription_payment', status:'closed', userId:'u0', approved:true, amountReceived:499, approvedAt:iso(0), createdAt:iso(0) }, p2:{ id:'p2', type:'subscription_payment', status:'closed', userId:'u3', approved:true, amountReceived:4999, approvedAt:iso(40), createdAt:iso(40) } });
    currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users);
    await ensureSkDemoCompany(); await loadCompanies(); await loadAdminPanelData(); await refreshAuditLog();
    screen = 'gateway'; adminTab = 'overview'; modal = 'adminPanel'; renderGateway();
  }, seed);
  await page.waitForTimeout(500);
  const W = await page.evaluate(() => ({ brand:(document.querySelector('.acs-brand') || {}).textContent || '', logo:!!document.querySelector('.acs-brand svg.rba-logo') && !!document.querySelector('.admin-console-topbar svg.rba-logo'),
    h2:(document.querySelector('.admin-console-topbar h2') || {}).textContent, money:(document.querySelector('.adm-money') || {}).textContent || '', bars:document.querySelectorAll('.adm-money-bars .adm-mb').length,
    app:(document.querySelector('.adm-app') || {}).textContent || '', body:document.querySelector('.admin-console-body').textContent, feed:[...document.querySelectorAll('.adm-feed b')].map(b => b.textContent) }));
  ok(/RB Admin/.test(W.brand) && W.logo && W.h2 === 'RB Admin', 'Admin Panel shows the RB Admin logo and name (side bar and top bar)');
  ok(/₹499/.test(W.money) && /₹5,498/.test(W.money) && W.bars === 6, 'Revenue card: this month ₹499, FY total, 6 months of bars');
  ok(/RB Admin app 2\.0/.test(W.app), 'RB Admin app card on the Overview');
  ok(!/New This Week/.test(W.body), 'the old four number boxes (repeats of the pulse) are gone');
  ok(W.feed.includes('Failed sign-in') && !W.feed.some(x => /_/.test(x)), 'Recent activity reads in plain words: ' + W.feed.slice(0, 3).join(', '));
  await page.screenshot({ path: OUT + '/t_web_overview.png' });
  await page.keyboard.press('?'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => !!document.getElementById('admKeys') && document.querySelectorAll('#admKeys kbd').length > 12), '“?” shows the keyboard shortcuts');
  await page.screenshot({ path: OUT + '/t_web_keys.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  ok(await page.evaluate(() => !document.getElementById('admKeys')), 'Esc closes them');
  await page.keyboard.press('g'); await page.keyboard.press('s'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => adminTab === 'security'), 'G then S opens Security');
  await page.keyboard.press('g'); await page.keyboard.press('u'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => adminTab === 'users'), 'G then U opens Users');
  await page.keyboard.press('/'); await page.waitForTimeout(100);
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'admSearch'), '“/” jumps to search');
  await page.keyboard.type('?'); await page.waitForTimeout(100);
  ok(await page.evaluate(() => !document.getElementById('admKeys')), 'typing “?” in the search box does not open the shortcuts');
  const errs1 = clean(errors); await browser.close();

  // ---- 2. RB Admin phone, app 1.5 installed (update reminder)
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin', secure:true, initScript: nativeMock('1.5') }));
  await page.evaluate(async (seed) => { eval('(' + seed + ')')(); currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users); await refreshAuditLog(); await rbaPinSave('ad', '135790'); screen = 'gateway'; modal = null; rbaFull = false; rbaTab = 'home'; rbaSub = ''; renderGateway(); }, seed);
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => { const l = [...document.querySelectorAll('link[rel~="icon"]')]; return l.length === 1 && /^data:image\/svg\+xml/.test(l[0].href); }), 'browser tab icon is the RB Admin logo');
  await page.evaluate(() => rbaLockShow('unlock')); await page.waitForTimeout(150);
  ok(await page.evaluate(() => !!document.querySelector('#rbaLock .rl-mark-logo svg.rba-logo')), 'lock screen shows the RB Admin logo');
  await page.screenshot({ path: OUT + '/t_app_lock.png' });
  await page.evaluate(async () => { window.__calls = []; for(const d of '111111') await rbaPinDigit(d); }); await page.waitForTimeout(300);
  let calls = await page.evaluate(() => window.__calls.filter(c => c[0] === 'haptic').map(c => c[1]));
  ok(calls.filter(k => k === 'tick').length === 6 && calls.includes('error'), 'MPIN pad: a tick per digit, an error buzz on a wrong MPIN');
  await page.evaluate(async () => { window.__calls = []; try{ localStorage.removeItem(RBA_PIN_FAIL); }catch(e){} for(const d of '135790') await rbaPinDigit(d); }); await page.waitForTimeout(400);
  ok(await page.evaluate(() => window.__calls.some(c => c[0] === 'haptic' && c[1] === 'success') && !document.getElementById('rbaLock')), 'right MPIN: success buzz and unlocked');
  await page.evaluate(() => { rbaTab = 'home'; rbaSub = ''; rbaRepaint(); }); await page.waitForTimeout(250);
  const H = await page.evaluate(() => ({ brand:(document.querySelector('.ra-brand') || {}).textContent || '', up:(document.querySelector('.ra-update') || {}).textContent || '', bars:window.__calls.filter(c => c[0] === 'setBars').map(c => c[1]) }));
  ok(/RB Admin/.test(H.brand) && /App 1\.5/.test(H.brand), 'home header: RB Admin logo, name and versions');
  ok(new RegExp('RB Admin ' + (await page.evaluate(() => RBA_APK_LATEST)).replace('.', '\\.') + ' is ready').test(H.up), 'app 1.5 installed: home shows “RB Admin <latest> is ready”');
  ok(H.bars.length >= 1 && /^#[0-9A-F]{6}$/i.test(H.bars[H.bars.length - 1]), 'status bar colour sent to the app: ' + H.bars.slice(-1));
  await page.screenshot({ path: OUT + '/t_app_home.png' });
  await page.evaluate(() => document.querySelector('.ra-update').click()); await page.waitForTimeout(300);
  const A = await page.evaluate(() => ({ sub:rbaSub, t:document.querySelector('.rba').textContent, n:document.querySelectorAll('.ra-about-new .ra-mrow').length }));
  ok(A.sub === 'about' && /Update to 2\.0/.test(A.t) && /How to update/.test(A.t) && A.n === (await page.evaluate(() => RBA_APK_NEW.length)) && A.n >= 5, 'the reminder opens About RB Admin: update steps and every new thing of 2.0');
  ok(/Installed/.test(A.t) && /Hidden/.test(A.t), 'About shows this phone’s install date and overlay protection');
  await page.screenshot({ path: OUT + '/t_app_about.png', fullPage:true });
  await page.evaluate(() => { rbaSub = ''; rbaTab = 'more'; rbaRepaint(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => [...document.querySelectorAll('.ra-mrow')].some(r => /About RB Admin/.test(r.textContent))), 'More → About RB Admin');
  // shortcuts
  await page.evaluate(() => window.rbNativeGo('finduser')); await page.waitForTimeout(400);
  ok(await page.evaluate(() => rbaTab === 'users'), 'home-screen shortcut “Users” opens Users');
  await page.evaluate(() => window.rbNativeGo('lock')); await page.waitForTimeout(250);
  ok(await page.evaluate(() => !!document.getElementById('rbaLock')), 'home-screen shortcut “Lock” locks RB Admin straight away');
  await page.evaluate(async () => { for(const d of '135790') await rbaPinDigit(d); }); await page.waitForTimeout(300);
  // offline / online
  await page.evaluate(() => { window.__ref = 0; const o = RBA_ACT.refresh; RBA_ACT.refresh = function(){ window.__ref++; return o.apply(this, arguments); }; window.rbNativeNet(false); }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => !!document.getElementById('rbaNetBar') && document.body.classList.contains('rba-offline')), 'offline: a banner says it is showing the last data');
  await page.evaluate(() => window.rbNativeNet(true)); await page.waitForTimeout(150);
  ok(await page.evaluate(() => !document.getElementById('rbaNetBar') && window.__ref >= 1), 'back online: banner goes and the data refreshes');
  // sensitive copy
  await page.evaluate(() => { window.__calls = []; return navigator.clipboard.writeText('priya@acme.in'); });
  ok(await page.evaluate(() => window.__calls.some(c => c[0] === 'copySecret' && c[2] === 'priya@acme.in')), 'copying inside RB Admin goes through the app’s sensitive clipboard (clears in 60 s)');
  // pull to refresh
  await page.evaluate(() => { rbaTab = 'home'; rbaSub = ''; rbaRepaint(); window.scrollTo(0, 0); window.__ref = 0; }); await page.waitForTimeout(200);
  await page.evaluate(() => {
    const el = document.querySelector('.ra-main'); const t = y => new Touch({ identifier:1, target:el, clientX:200, clientY:y });
    el.dispatchEvent(new TouchEvent('touchstart', { touches:[t(150)], bubbles:true }));
    for(const y of [180, 220, 260, 280]) el.dispatchEvent(new TouchEvent('touchmove', { touches:[t(y)], bubbles:true }));
    el.dispatchEvent(new TouchEvent('touchend', { touches:[], bubbles:true }));
  }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.__ref === 1), 'pull down on the home screen refreshes');
  ok(await page.evaluate(() => (/^h(7[4-9]|[89]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h74 or later');
  const errs2 = clean(errors); await browser.close();

  // ---- 3. app 1.6 installed: no reminder
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin', secure:true, initScript: nativeMock(process.env.RBA_LATEST || '2.0') }));
  await page.evaluate(async (seed) => { eval('(' + seed + ')')(); currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users); screen = 'gateway'; modal = null; rbaFull = false; rbaTab = 'home'; rbaSub = ''; renderGateway(); rbaLockHide(); rbaRepaint(); }, seed);
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => !document.querySelector('.ra-update')), 'app 1.6: no update reminder');
  await page.evaluate(() => { rbaTab = 'more'; rbaSub = 'about'; rbaRepaint(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /Up to date/.test(document.querySelector('.rba').textContent)), 'About: “Up to date”');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'fits the phone');
  const errs3 = clean(errors); await browser.close();
  ok(!errs1.length && !errs2.length && !errs3.length, 'no errors ' + [...errs1, ...errs2, ...errs3].slice(0, 2).join(' | '));
  console.log(`h74 RB Admin 1.6 + Admin Panel: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
