// h29 — Pro subscriptions without Cloud Functions: Razorpay Payment Page + Payment ID + Administrator approval.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.before.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const SEED = {
  users: {
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi@example.com', mobile:'+919000000001', role:'user', plan:'free', groupOwnerId:'sup9' },
    u2: { id:'u2', name:'Meena S', username:'meena', email:'meena@example.com', role:'user', plan:'free' },
    s1: { id:'s1', name:'Manual Support', username:'msup', role:'support', plan:'free' },
    sup9: { id:'sup9', name:'Old Group', username:'old', role:'support', plan:'free' },
    ad: { id:'ad', name:'Santhosh (Admin)', username:'admin', email:'admin@example.com', role:'admin', plan:'free' },
  },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:499, days:30 }, yearly:{ amount:4999, days:365 } }, supportSeats:5, graceDays:7, payLinks:{ monthly:'https://rzp.io/rzp/rbMonthly', yearly:'https://rzp.io/rzp/rbYearly' } } },
};
async function boot(file, opts) {
  const h = await open(file, opts);
  await h.page.evaluate((seed) => { for (const [k, v] of Object.entries(JSON.parse(seed))) __fsStore[k] = v; window.__subToday = '2026-11-30'; }, JSON.stringify(SEED));
  return h;
}
const asUser = (page, uid) => page.evaluate(async (uid) => {
  const d = __fsStore.users[uid]; currentUser = { ...JSON.parse(JSON.stringify(d)), isAdmin: d.role === 'admin' || d.role === 'support' };
  subProfileLoadedFor = ''; modal = null; await loadSubscriptionSettings(); screen = 'gateway'; renderGateway();
}, uid);
const asAdmin = (page) => page.evaluate(async () => {
  const d = __fsStore.users.ad; currentUser = { ...JSON.parse(JSON.stringify(d)), isAdmin: true }; subUi = null; subRender();
  users = Object.values(JSON.parse(JSON.stringify(__fsStore.users))); await loadSubscriptionSettings(); await refreshSupportTickets();
  screen = 'gateway'; modal = 'adminPanel'; adminTab = 'billing'; renderGateway();
}, null);
const settle = p => p.waitForTimeout(250);
const tickets = page => page.evaluate(() => Object.values(__fsStore.supportTickets || {}));

