// h180 — the phone app 2.0 is a new app with its own name on the phone: the card, the reminder and the update steps say what fits
// the app that is installed. Up to 1.8: install beside it, sign in, remove the old one. From 2.0: update in place.
const { open } = require('./harness'), fs = require('fs'), os = require('os'), path = require('path');
const FILE = process.argv[2] || path.join(__dirname, '..', 'dist', 'index.html'), OUT = process.env.RB_OUT || os.tmpdir();
let pass = 0, fail = 0; const ok = (c, m, x) => { if (c) pass++; else { fail++; console.log('  FAIL', m, x === undefined ? '' : JSON.stringify(x).slice(0, 300)); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const src = fs.readFileSync(__dirname + '/verify_h72_admin_app_security.js', 'utf8'), seed = src.slice(src.indexOf('const seed = () =>') + 'const seed = '.length, src.indexOf('};\n(async') + 1);
const t74 = fs.readFileSync(__dirname + '/verify_h74_rb_admin_16.js', 'utf8'), M = 'const nativeMock = ver => `';
const mock = (ver, pkg) => t74.slice(t74.indexOf(M) + M.length, t74.indexOf('`;\n(async')).replace(/\$\{ver\}/g, ver) + (pkg ? `;(() => { const o = window.RBNative.appInfo; window.RBNative.appInfo = () => JSON.stringify({ ...JSON.parse(o()), package:'${pkg}' }); window.RBNative.canSave = () => true; })()` : '');
const NEW = 'app.web.reckoning_books.admincentre';
const phone = async (ver, pkg) => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:390, height:844 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin', secure:true, initScript: mock(ver, pkg) });
  await page.evaluate(async (seed) => { eval('(' + seed + ')')(); currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users); await refreshAuditLog(); screen = 'gateway'; modal = null; rbaFull = false; rbaTab = 'home'; rbaSub = ''; renderGateway(); rbaLockHide(); rbaRepaint(); }, seed);
  await page.waitForTimeout(300);
  const r = { card: await page.evaluate(() => (document.querySelector('.ra-update') || {}).textContent || '') };
  await page.evaluate(() => { rbaTab = 'more'; rbaSub = 'about'; rbaRepaint(); }); await page.waitForTimeout(200);
  Object.assign(r, await page.evaluate(() => ({ steps:[...document.querySelectorAll('.ra-about-up li')].map(l => l.textContent), chip:(document.querySelector('.ra-about-chips') || {}).textContent || '', news:document.querySelectorAll('.ra-about-new .ra-mrow').length, wide:document.documentElement.scrollWidth <= innerWidth + 1 })));
  await page.screenshot({ path: `${OUT}/h180_${ver}.png`, fullPage:true }); r.err = clean(errors); await browser.close(); return r;
};
(async () => {
  const [a, b, c, d] = await Promise.all([phone('1.8'), phone('2.0', NEW), phone('1.9', NEW), phone('1.9', 'com.reckoningbooks.admin')]);
  ok(/RB Admin 2\.0 is ready/.test(a.card) && /It is a new app/.test(a.card) && !/over this one/.test(a.card), 'app 1.8: the reminder says that it is a new app', a.card);
  ok(a.steps.length === 4 && /Install/.test(a.steps[1]) && /Sign in to the new app/.test(a.steps[2]) && /remove this old app/.test(a.steps[3]), 'app 1.8: four steps, the old app goes last', a.steps);
  ok(!b.card && !b.steps.length && /Up to date/.test(b.chip) && b.news === 6, 'app 2.0: up to date, six new things', b);
  ok(/over this one/.test(c.card) && c.steps.length === 2 && /tap Update/.test(c.steps[1]), 'an older copy of the new app: update in place', c);
  ok(/It is a new app/.test(d.card) && d.steps.length === 4, 'the old name with version 1.9 is still the old app', d);
  ok([a, b, c, d].every(x => x.wide && !x.err.length), 'fits the phone, no errors', [a, b, c, d].map(x => x.err));
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:800 } });
  await page.evaluate(async (seed) => { eval('(' + seed + ')')(); currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users); screen = 'gateway'; modal = null; await loadAdminPanelData(); adminTab = 'overview'; modal = 'adminPanel'; renderGateway(); }, seed); await page.waitForTimeout(500);
  const w = await page.evaluate(() => { const e = document.querySelector('.adm-app'); if(e) e.scrollIntoView({ block:'center' }); return e ? [e.querySelector('b').textContent, e.querySelectorAll('li').length] : null; });
  ok(w && w[0] === 'RB Admin app 2.0' && w[1] === 4, 'web: the card shows 2.0', w); await page.screenshot({ path: OUT + '/h180_web.png' });
  ok(!clean(errors).length, 'web: no errors', clean(errors)); await browser.close();
  console.log(`h180 app version: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
