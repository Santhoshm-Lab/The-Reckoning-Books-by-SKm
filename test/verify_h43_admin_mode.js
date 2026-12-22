// h43 — RB Admin lives inside index.html (/?app=admin): same sign-in, same rules, same functions as the desktop app.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out43';
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const SEED = {
  users: {
    ad: { id:'ad', name:'Santhosh Kumar', username:'admin', email:'admin@reckoningbooks.local', role:'admin', plan:'lifetime', protected:true, diLastSeen:{} },
    sup: { id:'sup', name:'Meena Support', username:'meena', email:'meena@example.com', role:'support', plan:'paid', planExpiry:'2027-03-01', groupName:"Meena's team", groupUserLimit:5, subscription:{ source:'razorpay', status:'active', plan:'monthly' }, lastLoginAt:'2026-12-03T05:00:00Z' },
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi@example.com', mobile:'+91 9876500002', role:'user', plan:'free', createdAt:'2026-12-01T09:00:00Z' },
    u2: { id:'u2', name:'Priya Sharma', username:'priya', email:'priya@example.com', role:'user', plan:'free', createdAt:'2026-11-10T09:00:00Z' },
    soon: { id:'soon', name:'Arun Soon', username:'arun', role:'support', plan:'paid', planExpiry:'2026-12-06', subscription:{ source:'razorpay', status:'active', plan:'monthly' } },
    old: { id:'old', name:'Old Pro', username:'oldpro', role:'support', plan:'paid', planExpiry:'2026-11-20', subscription:{ source:'razorpay', status:'active', plan:'monthly', upgradedRole:true } },
  },
  usernames: { admin:{ email:'admin@reckoningbooks.local' }, ravi:{ email:'ravi@example.com' } },
  supportTickets: {
    t1: { id:'t1', type:'subscription_payment', userId:'u1', userName:'Ravi Kumar', subject:'Pro subscription payment', paymentId:'pay_RaviMonthly001', email:'ravi@example.com', status:'open', createdAt:'2026-12-03T04:00:00Z' },
    t2: { id:'t2', type:'subscription_payment', userId:'u2', userName:'Priya Sharma', subject:'Pro subscription payment', paymentId:'pay_PriyaWrong0002', status:'open', createdAt:'2026-12-03T04:30:00Z' },
    t0: { id:'t0', type:'subscription_payment', userId:'sup', userName:'Meena Support', paymentId:'pay_Meena0000001', status:'resolved', approved:true, approvedAt:'2026-12-01T10:00:00Z', amountReceived:299, planApplied:'monthly', validUntil:'2027-01-01' },
    t3: { id:'t3', userId:'u2', userName:'Priya Sharma', subject:'GST report shows wrong total', message:'The GSTR-1 total does not match my sales register for November.', status:'open', createdAt:'2026-12-02T08:00:00Z' },
  },
  interchangeThreads: { admin_sup: { id:'admin_sup', type:'admin', groupOwnerId:'sup', supportName:'Meena Support', groupName:"Meena's team", lastSenderId:'sup', lastSenderName:'Meena Support', lastMessageText:'Can you add 3 more seats for my team?', updatedAt:'2026-12-03T05:10:00Z' } },
  interchangeMessages: { m1: { threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', senderId:'sup', senderName:'Meena Support', senderRole:'support', text:'Can you add 3 more seats for my team?', attachments:[], createdAt:'2026-12-03T05:10:00Z' } },
  auditLog: { a1: { action:'login', actorUid:'sup', actorName:'Meena Support', targetName:'Meena Support', detail:'', at:'2026-12-03T05:00:00Z' } },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, supportSeats:5, graceDays:1 } },
};
const PW = { 'admin@reckoningbooks.local':'Admin#Pass1', 'ravi@example.com':'Ravi#Pass1' };
const UID = { 'admin@reckoningbooks.local':'ad', 'ravi@example.com':'u1' };
async function boot(query, opts = {}) {
  const h = await open(AFTER, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2, ...(opts.ctx||{}) }, query, ...opts });
  await h.page.evaluate(([s, pw, uid]) => {
    for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; window.__subToday = '2026-12-03';
    const auth = firebase.auth();
    auth.signInWithEmailAndPassword = async (email, p) => {
      if (pw[email] !== p) throw Object.assign(new Error('bad'), { code:'auth/invalid-credential' });
      const u = { uid: uid[email], email, providerData:[{ providerId:'password', email }], async reauthenticateWithCredential(c){ if (c.password !== pw[email]) throw Object.assign(new Error('bad'), { code:'auth/wrong-password' }); } };
      auth.currentUser = u; return { user: u };
    };
    auth.signOut = async () => { auth.currentUser = null; };
  }, [JSON.stringify(SEED), PW, UID]);
  return h;
}
const wait = (p, ms) => p.waitForTimeout(ms || 350);
const doc = (page, c, id) => page.evaluate(([c, id]) => __fsStore[c] && __fsStore[c][id], [c, id]);
const audits = (page, act) => page.evaluate((a) => Object.values(__fsStore.auditLog).filter(x => x.action === a), act);
async function login(page, user, pw) { await page.fill('#authUsername', user); await page.fill('#authPassword', pw); await page.click('#authSubmitBtn'); await wait(page, 1200); await page.evaluate(() => { if(document.getElementById('rbaLock') && typeof RBL_ACT!=='undefined') RBL_ACT.skip(); }); await page.waitForTimeout(150); }