(async () => {
  // ---------- before (h28, automatic only) ----------
  if (HAS_OLD) {
    const { browser, page } = await boot(BEFORE);
    await asUser(page, 'u1'); await page.evaluate(() => openSubscribe('GST')); await settle(page);
    await page.click('#subPayBtn'); await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/before_1_pro_window_no_functions.png` });
    ok(/could not load|not-found|Something went wrong|try again/i.test(await page.textContent('#subRoot')), 'before: without Cloud Functions the Pay button only errors');
    await asAdmin(page); await settle(page);
    await page.screenshot({ path: `${OUT}/before_2_admin_subscriptions.png` });
    await browser.close();
  }
  // ---------- after ----------
  const { browser, page, errors } = await boot(AFTER);
  ok(await page.evaluate(() => subReadConfig({}).mode === 'manual'), 'manual approval is the default mode');
  ok(await page.evaluate(() => subReadConfig({ payLinks:{ monthly:'javascript:alert(1)', yearly:'http://x.y/z' } }).payLinks.monthly === '' && subReadConfig({ payLinks:{ yearly:'http://x.y/z' } }).payLinks.yearly === ''), 'only https:// payment links are accepted');
  if (HAS_OLD) { const rx = /const RECOMMENDED_FIRESTORE_RULES = `[\s\S]*?`;/; ok(fs.readFileSync('/home/claude/rb/index.h48.html','utf8').match(rx)[0]  /* h49 changed the rules on purpose (security review) — verify_h49 checks those edits */.replace(/    \/\/ Sign-up step-1 details[\s\S]*?match \/signupDrafts\/\{token\} \{[\s\S]*?\n    \}\n/, '') === fs.readFileSync(BEFORE,'utf8').match(rx)[0], 'Firestore rules text unchanged (apart from the h37 signupDrafts block)'); }

  // user: Pro window
  await asUser(page, 'u1'); await page.evaluate(() => openSubscribe('GST')); await settle(page);
  await page.screenshot({ path: `${OUT}/after_1_pro_window_manual.png` });
  ok(await page.$('#subPayBtn') === null && !!await page.$('#subPayLink'), 'manual mode shows the payment-page link, not the Cloud Functions checkout');
  ok(await page.getAttribute('#subPayLink', 'href') === 'https://rzp.io/rzp/rbYearly' && await page.getAttribute('#subPayLink', 'target') === '_blank' && /noopener/.test(await page.getAttribute('#subPayLink', 'rel')), 'yearly selected → yearly page, new tab, noopener');
  await page.click('[data-sub-plan="monthly"]'); await settle(page);
  ok(await page.getAttribute('#subPayLink', 'href') === 'https://rzp.io/rzp/rbMonthly' && /₹499/.test(await page.textContent('#subPayLink')), 'monthly selected → monthly page and price');
  await page.fill('#subPayId', 'abc123'); await page.click('#subSendBtn'); await settle(page);
  ok(/starts with pay_/.test(await page.textContent('#subRoot')) && (await tickets(page)).length === 0, 'a wrong Payment ID is refused and nothing is sent');
  ok(await page.inputValue('#subPayId') === 'abc123', 'typed text kept after the error');
  await page.fill('#subPayId', ' pay_Nx3k9QwErT12Ab '); await page.press('#subPayId', 'Enter'); await page.waitForTimeout(600);
  let T = await tickets(page);
  ok(T.length === 1 && T[0].type === 'subscription_payment' && T[0].userId === 'u1' && !('plan' in T[0]) && T[0].paymentId === 'pay_Nx3k9QwErT12Ab' && T[0].status === 'open', 'request saved as the user\'s own ticket with the Payment ID (h39: no plan/amount — the admin sets it from Razorpay)');
  ok(await page.evaluate(() => __fsStore.users.u1.role === 'user' && __fsStore.users.u1.plan === 'free'), 'sending a request changes nothing on the account');
  ok(!(await page.evaluate(() => __fsWrites.some(w => /^users\//.test(w.path)))), 'the user\'s browser never writes to any account document');
  ok(/Waiting for approval/.test(await page.textContent('#subRoot')) && /pay_Nx3k9QwErT12Ab/.test(await page.textContent('#subRoot')), 'window switches to "Waiting for approval" with the Payment ID');
  await page.screenshot({ path: `${OUT}/after_2_waiting_for_approval.png` });
  await page.keyboard.press('Escape'); await settle(page);
  ok(await page.$('#subRoot') === null, 'Esc closes the window');
  await page.evaluate(() => { myTickets = []; openSubscribe(''); }); await page.waitForTimeout(500);
  ok(/Waiting for approval/.test(await page.textContent('#subRoot')), 'reopening reloads the pending request from the server');
  await page.evaluate(() => closeSubscribe());

  // second user pays, then reuses the first user's Payment ID
  await asUser(page, 'u2'); await page.evaluate(() => openSubscribe('')); await settle(page);
  await page.fill('#subPayId', 'pay_Mm8Yearly00001'); await page.click('#subSendBtn'); await page.waitForTimeout(500);
  await page.evaluate(() => closeSubscribe());
  // manual Support account: nothing to pay
  await asUser(page, 's1'); await page.evaluate(() => openSubscribe('')); await settle(page);
  ok(/already has full access/.test(await page.textContent('#subRoot')), 'manually-made Support account is not asked to pay');
  await page.evaluate(() => closeSubscribe());

  // ---------- admin ----------
  await asAdmin(page); await settle(page);
  ok(await page.textContent('[data-admin-tab="billing"] .tab-count') === '2', 'Subscriptions tab shows 2 waiting');
  ok((await page.$$('[data-sub-approve]')).length === 2, 'both requests listed with Approve');
  await page.screenshot({ path: `${OUT}/after_3_admin_requests.png` });
  await page.fill('[data-sub-recv]', '499'); await page.click('[data-sub-approve]'); await page.waitForTimeout(700);
  let u1 = await page.evaluate(() => __fsStore.users.u1);
  ok(u1.role === 'support' && u1.plan === 'paid' && u1.planExpiry === '2026-12-30', 'approve → Support, paid, 30 days from today');
  ok(u1.groupOwnerId === null && u1.previousGroupOwnerId === 'sup9' && u1.groupUserLimit === 5 && u1.groupName === "Ravi's team", 'owns a 5-seat group; previous group remembered');
  ok(u1.subscription && u1.subscription.source === 'razorpay' && u1.subscription.method === 'manual' && u1.subscription.lastPaymentId === 'pay_Nx3k9QwErT12Ab' && u1.subscription.upgradedRole === true && u1.subscription.approvedBy === 'ad', 'subscription record written (same shape as the server)');
  T = await tickets(page); const t1 = T.find(t => t.userId === 'u1');
  ok(t1.status === 'resolved' && t1.approved && t1.validUntil === '2026-12-30' && t1.seenByUser === false && /Support administrator/.test(t1.adminNote), 'ticket resolved with a note the user will be notified of');
  ok(await page.evaluate(() => Object.values(__fsStore.auditLog || {}).some(a => /Approved Pro Monthly for Ravi Kumar/.test(JSON.stringify(a)))), 'approval recorded in the Audit Log');
  ok(await page.textContent('[data-admin-tab="billing"] .tab-count') === '1', 'tab count drops to 1');

  // a third request reusing an approved Payment ID
  await page.evaluate(() => { __fsStore.supportTickets.t_dup = { id:'t_dup', userId:'u2', userName:'Meena S', type:'subscription_payment', plan:'monthly', amount:499, days:30, paymentId:'pay_Nx3k9QwErT12Ab', status:'open', createdAt:'2026-11-30T12:00:00Z' }; });
  await asAdmin(page); await settle(page);
  ok(await page.isDisabled('[data-sub-approve="t_dup"]') && /Already approved for Ravi Kumar/.test(await page.textContent('#subRequestsTable')), 'a reused Payment ID is flagged and cannot be approved');
  ok(await page.evaluate(() => subApproveRequest('t_dup', '')) === false, 'and the approve function refuses it too');
  await page.fill('[data-sub-note="t_dup"]', 'This Payment ID belongs to another account.'); await page.click('[data-sub-reject="t_dup"]'); await page.waitForTimeout(500);
  const tdup = await page.evaluate(() => __fsStore.supportTickets.t_dup);
  ok(tdup.status === 'closed' && tdup.rejected && tdup.adminNote === 'This Payment ID belongs to another account.' && await page.evaluate(() => __fsStore.users.u2.role === 'user'), 'reject → closed with the admin\'s note, account unchanged');

  // approve Meena's real yearly request
  await asAdmin(page); await settle(page);
  const mid = (await tickets(page)).find(t => t.paymentId === 'pay_Mm8Yearly00001').id;
  await page.fill(`[data-sub-recv="${mid}"]`, '4999'); await page.click(`[data-sub-approve="${mid}"]`); await page.waitForTimeout(600);
  ok(await page.evaluate(() => __fsStore.users.u2.planExpiry === '2027-11-30' && __fsStore.users.u2.role === 'support'), 'second approval (yearly) → 365 days');
  await asAdmin(page); await settle(page);
  ok(/No payments waiting/.test(await page.textContent('#subRequestsPanel')) && (await page.$$('#subApprovedTable tr')).length === 3, 'queue empty; Approved payments lists both');
  await page.screenshot({ path: `${OUT}/after_4_admin_approved.png` });

  // user sees rejection note, then renewal by an existing Pro adds to the end date
  await asUser(page, 'u2'); await page.evaluate(() => openSubscribe('')); await page.waitForTimeout(500);
  ok(/Pro is active/.test(await page.textContent('#subRoot')), 'approved user sees Pro active');
  await page.evaluate(() => closeSubscribe());
  await page.evaluate(() => { __fsStore.supportTickets.t_ren = { id:'t_ren', userId:'u1', userName:'Ravi Kumar', type:'subscription_payment', plan:'yearly', amount:4999, days:365, paymentId:'pay_Renew0000001', status:'open', createdAt:'2026-12-20T09:00:00Z' }; });
  await asAdmin(page); await page.evaluate(() => subApproveRequest('t_ren', '', 4999));
  u1 = await page.evaluate(() => __fsStore.users.u1);
  ok(u1.planExpiry === '2027-12-30' && u1.role === 'support' && u1.subscription.since === (await page.evaluate(() => __fsStore.users.u1.subscription.since)) && u1.subscription.upgradedRole === true, 'renewal adds 365 days to the current end date');
  ok(await page.evaluate(() => subApproveRequest('t_ren', '')) === false, 'an approved request cannot be applied twice');
  // half-finished approval retry: account already has this payment → no second extension
  await page.evaluate(() => { __fsStore.supportTickets.t_half = { id:'t_half', userId:'u1', userName:'Ravi Kumar', type:'subscription_payment', plan:'yearly', amount:4999, days:365, paymentId:'pay_Renew0000001', status:'open', createdAt:'2026-12-21T09:00:00Z' }; });
  await asAdmin(page); await page.evaluate(() => { const t = supportTickets.find(x=>x.id==='t_ren'); t.approved = false; });
  await page.evaluate(() => subApproveRequest('t_half', '', 4999));
  ok(await page.evaluate(() => __fsStore.users.u1.planExpiry === '2027-12-30'), 'retrying an approval never extends twice');

  // expiry (no daily server job in manual mode)
  await page.evaluate(() => { __fsStore.users.u2.planExpiry = '2026-12-30'; window.__subToday = '2027-01-06'; });
  await asAdmin(page); await settle(page);
  ok(await page.$('#subEndAllBtn') === null, 'within grace: nothing to end');
  await page.evaluate(() => { window.__subToday = '2027-01-07'; }); await asAdmin(page); await settle(page);
  ok(/End access for 1 overdue/.test(await page.textContent('#subEndAllBtn')) && !!await page.$('[data-sub-end="u2"]'), 'after grace: overdue account offered End access');
  await page.screenshot({ path: `${OUT}/after_5_admin_overdue.png` });
  await page.click('[data-sub-end="u2"]'); await page.waitForTimeout(500);
  const u2 = await page.evaluate(() => __fsStore.users.u2);
  ok(u2.role === 'user' && u2.plan === 'free' && u2.subscription.status === 'expired', 'End access → back to a free user');
  ok(await page.evaluate(() => subComputeExpiry({ role:'support', plan:'paid', planExpiry:'2026-01-01' }, new Date().toISOString(), 7)) === null, 'manually granted plans are never ended');
  ok(await page.evaluate(() => !('role' in subComputeUpgrade({ role:'admin', plan:'free' }, 'monthly', 30, { paymentId:'p', orderId:'o', amount:499 }, new Date().toISOString(), 5))), 'an Administrator is never turned into Support');
  await page.evaluate(() => { window.__subToday = '2026-11-30'; });

  // settings form
  await asAdmin(page); await settle(page);
  await page.fill('#subMonthlyLink', 'rzp.io/no-https'); await page.click('#subSaveBtn'); await settle(page);
  ok(await page.evaluate(() => __fsStore.settings.subscription.payLinks.monthly === 'https://rzp.io/rzp/rbMonthly'), 'a link without https:// is refused');
  await page.fill('#subMonthlyLink', 'https://rzp.io/rzp/newMonthly'); await page.selectOption('#subMode', 'auto'); await page.click('#subSaveBtn'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => __fsStore.settings.subscription.mode === 'auto' && __fsStore.settings.subscription.payLinks.monthly === 'https://rzp.io/rzp/newMonthly'), 'mode and links saved');
  ok(!!await page.$('#subLoadPayments') && /payment\.authorized/.test(await page.textContent('.sub-setup')), 'automatic mode shows the server payments list and updated webhook events');
  await asUser(page, 'u2'); await page.evaluate(() => openSubscribe('')); await settle(page);
  ok(!!await page.$('#subPayBtn') && !await page.$('#subPayLink'), 'automatic mode keeps the original Razorpay checkout');
  await page.evaluate(() => closeSubscribe());
  await asAdmin(page); await page.selectOption('#subMode', 'manual'); await page.click('#subSaveBtn'); await page.waitForTimeout(300);
  await page.evaluate(() => { __fsStore.settings.subscription.payLinks = { monthly:'', yearly:'' }; });
  await asUser(page, 'u2'); await page.evaluate(() => openSubscribe('')); await settle(page);
  ok(/payment page isn't set up yet/.test(await page.textContent('#subRoot')) && !await page.$('#subPayLink'), 'no link set → clear message, no dead button');
  await page.evaluate(() => closeSubscribe());
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();

  // phone + dark
  {
    const h = await boot(AFTER, { viewport: { width: 390, height: 844 } });
    await asUser(h.page, 'u1'); await h.page.evaluate(() => openSubscribe('')); await settle(h.page);
    const box = await h.page.evaluate(() => { const r = document.querySelector('.sub-card').getBoundingClientRect(); return [r.left, r.right, document.documentElement.scrollWidth]; });
    ok(box[0] >= 0 && box[1] <= 390 && box[2] <= 390, 'phone: window fits the screen width');
    await h.page.evaluate(() => document.querySelector('.sub-steps').scrollIntoView());
    await h.page.screenshot({ path: `${OUT}/after_6_phone.png` });
    await h.browser.close();
    const d = await boot(AFTER, { dark: true });
    await d.page.evaluate(() => { try { if (typeof darkMode !== 'undefined' && !darkMode) toggleTheme(); } catch (e) {} });
    await asUser(d.page, 'u1'); await d.page.evaluate(() => openSubscribe('')); await settle(d.page);
    await d.page.screenshot({ path: `${OUT}/after_7_dark.png` });
    await d.browser.close();
  }
  console.log(`h29 manual approval: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
