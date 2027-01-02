// h89 — RB Admin app 1.7: logo D (black & gold monogram, emerald corner), new look, Appearance auto / light / dark.
const { open } = require('./harness'); const fs = require('fs');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const src = fs.readFileSync(__dirname + '/verify_h72_admin_app_security.js', 'utf8');
const seed = src.slice(src.indexOf('const seed = () =>') + 'const seed = '.length, src.indexOf('};\n(async') + 1);
const t74 = fs.readFileSync(__dirname + '/verify_h74_rb_admin_16.js', 'utf8');
const mock = ver => t74.slice(t74.indexOf('const nativeMock = ver => `') + 'const nativeMock = ver => `'.length, t74.indexOf('`;\n(async')).replace(/\$\{ver\}/g, ver)
  + `;window.__dark = false; window.RBNative.isDark = () => window.__dark;`;
const boot = async (page) => page.evaluate(async (seed) => { eval('(' + seed + ')')(); currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users); await refreshAuditLog(); screen = 'gateway'; modal = null; rbaFull = false; rbaTab = 'home'; rbaSub = ''; renderGateway(); rbaLockHide(); rbaRepaint(); }, seed);
(async () => {
  // ---- app 1.7, phone in light mode
  let { browser, page, errors } = await open(FILE, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin', secure:true, initScript: mock(process.env.RBA_LATEST || '2.0') });
  await boot(page); await page.waitForTimeout(400);
  const L = await page.evaluate(() => ({ green:/rbaLgGn/.test(RBA_LOGO_SVG) && /#2BC46B/i.test(RBA_LOGO_SVG), gold:/#FFD978/i.test(RBA_LOGO_SVG), oldShield:/M54 21\.5 L72\.5 27\.6/.test(RBA_LOGO_SVG),
    brand:!!document.querySelector('.ra-brand svg.rba-logo'), css: (() => { const a = document.getElementById('rbaStyle'), b = document.getElementById('rbaStyle89'); return !!a && !!b && !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING); })(),
    hero:getComputedStyle(document.querySelector('.ra-hero')).backgroundImage, theme:document.documentElement.getAttribute('data-theme'), latest:RBA_APK_LATEST, build:RB_BUILD,
    pill:getComputedStyle(document.querySelector('.ra-nav .is-on i')).backgroundColor, upd:!!document.querySelector('.ra-update'),
    tab:(() => { const l = [...document.querySelectorAll('link[rel~="icon"]')]; return l.length === 1 && /rbaLgGn/.test(decodeURIComponent(l[0].href)); })() }));
  ok(L.green && L.gold && !L.oldShield, 'logo D: white R + gold B with the green corner; the old shield is gone');
  ok(L.brand && L.tab, 'new logo in the home header and the browser tab');
  ok(L.css, 'the new look loads after the RB Admin style sheet');
  ok(/gradient/.test(L.hero) && /31, 39, 34|18, 23, 20|11, 14, 12/.test(L.hero), 'home hero is black with the emerald glow: ' + L.hero.slice(0, 80));
  ok(/251, 241, 212/.test(L.pill), 'open tab has the gold pill: ' + L.pill);
  ok(/^\d+\.\d+$/.test(L.latest) && L.latest === (process.env.RBA_LATEST || '2.0') && /^h(89|9\d|1\d\d)/.test(L.build) && !L.upd, 'app 1.7 is the latest — no update card');
  ok(L.theme === 'light', 'Auto + phone in light mode → light');
  // phone switches to dark: the app tells the page
  await page.evaluate(() => { window.__dark = true; window.__calls = []; window.rbNativeTheme(true); }); await page.waitForTimeout(250);
  let D = await page.evaluate(() => ({ theme:document.documentElement.getAttribute('data-theme'), bars:window.__calls.filter(c => c[0] === 'setBars').length, live:getComputedStyle(document.querySelector('.ra-live button')).backgroundColor, bg:getComputedStyle(document.querySelector('.rba')).backgroundColor }));
  ok(D.theme === 'dark' && D.bars >= 1, 'Auto: the phone goes dark → RB Admin goes dark and the status bar follows');
  ok(!/255, 255, 255/.test(D.live) && /10, 12, 11/.test(D.bg), 'dark: live strip cards are dark too (were white): ' + D.live);
  await page.screenshot({ path:(process.env.RB_OUT || '/home/claude/rb') + '/out89/t_dark_home.png' });
  // More → Appearance
  await page.evaluate(() => { rbaTab = 'more'; rbaSub = ''; rbaRepaint(); }); await page.waitForTimeout(250);
  const M = await page.evaluate(() => ({ row:!!document.querySelector('.ra-ap-row'), old:!!document.querySelector('[data-rba-theme]'), on:(document.querySelector('[data-rba89-ap].is-on') || {}).textContent, n:document.querySelectorAll('[data-rba89-ap]').length }));
  ok(M.row && !M.old && M.n === 3 && M.on === 'Auto', 'More → Appearance: Auto / Light / Dark (Auto chosen)');
  await page.evaluate(() => { window.__calls = []; }); await page.click('[data-rba89-ap="light"]'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'light' && localStorage.getItem('rb_rbaAppearance') === 'light' && window.__calls.some(c => c[0] === 'haptic')), 'Light: stays light even though the phone is dark (remembered, with a tick)');
  await page.click('[data-rba89-ap="dark"]'); await page.waitForTimeout(250);
  await page.evaluate(() => { window.__dark = false; window.rbNativeTheme(false); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark' && (document.querySelector('[data-rba89-ap].is-on') || {}).textContent === 'Dark'), 'Dark: stays dark when the phone goes light');
  await page.click('[data-rba89-ap="auto"]'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.documentElement.getAttribute('data-theme') === 'light'), 'back to Auto: follows the phone again (light)');
  // tab tick
  await page.evaluate(() => { window.__calls = []; }); await page.click('.ra-nav button:nth-child(4)'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => rbaTab === 'users' && window.__calls.some(c => c[0] === 'haptic' && c[1] === 'tick')), 'switching tabs gives a light tick');
  // lock screen
  await page.evaluate(async () => { await rbaPinSave('ad', '135790'); rbaLockShow('unlock'); }); await page.waitForTimeout(200);
  const K = await page.evaluate(() => ({ logo:!!document.querySelector('#rbaLock .rl-mark-logo svg.rba-logo'), bg:getComputedStyle(document.getElementById('rbaLock')).backgroundImage, blank:[...document.querySelectorAll('#rbaLock .rl-key.is-blank')].every(k => getComputedStyle(k).backgroundColor === 'rgba(0, 0, 0, 0)') }));
  ok(K.logo && /gradient/.test(K.bg) && K.blank, 'lock screen: new logo, black-and-green background, no ghost key');
  await page.screenshot({ path:(process.env.RB_OUT || '/home/claude/rb') + '/out89/t_lock.png' });
  await page.evaluate(async () => { for(const d of '135790') await rbaPinDigit(d); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'fits the phone');
  const e1 = clean(errors); await browser.close();

  // ---- app 1.6: update card + what's new; and someone who had dark mode on keeps it
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin', secure:true, initScript: mock('1.6') + ';try{localStorage.setItem("rb_darkMode","1")}catch(e){}' }));
  await boot(page); await page.waitForTimeout(400);
  const U = await page.evaluate(() => ({ up:(document.querySelector('.ra-update') || {}).textContent || '', theme:document.documentElement.getAttribute('data-theme') }));
  ok(/RB Admin (1\.([7-9]|\d\d)|[2-9]\.\d+) is ready/.test(U.up), 'app 1.6: “RB Admin 1.7 is ready”');
  ok(U.theme === 'dark', 'someone who had switched dark mode on before keeps dark');
  await page.evaluate(() => { rbaTab = 'more'; rbaSub = 'about'; rbaRepaint(); }); await page.waitForTimeout(250);
  const A = await page.evaluate(() => ({ t:document.querySelector('.rba').textContent, n:document.querySelectorAll('.ra-about-new .ra-mrow').length }));
  ok(/What’s new in 2\.0/.test(A.t) && A.n >= 5 && /Update to 2\.0/.test(A.t), 'About: update to 2.0 and 6 things new');
  const e2 = clean(errors); await browser.close();

  // ---- web Admin Panel shows the new logo
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } }));
  await page.evaluate(async (seed) => { eval('(' + seed + ')')(); currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users); await ensureSkDemoCompany(); await loadCompanies(); await loadAdminPanelData(); screen = 'gateway'; adminTab = 'overview'; modal = 'adminPanel'; renderGateway(); }, seed);
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => { const s = document.querySelector('.acs-brand svg.rba-logo'); return !!s && /rbaLgGn/.test(s.outerHTML) && /RB Admin app 2\.0/.test((document.querySelector('.adm-app') || {}).textContent || ''); }), 'Admin Panel: new logo in the side bar, app card says 2.0');
  const e3 = clean(errors); await browser.close();
  ok(!e1.length && !e2.length && !e3.length, 'no errors ' + [...e1, ...e2, ...e3].slice(0, 2).join(' | '));
  console.log(`h89 RB Admin 1.7: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
