// h68 — Try Demo safety: strict name/email checks, bot trap, per-device limits, view-only demo sessions, RB Admin flags, no script injection.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out68'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const XSS = '<img src=x onerror="window.__xss=1">';
(async () => {
  // ---- 1. the visitor's side
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } });
  await page.evaluate(() => { window.__anon = 0; fbAuth.signInAnonymously = async () => { window.__anon++; return { user:{ uid:'anon' + window.__anon } }; }; try{ localStorage.clear(); }catch(e){} screen='landing'; renderLanding(); rbDemoAsk(); });
  await page.waitForTimeout(300);
  const tryIt = (n, e, extra) => page.evaluate(async ([n, e, extra]) => { const $ = id => document.getElementById(id); $('rbdSite').value = extra; $('rbdName').value = n; $('rbdEmail').value = e; $('rbdGo').click(); await new Promise(r => setTimeout(r, 250)); return { err:($('rbdErr')||{}).textContent||'', anon:window.__anon, demo:isDemoUser }; }, [n, e, extra || '']);
  const hp = await page.evaluate(() => { const i = document.getElementById('rbdSite'); const r = i && i.getBoundingClientRect(); return !!i && i.tabIndex===-1 && (r.right < 0 || r.width <= 1) && i.closest('[aria-hidden="true"]') !== null; });
  ok(hp, 'the Try Demo window has a hidden bot-trap field that people never see or tab into');
  let r = await tryIt('asdfgh', 'priya@acmetraders.in');
  ok(/random letters|real name/i.test(r.err) && r.anon===0, 'keyboard-mash name is refused: ' + r.err);
  await page.screenshot({ path: OUT + '/t_random_name.png' });
  r = await tryIt(XSS, 'priya@acmetraders.in');
  ok(/letters only/i.test(r.err) && r.anon===0, 'a name with code or symbols is refused: ' + r.err);
  r = await tryIt('Administrator', 'priya@acmetraders.in');
  ok(/reserved/i.test(r.err) && r.anon===0, 'reserved names (Administrator, Support, SKm…) are refused');
  r = await tryIt('Priya Sharma', 'priya@mailinator.com');
  ok(/throwaway/i.test(r.err) && r.anon===0, 'throwaway email domains are refused: ' + r.err);
  await page.screenshot({ path: OUT + '/t_throwaway.png' });
  r = await tryIt('Priya Sharma', 'priya@gmial.com');
  ok(/Did you mean priya@gmail\.com/.test(r.err) && r.anon===0, 'a common email typo gets a “Did you mean” hint');
  r = await tryIt('Priya Sharma', 'test@test.com');
  ok(/real email/i.test(r.err) && r.anon===0, 'test / placeholder emails are refused');
  r = await tryIt('Priya Sharma', 'priya@acmetraders.in', 'http://spam.example');
  ok(r.anon===0 && !r.demo, 'when the bot-trap field is filled the demo does not open');
  r = await tryIt('qwerty', 'x@x.x'); r = await tryIt('test', 'test@gmail.com');
  ok(/Too many tries/i.test(r.err) && r.anon===0, 'after 8 refused tries the window asks the visitor to wait: ' + r.err);
  await page.evaluate(() => localStorage.removeItem('rb_demo_guard'));
  // a good visitor gets in
  r = await tryIt('  Kwame   Mensah ', 'Kwame.Mensah@Gmail.com');
  await page.waitForFunction(() => !document.getElementById('rbDemoAsk'), null, { timeout:20000 }).catch(() => {}); await page.waitForTimeout(500);
  const v = await page.evaluate(() => { const u = (__fsStore.users || {})[currentUser.id] || {}; const ids = Object.keys(__fsStore.auditLog || {});
    return { demo:isDemoUser, ro:isReadOnlyMode(), co:currentCompany && currentCompany.id, name:u.name, email:u.email, ids, guard:JSON.parse(localStorage.getItem('rb_demo_guard')||'{}'), sess:JSON.parse(localStorage.getItem('rb_demo_session')||'{}'), uid:currentUser.id }; });
  ok(v.demo && v.ro && v.co==='co_skdemo', 'a real name and email open the demo, view-only');
  ok(v.name==='Kwame Mensah' && v.email==='kwame.mensah@gmail.com', 'the name is tidied (extra spaces) and the email lower-cased before saving: ' + v.name + ' / ' + v.email);
  ok(v.ids.length===1 && v.ids[0]===`demo_${v.uid}_0`, 'the visit is logged under a fixed id (demo_<uid>_0) the rules can cap: ' + v.ids.join(','));
  ok((v.guard.opens||[]).length===1 && v.sess.uid===v.uid && v.sess.at > 0, 'the opening is counted on this device and the 2-hour clock starts');
  // view-only everywhere
  const lim = await page.evaluate(async () => {
    let ticket = 'sent'; try{ await submitSupportTicket('hi', 'please call me'); }catch(e){ ticket = 'blocked'; }
    window.__rbAppCheckTest = true; const gem = aiGeminiOn(); delete window.__rbAppCheckTest;
    for(let i = 0; i < 14; i++) await logAudit('spam_' + i, 'x'.repeat(5000));
    const mine = Object.entries(__fsStore.auditLog).filter(([k]) => k.startsWith('demo_' + currentUser.id + '_'));
    return { ticket, tickets:Object.keys(__fsStore.supportTickets || {}).length, gem, n:mine.length, maxDetail:Math.max(...mine.map(([, a]) => a.detail.length)) };
  });
  ok(lim.ticket==='blocked' && lim.tickets===0, 'a demo session cannot raise support tickets');
  ok(lim.gem===false, 'a demo session never uses Gemini (paid AI calls)');
  ok(lim.n===10 && lim.maxDetail <= 300, `a demo session writes at most 10 short audit entries (got ${lim.n}, longest ${lim.maxDetail})`);
  // 2-hour limit
  await page.evaluate(async () => { localStorage.setItem('rb_demo_session', JSON.stringify({ uid:currentUser.id, at:Date.now() - 3*3600000 })); await rbDemoTick(); });
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => !isDemoUser && !currentUser && !currentCompany), 'after 2 hours the demo session ends');
  // 5 openings an hour from one device
  await page.evaluate(() => { const t = Date.now(); localStorage.setItem('rb_demo_guard', JSON.stringify({ opens:[t-50000,t-40000,t-30000,t-20000,t-10000], fails:[] })); screen='landing'; renderLanding(); rbDemoAsk(); });
  await page.waitForTimeout(250);
  const before = await page.evaluate(() => window.__anon);
  r = await tryIt('Kwame Mensah', 'kwame.mensah@gmail.com');
  ok(/5 times from this device/.test(r.err) && r.anon===before && !r.demo, 'a sixth opening within an hour from the same device is refused: ' + r.err);
  await page.screenshot({ path: OUT + '/t_rate_limit.png' });
  ok(await page.evaluate(() => rbDemoDetailsOk('Priya Sharma', 'priya@acmetraders.in') && !rbDemoDetailsOk('asdf', 'priya@acmetraders.in') && !rbDemoDetailsOk('Priya Sharma', 'a@yopmail.com')), 'rbDemoDetailsOk uses the new checks');
  // phone
  await page.setViewportSize({ width:390, height:844 }); await page.evaluate(() => { localStorage.removeItem('rb_demo_guard'); rbDemoAsk(); }); await page.waitForTimeout(200);
  r = await tryIt('sdfsdf', 'priya@acmetraders.in');
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'the window and its messages fit a phone');
  await page.screenshot({ path: OUT + '/t_phone.png' });
  const errs1 = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  await browser.close();

  // ---- 2. restoring sessions
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 },
    initScript:() => { window.__fsStore = { users:{ anon_x:{ id:'anon_x', name:'Rahul Verma', email:'rahul@acme.in', username:'rahul', usernameLower:'rahul', role:'user', plan:'free' } } }; window.__mockUser = { uid:'anon_x', isAnonymous:true, providerData:[] }; },
    waitFor:() => typeof screen!=='undefined' && (screen==='gateway' || screen==='app' || !!document.getElementById('rbDemoAsk')) }));
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => isDemoUser && !visibleCompanies().some(c => !isSharedDemoId(c.id))), 'an anonymous session is always a demo session, even if its profile claims another username');
  await browser.close();
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 },
    initScript:() => { window.__fsStore = { users:{ anon_j:{ id:'anon_j', name:'asdf', email:'x@mailinator.com', username:'demo-viewer', usernameLower:'demo-viewer', role:'user', plan:'free' } } }; window.__mockUser = { uid:'anon_j', isAnonymous:true, providerData:[] }; },
    waitFor:() => typeof rbDemoAsk==='function' && (!!document.getElementById('rbDemoAsk') || (typeof screen!=='undefined' && screen==='gateway')) }));
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => !!document.getElementById('rbDemoAsk') && !isDemoUser && !currentCompany), 'an older demo session with a made-up name or throwaway email is signed out and asked again');
  await browser.close();

  // ---- 3. RB Admin → Demo visitors flags, and nothing a visitor typed can run as code
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin' }));
  await page.evaluate(async (XSS) => {
    const now = Date.now(), iso = h => new Date(now - h*3600000).toISOString(); const L = {};
    const add = (k, name, email, h) => { L[k] = { action:'demo_login', actorUid:k, actorName:name, targetUid:k, targetName:name, detail:`Try Demo — ${name} <${email}> opened SKm Group of Companies`, at:iso(h) }; };
    add('g1', 'Priya Sharma', 'priya@acmetraders.in', 2); add('g2', 'Rahul Verma', 'rahul@acme.in', 30);
    add('b1', 'asdfgh', 'asdf@gmail.com', 3); add('b2', 'Amit Rao', 'amit@yopmail.com', 5); add('b3', XSS, 'evil@acme.in', 6);
    add('b4', '=HYPERLINK("http://x")', 'kofi@acme.in', 7);
    for(let i = 0; i < 6; i++) add('r' + i, 'Kofi Boateng', 'kofi.b@acme.in', 1 + i);
    __fsStore.auditLog = L;
    __fsStore.users = { adm:{ id:'adm', name:'Administrator', username:'admin', role:'admin' }, b3:{ id:'b3', name:XSS, email:'evil@acme.in', username:'demo-viewer', role:'user', plan:'free' } };
    currentUser = { ...__fsStore.users.adm, isAdmin:true }; await refreshAuditLog(); screen='gateway'; modal=null; rbaFull=false; renderGateway(); await new Promise(r => setTimeout(r, 300)); rbaTab='more'; rbaSub='demo'; rbaRepaint(); }, XSS);
  await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('rbaLock')?.remove());
  const f = await page.evaluate(() => ({ bar:(document.querySelector('.ra-demo-flagbar')||{}).textContent||'', rows:[...document.querySelectorAll('.rba .ra-card .ra-row')].map(x => ({ t:x.textContent.replace(/\s+/g,' ').trim(), flagged:x.classList.contains('ra-demo-flagged') })) }));
  ok(/5 visitors look suspicious/.test(f.bar), 'Demo visitors shows how many look suspicious: ' + f.bar.replace(/\s+/g, ' ').slice(0, 60));
  const row = re => f.rows.find(x => re.test(x.t)) || {};
  ok(row(/asdfgh/).flagged && /random letters/i.test(row(/asdfgh/).t), 'a keyboard-mash name is flagged');
  ok(row(/yopmail/).flagged && /Throwaway email/.test(row(/yopmail/).t), 'a throwaway email is flagged');
  ok(row(/Kofi Boateng/).flagged && /6 visits in one day/.test(row(/Kofi Boateng/).t), 'many visits in one day are flagged');
  ok(!row(/Priya Sharma/).flagged && !row(/Rahul Verma/).flagged, 'real visitors are not flagged');
  await page.screenshot({ path: OUT + '/t_rba_flags.png', fullPage:true });
  await page.evaluate(() => document.querySelector('[data-rba="demoFlag"]').click()); await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.querySelectorAll('.rba .ra-card .ra-row').length===5 && [...document.querySelectorAll('.rba .ra-card .ra-row')].every(x => x.classList.contains('ra-demo-flagged'))), '“Show only these” lists just the suspicious visitors');
  const csv = await page.evaluate(() => rbDemoCsv(rbDemoPeople()));
  ok(/,Check$/m.test(csv.split('\n')[0]) && /"'=HYPERLINK/.test(csv), 'the CSV has a Check column and a name starting with = is made safe for Excel');
  const xs = await page.evaluate(async () => { for(const t of ['home','users','more']){ rbaTab = t; rbaSub = ''; rbaRepaint(); await new Promise(r => setTimeout(r, 150)); } rbaTab='more'; rbaSub='audit'; rbaRepaint(); await new Promise(r => setTimeout(r, 150));
    return { xss:window.__xss, imgs:document.querySelectorAll('img[src="x"]').length }; });
  ok(xs.xss===undefined && xs.imgs===0, 'RB Admin shows a visitor name with HTML as plain text — it never runs');
  const errs2 = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  await browser.close();
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } }));
  const xd = await page.evaluate(async (XSS) => {
    __fsStore.auditLog = { b3:{ action:'demo_login', actorUid:'b3', actorName:XSS, targetUid:'b3', targetName:XSS, detail:`Try Demo — ${XSS} <evil@acme.in> opened SKm Group of Companies`, at:new Date().toISOString() } };
    __fsStore.users = { ad:{ id:'ad', name:'Admin', role:'admin', plan:'free' }, b3:{ id:'b3', name:XSS, email:'evil@acme.in', username:'demo-viewer', role:'user', plan:'free', createdAt:new Date().toISOString() } };
    currentUser = { id:'ad', name:'Admin', role:'admin', plan:'free', isAdmin:true }; users = Object.values(__fsStore.users); await refreshAuditLog(); screen='gateway'; modal='adminPanel'; renderGateway();
    for(const t of ['overview','users','auditLog']){ const b = document.querySelector(`[data-admin-tab="${t}"]`); if(b) b.click(); await new Promise(r => setTimeout(r, 300)); }
    return { xss:window.__xss, imgs:document.querySelectorAll('img[src="x"]').length, shown:document.body.textContent.includes('onerror') };
  }, XSS);
  ok(xd.xss===undefined && xd.imgs===0 && xd.shown, 'the desktop Admin Panel (users, audit log) shows it as plain text too');
  ok(await page.evaluate(() => (/^h(6[8-9]|[7-9]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h68 or later');
  const errs = [...errs1, ...errs2, ...errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e))];
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h68 demo security: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