(async () => {
  // ---------- the normal site is unchanged ----------
  { const { browser, page, errors } = await boot('');
    ok(await page.evaluate(() => screen === 'landing') && !await page.$('#rbaLoginBar') && !await page.$('#rbaStyle'), 'normal site: landing page as before, no RB Admin anywhere');
    // the desktop Admin Panel now calls the same shared functions — check it still does exactly what it did
    await page.evaluate(async () => { currentUser = { ...__fsStore.users.ad, isAdmin:true }; screen = 'gateway'; renderGateway(); await uxOpenAdmin('users'); });
    await page.waitForTimeout(600);
    await page.selectOption('[data-status-select="u2"]', 'blocked'); await page.$eval('[data-update-status="u2"]', b => b.click()); await page.waitForTimeout(500);
    ok(await page.evaluate(() => __fsStore.users.u2.blocked === true && Object.values(__fsStore.auditLog).some(a => a.action==='account_blocked' && a.targetUid==='u2')), 'desktop: Update Status → blocked + Audit Log');
    await page.$eval('[data-role-select="u2"]', el => { el.value = 'support'; el.dispatchEvent(new Event('change', { bubbles:true })); }); await page.waitForTimeout(600);
    ok(await page.evaluate(() => __fsStore.users.u2.role === 'support' && Object.values(__fsStore.auditLog).some(a => a.action==='role_changed' && /from user to support/.test(a.detail))), 'desktop: role change + Audit Log');
    await page.evaluate(async () => { await uxOpenAdmin('support'); }); await page.waitForTimeout(600);
    await page.selectOption('[data-ticket-status="t3"]', 'in_progress'); await page.waitForTimeout(500);
    ok(await page.evaluate(() => __fsStore.supportTickets.t3.status === 'in_progress' && __fsStore.supportTickets.t3.seenByUser === false), 'desktop: ticket status');
    await page.click('[data-edit-ticket-note="t3"]'); await page.waitForTimeout(200); await page.fill('[data-ticket-note="t3"]', 'Looking into it'); await page.click('[data-save-ticket-note="t3"]'); await page.waitForTimeout(500);
    ok(await page.evaluate(() => __fsStore.supportTickets.t3.adminNote === 'Looking into it'), 'desktop: ticket reply');
    await page.evaluate(async () => { adminUserDetailId = 'sup'; await uxOpenAdmin('users'); adminUserDetailId = 'sup'; renderGateway(); }); await page.waitForTimeout(500);
    await page.fill('#groupUserLimitInput', '8'); await page.click('#saveGroupUserLimitBtn'); await page.waitForTimeout(500);
    ok(await page.evaluate(() => __fsStore.users.sup.groupUserLimit === 8), 'desktop: group seats');
    ok(errors.length === 0, 'normal site: no errors ' + errors.join(' | ')); await browser.close(); }
  const { browser, page, errors } = await boot('?app=admin');
  // ---------- sign-in is index.html's own ----------
  ok(await page.evaluate(() => screen === 'login') && !!await page.$('#rbaLoginBar') && !!await page.$('#authUsername'), 'RB Admin opens straight on the normal sign-in, with an RB Admin bar');
  await page.screenshot({ path: `${OUT}/1_sign_in.png` });
  await login(page, 'ravi', 'Ravi#Pass1');
  ok(/RB Admin is for the Administrator/.test(await page.textContent('#app')), 'a normal user sees “RB Admin is for the Administrator”');
  await page.click('[data-rba="signout-now"]'); await wait(page, 800);
  ok(await page.evaluate(() => screen === 'login' && !currentUser), 'and can sign out');
  await login(page, 'admin', 'Admin#Pass1');
  ok(await page.evaluate(() => currentUser && currentUser.role === 'admin') && !!await page.$('.rba .ra-nav'), 'the Administrator lands on the phone screens');
  await wait(page, 800);
  const needs = await page.$$eval('.ra-need b', els => els.map(e => e.textContent).join(' | '));
  ok(/2 Pro payments to approve/.test(needs) && /1 unread chat/.test(needs) && /1 open ticket/.test(needs), `Home “needs you”: 2 payments, 1 unread chat, 1 ticket (${needs})`);
  ok((await doc(page, 'users', 'old')).role === 'user', 'expired Pro ended by index.html’s own subAdminAutoExpire');
  ok(/Arun Soon/.test(await page.textContent('.ra-main')), 'Pro ending within 7 days listed');
  await page.screenshot({ path: `${OUT}/2_home.png` });
  // ---------- payments: index.html's subApproveRequest ----------
  await page.click('.ra-nav button:nth-child(2)'); await wait(page);
  await page.fill('#rbaRecv_t1', '299'); await wait(page, 100);
  ok(/= Pro Monthly, 30 days — until 2 Jan 2027/.test(await page.textContent('#rbaHint_t1')), 'live hint from index.html’s subPlanForAmount');
  await page.evaluate(() => rbaLoad(true)); await wait(page, 600);
  ok(await page.inputValue('#rbaRecv_t1') === '299', 'typed amount survives the background refresh');
  await page.screenshot({ path: `${OUT}/3_payments.png` });
  await page.click('[data-rba="askApprove"][data-v="t1"]'); await wait(page, 200);
  await page.click('[data-rba="confirmOk"]'); await wait(page, 900);
  const u1 = await doc(page, 'users', 'u1');
  ok(u1.role === 'support' && u1.planExpiry === '2027-01-02' && u1.subscription.plan === 'monthly' && u1.subscription.amount === 299, 'approved through subApproveRequest: Support, Pro Monthly until 2 Jan 2027');
  ok((await audits(page, 'subscription_approved')).some(a => /Approved Pro Monthly for Ravi Kumar — payment pay_RaviMonthly001, ₹299 received/.test(a.detail)), 'Audit Log text is exactly the desktop one');
  await page.fill('#rbaRecv_t2', '500'); await page.click('[data-rba="askApprove"][data-v="t2"]'); await wait(page, 200);
  ok(!await page.$('.ra-sheet') && (await doc(page, 'users', 'u2')).plan === 'free', '₹500 refused');
  await page.fill('#rbaNote_t2', 'No payment with this ID in Razorpay.'); await page.click('[data-rba="askReject"][data-v="t2"]'); await page.click('[data-rba="confirmOk"]'); await wait(page, 700);
  ok((await doc(page, 'supportTickets', 't2')).rejected === true, 'rejected through subRejectRequest');
  // ---------- users: shared admin functions ----------
  await page.click('.ra-nav button:nth-child(4)'); await wait(page);
  await page.fill('#rbaUserQ', 'ravi'); await wait(page, 200);
  ok(await page.inputValue('#rbaUserQ') === 'ravi' && (await page.$$('.ra-main .ra-row')).length === 1, 'search keeps the cursor and finds Ravi');
  await page.click('.ra-main .ra-row'); await wait(page);
  await page.screenshot({ path: `${OUT}/4_user.png` });
  await page.selectOption('#rbaPlan_u1', 'free'); await wait(page, 200);
  await page.click('[data-rba="savePlan"]'); await wait(page, 700);
  const u1b = await doc(page, 'users', 'u1');
  ok(u1b.plan === 'free' && u1b.role === 'user', 'Plan → Free demotes Support (adminSaveUserPlan, shared with desktop)');
  await page.click('[data-rba="askBlock"]'); await page.click('[data-rba="confirmOk"]'); await wait(page, 600);
  ok((await doc(page, 'users', 'u1')).blocked === true && /Ravi Kumar/.test(await page.textContent('.ra-sheet h2')), 'blocked (adminSetUserBlocked); back on the user');
  await page.click('[data-rba="askForce"]'); await wait(page, 400);
  ok(!!await page.$('#stepUpPasswordInput'), 'Force sign-out uses index.html’s own “Confirm it’s you” step');
  await page.fill('#stepUpPasswordInput', 'Admin#Pass1'); await page.click('#stepUpPasswordSubmit'); await wait(page, 900);
  ok((await doc(page, 'users', 'u1')).forceLogoutRequested === true && !!await page.$('.rba .ra-sheet'), 'force sign-out done; back on the phone screen');
  await page.evaluate(() => window.rbBack()); await wait(page);
  ok(!await page.$('.ra-sheet'), 'Android back closes the panel');
  // ---------- support ----------
  await page.click('.ra-nav button:nth-child(5)'); await wait(page); await page.click('[data-rba="sub"][data-v="tickets"]'); await wait(page);
  await page.click('[data-rba="ticket"][data-v="t3"]'); await wait(page);
  await page.fill('#rbaReply_t3', 'Thanks Priya — re-run GSTR-1 after posting the 2 pending invoices.');
  await page.click('[data-rba="saveReply"]'); await wait(page, 500);
  ok(/re-run GSTR-1/.test((await doc(page, 'supportTickets', 't3')).adminNote), 'ticket reply (adminSaveTicketNote)');
  await page.selectOption('#rbaStatus_t3', 'resolved'); await wait(page, 500);
  ok((await doc(page, 'supportTickets', 't3')).status === 'resolved' && (await audits(page, 'ticket_status_changed')).length === 1, 'ticket resolved (adminSetTicketStatus) + Audit Log');
  await page.evaluate(() => window.rbBack()); await wait(page);
  await page.click('.ra-nav button:nth-child(3)'); await wait(page);
  await page.click('[data-rba="chat"]'); await wait(page, 800);
  ok(/3 more seats/.test(await page.textContent('#rbaMsgs')), 'chat loaded with index.html’s diLoadThread');
  await page.fill('#rbaChatInput', 'Done — you now have 8 seats.'); await page.click('[data-rba="sendChat"]'); await wait(page, 900);
  const sent = await page.evaluate(() => Object.values(__fsStore.interchangeMessages).find(m => m.senderId === 'ad'));
  ok(sent && sent.threadType === 'admin' && sent.groupOwnerId === 'sup' && /8 seats/.test(sent.text), 'sent with index.html’s diSendMessage');
  ok(/8 seats/.test(await page.textContent('#rbaMsgs')), 'shows in the chat');
  await page.screenshot({ path: `${OUT}/5_chat.png` });
  await page.evaluate(() => window.rbBack()); await wait(page);
  // ---------- the full Admin Panel and the full app ----------
  await page.click('.ra-nav button:nth-child(5)'); await wait(page);
  await page.click('.ra-main [data-ux-admin-go="overview"]'); await wait(page, 1200);
  ok(await page.evaluate(() => modal === 'adminPanel') && !await page.$('.rba'), 'menu → Full Admin Panel opens the real Admin Panel');
  await page.screenshot({ path: `${OUT}/6_full_admin_panel.png` });
  await page.evaluate(() => window.rbBack()); await wait(page, 500);
  ok(await page.evaluate(() => !modal) && !!await page.$('.rba .ra-nav'), 'closing it returns to RB Admin');
  await page.click('.ra-nav button:nth-child(5)'); await page.click('.ra-main [data-rba="full"]'); await wait(page, 600);
  ok(!await page.$('.rba') && !!await page.$('#rbaBackPill'), 'Open The Reckoning Books → the full app, with a “Back to RB Admin” button');
  await page.click('#rbaBackPill'); await wait(page, 400);
  ok(!!await page.$('.rba .ra-nav') && !await page.$('#rbaBackPill'), 'and back again');
  // ---------- automatic: a change in index.html shows in RB Admin with no other file ----------
  await page.evaluate(() => { subSettings.plans.monthly.amount = 349; supportTickets.push({ id:'t9', type:'subscription_payment', userId:'u2', userName:'Priya Sharma', paymentId:'pay_New', status:'open', createdAt:new Date().toISOString() }); }); await page.click('.ra-nav button:nth-child(2)'); await wait(page);
  ok(/Monthly ₹349/.test(await page.textContent('.ra-main')), 'a setting changed in index.html appears in RB Admin straight away');
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  // ---------- the Android app keeps the mode across restarts ----------
  { const h = await boot('?app=admin', { ctx:{ userAgent:'Mozilla/5.0 (Linux; Android 14) RBAdminApp/1.0' } });
    await h.page.goto('http://rb.test/index.html', { waitUntil:'domcontentloaded' }); await h.page.waitForFunction(() => typeof screen !== 'undefined' && screen !== 'loading');
    ok(!!await h.page.$('#rbaLoginBar'), 'APK: still RB Admin after the app is reopened without ?app=admin'); await h.browser.close(); }
  // ---------- dark ----------
  { const h = await boot('?app=admin'); await login(h.page, 'admin', 'Admin#Pass1');
    await h.page.evaluate(() => { document.documentElement.setAttribute('data-theme','dark'); rbaRepaint(); }); await wait(h.page, 600);
    await h.page.screenshot({ path: `${OUT}/7_home_dark.png` }); ok(h.errors.length === 0, 'dark: no errors ' + h.errors.join(' | ')); await h.browser.close(); }
  console.log(`h43 RB Admin inside index.html: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
