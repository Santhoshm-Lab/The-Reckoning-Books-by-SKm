// h63 — Try Demo asks for name + email (+ India/UAE demo), records the visit in the audit log, and RB Admin lists the visitors.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out63'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  // ---- 1. the visitor's side (landing page)
  let { browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 } });
  await page.evaluate(() => { fbAuth.signInAnonymously = async () => ({ user:{ uid:'anon_1' } }); try{ localStorage.removeItem('rb_demo_visitor'); }catch(e){} screen='landing'; renderLanding(); });
  await page.waitForTimeout(400);
  await page.evaluate(() => document.getElementById('landingHeroTryDemoBtn').click()); await page.waitForTimeout(250);
  const m = await page.evaluate(() => ({ open:!!document.getElementById('rbDemoAsk'), name:!!document.getElementById('rbdName'), email:!!document.getElementById('rbdEmail'), btn:(document.getElementById('rbdGo')||{}).textContent, cos:document.querySelectorAll('input[name="rbdCo"]').length, signedIn:isDemoUser }));
  ok(m.open && m.name && m.email && /Open demo company/.test(m.btn) && m.cos>=2 && !m.signedIn, 'Try Demo opens a small window with name, email, the India/UAE choice and an “Open demo company” button — nothing opens yet: ' + JSON.stringify(m));
  await page.screenshot({ path: OUT + '/t_window.png' });
  await page.evaluate(() => document.getElementById('rbdGo').click()); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /name/i.test(document.getElementById('rbdErr').textContent) && !isDemoUser), 'without a name the demo does not open');
  await page.evaluate(() => { document.getElementById('rbdName').value = 'Priya Sharma'; document.getElementById('rbdEmail').value = 'priya@'; document.getElementById('rbdGo').click(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /valid email/i.test(document.getElementById('rbdErr').textContent) && !isDemoUser && document.getElementById('rbdEmail').getAttribute('aria-invalid')==='true'), 'a wrong email is refused with a clear message');
  await page.screenshot({ path: OUT + '/t_window_error.png' });
  await page.evaluate(() => { document.getElementById('rbdEmail').value = 'Priya@AcmeTraders.in'; document.querySelector('input[name="rbdCo"][value="uae"]').checked = true; document.getElementById('rbdGo').click(); });
  await page.waitForFunction(() => !document.getElementById('rbDemoAsk'), null, { timeout:20000 }).catch(() => {});
  await page.waitForTimeout(600);
  const v = await page.evaluate(() => { const a = Object.values(__fsStore.auditLog || {}).find(x => x.action==='demo_login') || {}; const u = (__fsStore.users || {}).anon_1 || {};
    return { co:currentCompany && currentCompany.name, ro:isReadOnlyMode(), demo:isDemoUser, detail:a.detail, target:a.targetName, uName:u.name, uEmail:u.email, role:u.role, closed:!document.getElementById('rbDemoAsk'), saved:localStorage.getItem('rb_demo_visitor') }; });
  ok(v.closed && v.demo && v.co==='Demo Trading Co. (UAE Model)' && v.ro, 'after “Open demo company” the chosen UAE demo opens, view-only: ' + v.co);
  ok(v.detail==='Try Demo — Priya Sharma <priya@acmetraders.in> opened Demo Trading Co. (UAE Model)' && v.target==='Priya Sharma', 'the visit is written to the audit log with name, email and company: ' + v.detail);
  ok(v.uName==='Priya Sharma' && v.uEmail==='priya@acmetraders.in' && v.role==='user', 'the demo profile carries the visitor’s name and email (still a plain view-only user)');
  await page.screenshot({ path: OUT + '/t_after_open.png' });
  // second visit, India demo, details remembered on this device; Escape closes the window
  await page.evaluate(() => { isDemoUser = false; currentCompany = null; screen='landing'; renderLanding(); fbAuth.signInAnonymously = async () => ({ user:{ uid:'anon_2' } }); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.getElementById('landingTryDemoBtn').click()); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.getElementById('rbdName').value==='Priya Sharma' && document.querySelector('input[name="rbdCo"]:checked').value==='uae'), 'on the same device the name, email and last choice are filled in');
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => !document.getElementById('rbDemoAsk') && !isDemoUser), 'Escape (or ×) closes the window without opening anything');
  await page.evaluate(() => document.getElementById('landingFooterTryDemoBtn').click()); await page.waitForTimeout(200);
  await page.evaluate(() => { document.querySelector('input[name="rbdCo"][value="india"]').checked = true; document.getElementById('rbdGo').click(); });
  await page.waitForFunction(() => !document.getElementById('rbDemoAsk'), null, { timeout:20000 }).catch(() => {}); await page.waitForTimeout(500);
  ok(await page.evaluate(() => currentCompany && currentCompany.name==='Demo Trading Co. (Indian Model)' && Object.values(__fsStore.auditLog).filter(x => x.action==='demo_login').length===2), 'choosing India opens Demo Trading Co.; the second visit is logged too');
  // phone
  await page.setViewportSize({ width:390, height:844 });
  await page.evaluate(() => { isDemoUser = false; currentCompany = null; screen='landing'; renderLanding(); rbDemoAsk(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => { const r = document.querySelector('.rbd-card').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; }), 'the window fits a phone screen');
  await page.screenshot({ path: OUT + '/t_window_phone.png' });
  // ?demo=uae link
  const errs1 = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  await browser.close();
  ({ browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 }, query:'?demo=uae', waitFor:() => typeof rbDemoAsk==='function' && !!document.getElementById('rbDemoAsk') }));
  ok(await page.evaluate(() => !!document.getElementById('rbDemoAsk') && document.querySelector('input[name="rbdCo"]:checked').value==='uae' && !isDemoUser), 'the ?demo=uae link also asks for name and email first, with the UAE demo selected');
  await browser.close();

  // ---- 2. the Administrator's side (RB Admin)
  ({ browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin' }));
  await page.evaluate(async () => {
    const now = Date.now(), iso = h => new Date(now - h*3600000).toISOString();
    __fsStore.auditLog = {
      a1:{ action:'demo_login', actorUid:'x1', actorName:'Priya Sharma', targetUid:'x1', targetName:'Priya Sharma', detail:'Try Demo — Priya Sharma <priya@acmetraders.in> opened SKm Group of Companies (UAE Model)', at:iso(2) },
      a2:{ action:'demo_login', actorUid:'x2', actorName:'Priya Sharma', targetUid:'x2', targetName:'Priya Sharma', detail:'Try Demo — Priya Sharma <priya@acmetraders.in> opened SKm Group of Companies', at:iso(30) },
      a3:{ action:'demo_login', actorUid:'x3', actorName:'Rahul Verma', targetUid:'x3', targetName:'Rahul Verma', detail:'Try Demo — Rahul Verma <rahul@acme.in> opened SKm Group of Companies', at:iso(200) },
      a4:{ action:'demo_login', actorUid:'x4', actorName:'Demo Viewer', targetUid:'x4', targetName:'Demo Viewer', detail:'Entered via the landing page Try Demo button', at:iso(900) },
    };
    __fsStore.users = { adm:{ id:'adm', name:'Administrator', username:'admin', role:'admin' } };
    currentUser = { ...__fsStore.users.adm, isAdmin:true }; await refreshAuditLog(); screen='gateway'; modal=null; rbaFull=false; rbaTab='home'; rbaSub=''; renderGateway(); });
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => /2 demo visits this week/.test(document.getElementById('app').textContent) && /Priya Sharma/.test(document.querySelector('.ra-demo-need').textContent)), 'RB Admin home shows this week’s demo visitors');
  await page.evaluate(() => document.getElementById('rbaLock')?.remove());
  await page.screenshot({ path: OUT + '/t_rba_home.png' });
  await page.evaluate(() => { rbaTab='more'; rbaSub=''; rbaRepaint(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => [...document.querySelectorAll('.ra-mrow')].some(b => /Demo visitors/.test(b.textContent))), 'More → “Demo visitors” row');
  await page.evaluate(() => [...document.querySelectorAll('.ra-mrow')].find(b => /Demo visitors/.test(b.textContent)).click()); await page.waitForTimeout(300);
  const a = await page.evaluate(() => ({ rows:[...document.querySelectorAll('.rba .ra-card .ra-row')].map(r => r.textContent.replace(/\s+/g, ' ').trim()), txt:document.getElementById('app').textContent, csv:rbDemoCsv(rbDemoPeople()) }));
  ok(a.rows.length===2 && /Priya Sharma/.test(a.rows[0]) && /priya@acmetraders\.in/.test(a.rows[0]) && /2 visits/.test(a.rows[0]) && /UAE demo/.test(a.rows[0]) && /India demo/.test(a.rows[0]) && /rahul@acme\.in/.test(a.rows[1]), 'Demo visitors lists each person once with email, visits and which demo: ' + JSON.stringify(a.rows));
  ok(/1 earlier demo visit/.test(a.txt) && /^Name,Email,Visits/.test(a.csv) && /priya@acmetraders\.in,2,/.test(a.csv), 'older visits without details are noted; CSV export has name, email, visits');
  await page.screenshot({ path: OUT + '/t_rba_demo.png' });
  await page.fill('#rbaDemoQ', 'rahul'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.querySelectorAll('.rba .ra-card .ra-row').length===1 && document.activeElement && document.activeElement.id==='rbaDemoQ'), 'search filters the list and keeps the cursor in the box');
  ok(await page.evaluate(() => rbaAuditLabel('demo_login')==='Opened the demo'), 'the audit log names the event “Opened the demo”');
  ok(await page.evaluate(() => (/^h(6[3-9]|[7-9]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h63 or later');
  const errs = [...errs1, ...errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e))];
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h63 demo visitor: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
