// h72 — Admin Panel (web) next level + RB Admin security & privacy centre.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out72'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const seed = () => {
  const now = Date.now(), iso = h => new Date(now - h*3600000).toISOString();
  const names = ['Priya Sharma','Rahul Verma','Kwame Mensah','Wanjiku Kamau','Amina Yusuf','Arjun Nair','Fatima Al Mansoori','Tshepo Molefe'];
  __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'free', email:'admin@rb.test', lastActiveAt: iso(0) } };
  names.forEach((n, i) => { __fsStore.users['u'+i] = { id:'u'+i, name:n, username:'user'+i, email:'u'+i+'@acme.in', role: i===2 ? 'support' : 'user', plan: i%3===0 ? 'paid' : 'free', planExpiry: i%3===0 ? '2027-06-30' : null, createdAt: iso(i*30), lastActiveAt: iso(i*20), lastLoginAt: iso(i*20) }; });
  const L = {}; let k = 0; const add = (action, actor, target, h, detail) => { L['a'+(k++)] = { action, actorUid:actor, actorName:actor==='ad' ? 'Administrator' : names[+actor.slice(1)] || actor, targetUid:target, targetName: target==='ad' ? 'Administrator' : names[+String(target).slice(1)] || target, detail: detail || '', at: iso(h) }; };
  for(let i = 0; i < 6; i++) add('login_failed', 'u1', 'u1', 2 + i, 'Wrong password');
  add('new_device_login', 'u3', 'u3', 30, 'New device: Chrome on Windows');
  add('role_changed', 'ad', 'u2', 50, 'user → support'); add('user_data_exported', 'ad', 'u4', 80, 'Exported data'); add('platform_switch', 'ad', 'ad', 90, 'Maintenance on');
  add('login', 'ad', 'ad', 1, 'Signed in'); add('mpin_set', 'ad', 'ad', 3, 'MPIN set');
  __fsStore.auditLog = L;
  __fsStore.companies = { ...(__fsStore.companies || {}), co_k1:{ id:'co_k1', name:'Nairobi Traders Ltd', ownerId:'u3', groupId:null, country:'Kenya', vouchers:[], ledgers:[] }, co_i1:{ id:'co_i1', name:'Priya Textiles Pvt Ltd', ownerId:'u0', groupId:null, country:'India', vouchers:[], ledgers:[] }, co_a1:{ id:'co_a1', name:'Gulf Trading LLC', ownerId:'u6', groupId:null, country:'United Arab Emirates', vouchers:[], ledgers:[] } };
  __fsStore.supportTickets = { t1:{ id:'t1', userId:'u1', userName:'Rahul Verma', subject:'GST help', message:'?', status:'open', createdAt: iso(5) } };
};
(async () => {
  // ---- 1. web Admin Panel
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async (seed) => {
    eval('(' + seed + ')')();
    currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users);
    await ensureSkDemoCompany(); await loadCompanies(); await loadAdminPanelData(); await refreshAuditLog();
    screen='gateway'; adminTab='overview'; modal='adminPanel'; renderGateway();
  }, seed.toString());
  await page.waitForTimeout(400);
  const ov = await page.evaluate(() => ({ groups:[...document.querySelectorAll('.adm-nav-h')].map(x => x.textContent), sec:!!document.querySelector('[data-admin-tab="security"]'), tiles:document.querySelectorAll('.adm-tile').length, bars:document.querySelectorAll('.adm-bars li').length, ring:!!document.querySelector('.adm-pulse-sec .adm-ring'), search:!!document.getElementById('admSearch') }));
  ok(ov.groups.join('|')==='Overview|People|Money|Platform|Records' && ov.sec, 'navigation is grouped (Overview · People · Money · Platform · Records) with a new Security tab');
  ok(ov.tiles===6 && ov.bars>=1 && ov.ring, `Overview opens with the platform pulse: 6 tiles, companies by country (${ov.bars}), security score`);
  ok(ov.search, 'a search box sits in the Admin Panel top bar');
  await page.screenshot({ path: OUT + '/t_web_overview.png' });
  await page.keyboard.press('Control+k');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id==='admSearch'), 'Ctrl K jumps to the Admin Panel search');
  await page.keyboard.type('priya'); await page.waitForTimeout(150);
  const sr = await page.evaluate(() => [...document.querySelectorAll('#admSearchRes .adm-sr')].map(b => b.textContent.replace(/\s+/g, ' ').trim()));
  ok(sr.some(t => /Person\s*Priya Sharma/.test(t)), 'searching “priya” finds the person: ' + sr.slice(0, 2).join(' | '));
  await page.screenshot({ path: OUT + '/t_web_search.png' });
  await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => adminTab==='users' && adminUserSearch==='user0'), 'Enter opens Users filtered to that person');
  await page.evaluate(() => { document.getElementById('admSearch').value = 'sign everyone'; document.getElementById('admSearch').dispatchEvent(new Event('input', { bubbles:true })); }); await page.waitForTimeout(100);
  ok(await page.evaluate(() => [...document.querySelectorAll('#admSearchRes .adm-sr')].some(b => /Sign everyone out/.test(b.textContent))), 'actions are searchable too (“sign everyone out” → Control room)');
  await page.evaluate(() => document.querySelector('[data-admin-tab="security"]').click()); await page.waitForTimeout(500);
  const sec = await page.evaluate(() => ({ t:document.querySelector('.admin-console-body').textContent, checks:document.querySelectorAll('.adm-checks li').length, bad:document.querySelectorAll('.adm-checks li.is-no').length, rows:document.querySelectorAll('.adm-tbl tr').length, people:document.querySelectorAll('.adm-people li').length }));
  ok(sec.checks===7 && /Security posture/.test(sec.t), `Security tab: posture score with ${sec.checks} checks (${sec.bad} need attention)`);
  ok(/Repeated failed sign-ins on 1 account/.test(sec.t), 'six failed sign-ins on one account are flagged');
  ok(/Role changed/.test(sec.t) && /User data exported/.test(sec.t) && /Emergency switch/.test(sec.t) && /New device/i.test(sec.t), 'sensitive actions and new-device sign-ins are listed in plain words');
  ok(sec.people===2, 'who can administer: the Administrator and the Support account');
  await page.screenshot({ path: OUT + '/t_web_security.png', fullPage:false });
  await page.evaluate(() => document.querySelector('[data-admin-tab="analytics"]').click()); await page.waitForTimeout(400);
  const an = await page.evaluate(() => { const c = document.querySelector('.adm-cols'); return { has:!!c, rupee: c ? /₹/.test(c.textContent) : true }; });
  ok(an.has && !an.rupee, 'Analytics: the sign-up chart counts people — no ₹ on the axis');
  await page.evaluate(() => document.querySelector('[data-admin-tab="auditLog"]').click()); await page.waitForTimeout(500);
  ok(await page.evaluate(() => [...document.querySelectorAll('.admin-console-body .adm-act')].some(x => /Failed sign-in/.test(x.textContent))), 'Audit Log actions read as plain words with a colour per kind');
  await page.screenshot({ path: OUT + '/t_web_audit.png' });
  await page.setViewportSize({ width:390, height:844 }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'the Admin Panel still fits a phone');
  const errs1 = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  await browser.close();

  // ---- 2. RB Admin app
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin', secure:true,
    initScript:() => { window.__sec = null; window.RBNative = { available:() => false, version:() => '1.5', setSecure:(b) => { window.__sec = b; }, deviceCheck:() => JSON.stringify({ android:'15', sdk:35, patch:'2026-11-01', model:'Samsung SM-S928B', rooted:false, emulator:false, adb:true, devOptions:true, screenLock:true, signed:true, app:'1.5' }), notify(){}, setAuth(){}, clearAuth(){}, markChecked(){}, micStatus:() => 'granted', notifStatus:() => 'granted', bgStatus:() => true }; } }));
  await page.evaluate(async (seed) => {
    eval('(' + seed + ')')();
    currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users); await refreshAuditLog();
    await rbaPinSave('ad', '135790');
    screen='gateway'; modal=null; rbaFull=false; rbaTab='home'; rbaSub=''; renderGateway();
  }, seed.toString());
  await page.waitForTimeout(500);
  await page.evaluate(() => { rbaLockHide(); rbaTab='more'; rbaSub=''; rbaRepaint(); }); await page.waitForTimeout(250);
  const more = await page.evaluate(() => { const r = [...document.querySelectorAll('.ra-mrow')].find(b => /Security & privacy/.test(b.textContent)); return r ? r.textContent.replace(/\s+/g, ' ').trim() : ''; });
  ok(/Security & privacy/.test(more) && /Score \d+%/.test(more), 'More → “Security & privacy” with this phone’s score: ' + more.slice(0, 60));
  await page.evaluate(() => { rbaSub='security'; rbaRepaint(); }); await page.waitForTimeout(250);
  const s1 = await page.evaluate(() => ({ t:document.getElementById('app').textContent, segs:document.querySelectorAll('.ra-seg').length, checks:document.querySelectorAll('.ra-sec-chk').length, no:[...document.querySelectorAll('.ra-sec-chk.is-no b')].map(b => b.textContent), sec:window.__sec }));
  ok(s1.checks===8 && s1.segs===4, 'Security & privacy: 8 checks and the auto-lock choice');
  ok(/This phone has a screen lock/.test(s1.t) && /Phone is not rooted/.test(s1.t) && s1.no.includes('USB debugging is on'), 'the phone check (app 1.5) reads screen lock, root and USB debugging: ' + s1.no.join(', '));
  ok(/Samsung SM-S928B/.test(s1.t) && /2026-11-01/.test(s1.t) && /genuine/.test(s1.t), 'shows the phone model, security patch and a genuine app signature');
  ok(s1.sec===true, 'the screen shield is switched on in the app (screenshots blocked)');
  await page.screenshot({ path: OUT + '/t_app_security.png', fullPage:true });
  await page.evaluate(() => document.querySelector('[data-rba="secLockAfter"][data-v="30"]').click()); await page.waitForTimeout(150);
  ok(await page.evaluate(() => rbaLockAfterMs()===30000 && JSON.parse(localStorage.getItem('rb_admin_sec')).lockAfter===30), 'auto-lock can be set to 30 seconds');
  // step-up: a sensitive action asks for the MPIN
  await page.evaluate(() => { window.__done = 0; rbaSheet = { kind:'confirm', title:'Block?', fn: async () => { window.__done++; } }; RBA_ACT.confirmOk(); }); await page.waitForTimeout(200);
  const v = await page.evaluate(() => ({ mode:rbaLockMode, h:(document.querySelector('#rbaLock h1')||{}).textContent, p:(document.querySelector('#rbaLock p')||{}).textContent, done:window.__done }));
  ok(v.mode==='verify' && /Confirm it’s you/.test(v.h) && v.done===0, 'a sensitive action first asks “Confirm it’s you” and does nothing yet: ' + v.p);
  await page.screenshot({ path: OUT + '/t_app_stepup.png' });
  for(const d of '111111') await page.evaluate(d => rbaPinDigit(d), d); await page.waitForTimeout(500);
  ok(await page.evaluate(() => rbaLockMode==='verify' && window.__done===0 && /Wrong MPIN/.test(rbaPinMsg)), 'a wrong MPIN is refused and counted');
  for(const d of '135790') await page.evaluate(d => rbaPinDigit(d), d); await page.waitForTimeout(600);
  ok(await page.evaluate(() => !rbaLockMode && window.__done===1 && rbaPinFails()===0), 'the right MPIN carries out the action');
  await page.evaluate(() => { rbaSheet = { kind:'confirm', fn: async () => { window.__done++; } }; RBA_ACT.confirmOk(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !rbaLockMode && window.__done===2), 'within 2 minutes the next sensitive action does not ask again');
  await page.evaluate(() => { rbaLastVerify = 0; rbaSheet = { kind:'confirm', fn: async () => { window.__done++; } }; RBA_ACT.confirmOk(); }); await page.waitForTimeout(200);
  await page.evaluate(() => RBL_ACT.cancel()); await page.waitForTimeout(150);
  ok(await page.evaluate(() => !rbaLockMode && window.__done===2), 'Cancel leaves everything unchanged');
  // privacy mode
  await page.evaluate(() => { rbaTab='users'; rbaSub=''; rbaRepaint(); }); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('[data-rba="secPrivacy"]').click()); await page.waitForTimeout(300);
  const pv = await page.evaluate(() => ({ body:document.body.classList.contains('rba-private'), n:document.querySelectorAll('.rba .ra-pv').length, blur:(() => { const e = document.querySelector('.rba .ra-pv'); return e ? getComputedStyle(e).filter : ''; })() }));
  ok(pv.body && pv.n > 0 && /blur/.test(pv.blur), `privacy mode blurs ${pv.n} email addresses / amounts`);
  await page.screenshot({ path: OUT + '/t_app_privacy.png' });
  // turning the shield off needs the MPIN
  await page.evaluate(() => { rbaLastVerify = 0; rbaTab='more'; rbaSub='security'; rbaRepaint(); }); await page.waitForTimeout(200);
  await page.evaluate(() => { const t = document.querySelector('[data-rba-sec="shield"]'); t.checked = false; t.dispatchEvent(new Event('change', { bubbles:true })); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => rbaLockMode==='verify' && rbaSecGet().shield===true), 'switching the screen shield off asks for the MPIN first');
  for(const d of '135790') await page.evaluate(d => rbaPinDigit(d), d); await page.waitForTimeout(600);
  ok(await page.evaluate(() => rbaSecGet().shield===false && window.__sec===false), 'after the MPIN the shield is off and screenshots are allowed again');
  // background shield overlay
  await page.evaluate(() => { rbaSecSet({ shield:true }); Object.defineProperty(document, 'hidden', { configurable:true, get:() => true }); document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForTimeout(100);
  ok(await page.evaluate(() => !!document.getElementById('rbaShield')), 'going to the background covers the screen');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable:true, get:() => false }); document.dispatchEvent(new Event('visibilitychange')); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !document.getElementById('rbaShield')), 'and uncovers it on return (the MPIN lock follows the auto-lock setting)');
  ok(await page.evaluate(() => (/^h(7[2-9]|[89]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h72 or later');
  const errs = [...errs1, ...errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e))];
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h72 admin + app security: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
