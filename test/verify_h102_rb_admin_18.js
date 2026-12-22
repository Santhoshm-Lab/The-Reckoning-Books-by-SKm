// h102 — RB Admin 1.8: App feedback screen, feedback alerts, Google Play testers tracker; the Play app notes "opened the Android app".
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out102'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const nativeMock = ver => `(() => { window.__calls = []; const c = (n) => (...a) => { window.__calls.push([n, ...a]); };
  window.RBNative = { available:() => true, version:() => '${ver}', setSecure:c('setSecure'), deviceCheck:() => JSON.stringify({ android:'15', sdk:35, app:'${ver}', signed:true, screenLock:true }),
    notify:c('notify'), notifyKind:c('notifyKind'), setAuth:c('setAuth'), clearAuth(){}, markChecked(){}, micStatus:() => 'granted', notifStatus:() => 'granted', bgStatus:() => true,
    haptic:c('haptic'), setBars:c('setBars'), share:c('share'), copySecret:c('copySecret'), appInfo:() => JSON.stringify({ version:'${ver}', code:9, secure:true, overlaysHidden:true }) }; })()`;
const seed = () => {
  const now = Date.now(), iso = h => new Date(now - h * 3600000).toISOString();
  __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'free', email:'admin@rb.test' } };
  const ppl = [['Priya Sharma','priya.s@gmail.com'],['Rahul Verma','rahulv@gmail.com'],['Kwame Mensah','kwame.m@gmail.com'],['Amina Yusuf','amina.y@gmail.com']];
  ppl.forEach(([n, e], i) => { __fsStore.users['u' + i] = { id:'u' + i, name:n, username:'user' + i, email:e, role:'user', plan:'free', createdAt: iso(200 + i), lastLoginAt: iso(3 + i) }; });
  __fsStore.supportTickets = {
    f1:{ id:'f1', type:'feedback', userId:'u0', userName:'Priya Sharma', subject:'Feedback ★★★★★ — Praise', message:'Very easy to file my VAT return.', rating:5, category:'praise', status:'open', createdAt: iso(2), context:{ build:'h101 · 18 Dec 2026', playApp:true, screen:'app', view:'vat', country:'United Arab Emirates' } },
    f2:{ id:'f2', type:'feedback', userId:'u1', userName:'Rahul Verma', subject:'Feedback ★★★☆☆ — Problem', message:'The report took long to load.', rating:3, category:'problem', status:'open', createdAt: iso(5), context:{ build:'h101 · 18 Dec 2026', playApp:true } },
    f3:{ id:'f3', type:'feedback', userId:'u2', userName:'Kwame Mensah', subject:'Feedback ★★★★☆ — Idea', message:'Add a dark mode for reports.', rating:4, category:'idea', status:'resolved', adminNote:'Thanks — on the list', createdAt: iso(60), context:null },
    t1:{ id:'t1', userId:'u3', userName:'Amina Yusuf', subject:'GST help', message:'How do I file?', status:'open', createdAt: iso(4) },
  };
  __fsStore.auditLog = {
    a1:{ action:'play_app_open', actorUid:'u0', actorName:'Priya Sharma', targetUid:null, targetName:null, detail:'Android app · h101', at: iso(50) },
    a2:{ action:'play_app_open', actorUid:'u0', actorName:'Priya Sharma', targetUid:null, targetName:null, detail:'Android app · h101', at: iso(2) },
    a3:{ action:'play_app_open', actorUid:'u1', actorName:'Rahul Verma', targetUid:null, targetName:null, detail:'Android app · h101', at: iso(6) },
    a4:{ action:'login', actorUid:'ad', actorName:'Administrator', targetUid:'ad', targetName:'Administrator', detail:'Signed in', at: iso(1) },
  };
};
(async () => {
  let { browser, page, errors } = await open(FILE, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin', secure:true, initScript: nativeMock('1.7') });
  await page.evaluate(async (seed) => { eval('(' + seed + ')')(); currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users);
    await refreshAuditLog(); await refreshSupportTickets(); await rbaPinSave('ad', '135790'); screen = 'gateway'; modal = null; rbaFull = false; rbaTab = 'home'; rbaSub = ''; renderGateway(); }, seed.toString());
  await page.waitForTimeout(400);
  await page.evaluate(async () => { if(document.getElementById('rbaLock')){ for(const d of '135790') await rbaPinDigit(d); } }); await page.waitForTimeout(400);
  await page.evaluate(() => { users = Object.values(__fsStore.users); rbaTab = 'home'; rbaSub = ''; rbaRepaint(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => /^h1\d\d/.test(RB_BUILD) && RBA_APK_LATEST === '1.8' && RBA_APK_NEW.length === 5), 'Build h102, RB Admin latest 1.8 with 5 new things');
  const H = await page.evaluate(() => ({ fb:(document.querySelector('.ra-fb-home') || {}).textContent || '', up:(document.querySelector('.ra-update') || {}).textContent || '', needs:(document.querySelector('.ra-needs') || {}).textContent || '' }));
  ok(/2 new feedback/.test(H.fb) && /4\.0 ★/.test(H.fb), 'Home: “2 new feedback · 4.0 ★” card: ' + H.fb.trim().slice(0, 60));
  ok(/RB Admin 1\.8 is ready/.test(H.up), 'App 1.7 installed: Home shows “RB Admin 1.8 is ready”');
  ok(/1 open ticket/.test(H.needs), 'Open tickets count only real tickets (1), not feedback');
  await page.screenshot({ path: OUT + '/1_home.png' });

  // More rows
  await page.evaluate(() => RBA_ACT.tab('more')); await page.waitForTimeout(200);
  const M = await page.evaluate(() => [...document.querySelectorAll('.ra-mrow')].map(r => r.textContent.replace(/\s+/g, ' ').trim()));
  ok(M.some(t => /App feedback/.test(t) && /4\.0 ★ average · 3 ratings/.test(t)) && M.some(t => /Play testers/.test(t)), 'More → App feedback (4.0 ★ · 3 ratings) and Play testers');
  ok(M.some(t => /Support tickets.*1/.test(t)), 'Support tickets badge counts 1 (feedback not mixed in)');

  // Feedback screen
  await page.evaluate(() => RBA_ACT.sub('feedback')); await page.waitForTimeout(250);
  const F = await page.evaluate(() => ({ title:document.querySelector('.ra-top h1').textContent, avg:(document.querySelector('.ra-fb-avg b') || {}).textContent, bars:document.querySelectorAll('.ra-fb-bars > div').length, cards:document.querySelectorAll('.ra-fb').length, meta:(document.querySelector('.ra-fb-meta') || {}).textContent || '', tags:(document.querySelector('.ra-fb .ra-fb-tags') || {}).textContent || '' }));
  ok(/App feedback/.test(F.title) && F.avg === '4.0' && F.bars === 5 && F.cards === 3, 'Feedback screen: average 4.0, 5 star bars, 3 messages');
  ok(/2 from the Android app/.test(F.meta) && /Android app/.test(F.tags) && /h101/.test(F.tags), 'Shows which came from the Android app, with build and country');
  await page.screenshot({ path: OUT + '/2_feedback.png', fullPage:true });
  await page.evaluate(() => RBA_ACT.fbFilter('problem')); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.querySelectorAll('.ra-fb').length === 1 && /report took long/.test(document.querySelector('.ra-fb').textContent)), 'Filter Problem: 1 message');
  await page.evaluate(() => { window.__calls = []; RBA_ACT.fbShare(); }); await page.waitForTimeout(100);
  const sh = await page.evaluate(() => window.__calls.find(c => c[0] === 'share'));
  ok(sh && /3 responses from 3 people, average 4 out of 5/.test(sh[2]), 'Share summary hands the Play-ready summary to the phone’s share sheet');
  await page.evaluate(() => document.querySelector('.ra-fb').click()); await page.waitForTimeout(200);
  ok(await page.evaluate(() => rbaSheet && rbaSheet.kind === 'ticket' && !!document.querySelector('.ra-sheet') && /report took long/.test(document.querySelector('.ra-sheet').textContent)), 'Tapping a message opens it to reply or close');
  await page.evaluate(() => { rbaSheet = null; RBA_ACT.sub('tickets'); }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => { const t = document.querySelector('.ra-main').textContent; return /GST help/.test(t) && !/report took long/.test(t); }), 'Support tickets screen no longer lists feedback');

  // alerts
  const K = await page.evaluate(() => ({ kinds:RB_ALERT_KINDS.map(k => k[0]), prefs:rbAlertPrefs(), c:rbAlertCandidates().filter(c => c.kind === 'p_fb').map(c => c.t) }));
  ok(K.kinds.includes('p_fb') && K.prefs.p_fb === true && K.c.length === 2 && /★★★★★/.test(K.c.join(' ')), 'Alerts: “App feedback” is its own type, on by default, with stars in the title');
  await page.evaluate(() => { rbAlertSave('seen', rbAlertCandidates().map(c => c.id)); rbAlertSave('feed', []); Object.defineProperty(document, 'hidden', { configurable:true, get:() => true }); window.__calls = [];
    __fsStore.supportTickets.f9 = { id:'f9', type:'feedback', userId:'u3', userName:'Amina Yusuf', subject:'Feedback', message:'Love the Arabic screens', rating:5, category:'praise', status:'open', createdAt:new Date().toISOString() }; });
  await page.evaluate(async () => { await refreshSupportTickets(); rbAlertScan(); }); await page.waitForTimeout(150);
  const N = await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable:true, get:() => false }); return window.__calls.filter(c => c[0] === 'notifyKind' || c[0] === 'notify'); });
  ok(N.length === 1 && N[0][0] === 'notifyKind' && N[0][3] === 'feedback' && /New feedback/.test(N[0][1]), 'New feedback while RB Admin is in the background → phone notification on the feedback channel: ' + JSON.stringify(N[0] || []).slice(0, 90));
  await page.evaluate(() => window.rbNativeGo('feedback')); await page.waitForTimeout(200);
  ok(await page.evaluate(() => rbaSub === 'feedback' && rbaFbFilter === 'new'), 'Tapping the notification opens App feedback → New');
  ok(await page.evaluate(() => { const a = JSON.parse(window.__calls.filter(c => c[0] === 'setAuth').slice(-1)[0]?.[1] || 'null') || null; return !a || a.prefs.p_fb === true; }), 'The background checker gets the feedback switch');

  // Play testers
  await page.evaluate(() => RBA_ACT.sub('testers')); await page.waitForTimeout(400);
  ok(await page.evaluate(() => /No testers yet/.test(document.querySelector('.ra-main').textContent) && /12 more testers needed/.test(document.querySelector('.ra-pt-head').textContent)), 'Play testers: empty, “12 more testers needed”');
  await page.evaluate(() => RBA_ACT.ptAdd()); await page.waitForTimeout(150);
  await page.fill('#rbaPtEmails', 'not-an-email'); await page.evaluate(() => RBA_ACT.ptSave()); await page.waitForTimeout(100);
  ok(await page.evaluate(() => rbPtLoad().list.length === 0 && rbaPtForm), 'A wrong address is not added');
  await page.fill('#rbaPtEmails', 'Priya.S@gmail.com, rahulv@gmail.com\nnew.tester@gmail.com'); await page.evaluate(() => RBA_ACT.ptSave()); await page.waitForTimeout(400);
  const T = await page.evaluate(() => ({ n:rbPtLoad().list.length, rows:[...document.querySelectorAll('.ra-pt-row')].map(r => r.textContent.replace(/\s+/g, ' ')) }));
  ok(T.n === 3, 'Pasting 3 addresses adds 3 testers (lower-cased, no duplicates)');
  ok(/Has an account/.test(T.rows[0]) && /Opened the app · 2 days/.test(T.rows[0]) && /1 feedback/.test(T.rows[0]) && /Joined/.test(T.rows[0]), 'Priya: has an account, opened the Android app on 2 days, 1 feedback, joined');
  ok(/No account yet/.test(T.rows[2]) && /Not opened the app/.test(T.rows[2]) && /Not joined yet/.test(T.rows[2]), 'A new tester: no account, not opened, not joined');
  await page.screenshot({ path: OUT + '/3_testers.png', fullPage:true });
  await page.evaluate(() => { window.__calls = []; RBA_ACT.ptInvite('2'); }); await page.waitForTimeout(100);
  const inv = await page.evaluate(() => window.__calls.find(c => c[0] === 'share'));
  ok(inv && /new\.tester@gmail\.com/.test(inv[2]) && /apps\/testing\/app\.web\.reckoning_books\.twa/.test(inv[2]) && /14 days/.test(inv[2]), 'Share invite: personal message with the opt-in link, store link and the 14-day ask');
  // 12 joined → the 14 days start
  await page.evaluate(() => { const d = rbPtLoad(); for(let i = 0; i < 11; i++) d.list.push({ email:`t${i}@gmail.com`, name:'', added:'', joined:new Date(Date.now() - 3*86400000).toISOString().slice(0, 10) }); d.list[2].joined = new Date(Date.now() - 3*86400000).toISOString().slice(0, 10); rbPtSave(d); rbaRepaint(); }); await page.waitForTimeout(200);
  const P = await page.evaluate(() => ({ s:rbPtStatus(), head:document.querySelector('.ra-pt-head').textContent }));
  ok(P.s.joined === 14 && P.s.auto && P.s.day === 4 && /Day 4 of 14/.test(P.head) && /apply for production from/.test(P.head), '12+ joined: the 14 days start automatically (day 4 of 14, apply-from date shown)');
  await page.evaluate(() => { const d = rbPtLoad(); d.start = new Date(Date.now() - 15*86400000).toISOString().slice(0, 10); rbPtSave(d); rbaRepaint(); }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => /Ready to apply for production/.test(document.querySelector('.ra-pt-head').textContent)), 'After 14 days: “Ready to apply for production ✓”');
  await page.evaluate(() => { RBA_ACT.tab('home'); }); await page.waitForTimeout(150);
  ok(await page.evaluate(() => /Play test complete/.test((document.querySelector('.ra-fb-home') || {}).textContent || '')), 'Home shows “Play test complete”');
  ok(await page.evaluate(() => rbaAuditLabel('play_app_open') === 'Opened the Android app'), 'Audit log says “Opened the Android app”');
  await page.evaluate(() => RBA_ACT.sub('about')); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.querySelectorAll('.ra-about-new .ra-mrow').length === 5 && /Play testers/.test(document.querySelector('.ra-about-new').textContent)), 'About RB Admin lists what is new in 1.8');
  // dark mode renders the new screens
  await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); RBA_ACT.sub('feedback'); }); await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + '/4_feedback_dark.png' });
  const e1 = clean(errors); ok(e1.length === 0, 'No page errors in RB Admin: ' + e1.slice(0, 3).join(' | '));
  await browser.close();

  // the Play app notes "opened the Android app" once a day
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:412, height:880 }, query:'?app=play' }));
  await page.evaluate(async () => { __fsStore.users = { u5:{ id:'u5', name:'Test User', username:'tu', role:'user', plan:'free', email:'tu@gmail.com' } }; __fsStore.auditLog = {}; try{ localStorage.clear(); }catch(e){}
    currentUser = { ...__fsStore.users.u5, isAdmin:false }; await ensureSkDemoCompany(); await loadCompanies(); screen = 'gateway'; renderGateway(); });
  await page.waitForTimeout(400);
  await page.evaluate(() => { renderGateway(); renderGateway(); }); await page.waitForTimeout(300);
  const L = await page.evaluate(() => Object.values(__fsStore.auditLog || {}).filter(a => a.action === 'play_app_open'));
  ok(L.length === 1 && L[0].actorUid === 'u5' && /Android app · h1\d\d/.test(L[0].detail), 'Play app: “opened the Android app” written once a day');
  const e2 = clean(errors); await browser.close();
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:412, height:880 } }));
  await page.evaluate(async () => { __fsStore.users = { u5:{ id:'u5', name:'Test User', username:'tu', role:'user', plan:'free' } }; __fsStore.auditLog = {}; try{ localStorage.clear(); sessionStorage.clear(); }catch(e){}
    currentUser = { ...__fsStore.users.u5, isAdmin:false }; await ensureSkDemoCompany(); await loadCompanies(); screen = 'gateway'; renderGateway(); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => !Object.values(__fsStore.auditLog || {}).some(a => a.action === 'play_app_open')), 'Website in a browser: nothing written');
  ok(e2.length === 0 && clean(errors).length === 0, 'No page errors: ' + [...e2, ...clean(errors)].slice(0, 3).join(' | '));
  await browser.close();
  console.log(`h102 RB Admin 1.8: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
