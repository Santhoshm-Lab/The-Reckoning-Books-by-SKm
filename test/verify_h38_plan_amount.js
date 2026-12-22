// h38 — paying ₹299 (Monthly) but sending the Payment ID as Yearly must never give a year of Pro.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h37.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out38';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const SEED = {
  users: {
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi@example.com', role:'user', plan:'free' },
    u2: { id:'u2', name:'Meena S', username:'meena', role:'user', plan:'free' },
    ad: { id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'lifetime' },
  },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, supportSeats:5, graceDays:1, payLinks:{ monthly:'https://rzp.io/rzp/m', yearly:'https://rzp.io/rzp/y' } } },
  supportTickets: {},
};
async function boot(file) { const h = await open(file); await h.page.evaluate((s) => { for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; window.__subToday = '2026-12-02'; window.open = () => null; }, JSON.stringify(SEED)); return h; }
const asUser = (page, uid) => page.evaluate(async (uid) => { const d = __fsStore.users[uid]; currentUser = { ...JSON.parse(JSON.stringify(d)), isAdmin: d.role !== 'user' }; subProfileLoadedFor = ''; modal = null; myTickets = []; await loadSubscriptionSettings(); screen = 'gateway'; renderGateway(); }, uid);
const asAdmin = (page) => page.evaluate(async () => { const d = __fsStore.users.ad; currentUser = { ...JSON.parse(JSON.stringify(d)), isAdmin: true }; subUi = null; subRender(); users = Object.values(JSON.parse(JSON.stringify(__fsStore.users))); await loadSubscriptionSettings(); await refreshSupportTickets(); screen = 'gateway'; modal = 'adminPanel'; adminTab = 'billing'; renderGateway(); });
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const ticketOf = (page, uid) => page.evaluate((uid) => Object.values(__fsStore.supportTickets).find(t => t.userId === uid), uid);

(async () => {
  // ---------- before: the trick works ----------
  {
    const { browser, page } = await boot(BEFORE);
    await asUser(page, 'u1'); await page.evaluate(() => openSubscribe('')); await wait(page);
    await page.click('[data-sub-plan="monthly"]'); await page.click('#subPayLink'); await wait(page);
    await page.click('[data-sub-plan="yearly"]'); await wait(page, 200);
    await page.fill('#subPayId', 'pay_Monthly0000001'); await page.click('#subSendBtn'); await wait(page, 600);
    await asAdmin(page); await wait(page);
    await page.screenshot({ path: `${OUT}/before_1_admin_request.png` });
    await page.click('[data-sub-approve]'); await wait(page, 700);
    const u = await page.evaluate(() => __fsStore.users.u1);
    ok(u.planExpiry === '2027-12-02', `before (bug reproduced): a ₹299 Payment ID sent as Yearly gave Pro until ${u.planExpiry}`);
    await browser.close();
  }
  const { browser, page, errors } = await boot(AFTER);
  // ---------- user side: the plan whose payment page was opened is what gets sent ----------
  await asUser(page, 'u1'); await page.evaluate(() => openSubscribe('')); await wait(page);
  await page.click('[data-sub-plan="monthly"]'); await wait(page, 150);
  await page.click('#subPayLink'); await wait(page, 300);
  await page.click('[data-sub-plan="yearly"]'); await wait(page, 200);
  ok(!await page.$('[data-sub-paidfor]'), 'user: no plan to pick when sending the Payment ID (h39)');
  await page.screenshot({ path: `${OUT}/after_1_user_plan_paid_for.png` });
  await page.fill('#subPayId', 'pay_Monthly0000001'); await page.click('#subSendBtn'); await wait(page, 600);
  ok(!('plan' in (await ticketOf(page, 'u1'))), 'request carries no plan');
  // user deliberately claims Yearly anyway (chip, or a tampered request)
  await asUser(page, 'u2'); await page.evaluate(() => openSubscribe('')); await wait(page);
  await page.fill('#subPayId', 'pay_Cheat000000001'); await page.click('#subSendBtn'); await wait(page, 600);
  await page.evaluate(() => { const t = Object.values(__fsStore.supportTickets).find(x => x.userId === 'u2'); t.plan = 'yearly'; t.amount = 1999; t.days = 1830; });
  // ---------- admin ----------
  await asAdmin(page); await wait(page);
  ok(/Received in Razorpay/.test(await page.textContent('#subRequestsTable')) && (await page.$$('[data-sub-recv]')).length === 2, 'admin: each request has a "Received in Razorpay" amount box');
  ok(/plan is set only from that amount/.test(await page.textContent('#subRequestsPanel')), 'admin: instructions say the plan comes from the amount');
  await page.screenshot({ path: `${OUT}/after_2_admin_requests.png` });
  const t2 = (await ticketOf(page, 'u2')).id;
  await page.click(`[data-sub-approve="${t2}"]`); await wait(page, 500);
  ok(await page.evaluate(() => __fsStore.users.u2.role === 'user' && __fsStore.users.u2.plan === 'free') && /Type the amount Razorpay shows/.test(await page.textContent('body')), 'Approve without an amount is refused');
  await asAdmin(page); await page.fill(`[data-sub-recv="${t2}"]`, '500'); await page.click(`[data-sub-approve="${t2}"]`); await wait(page, 500);
  ok(await page.evaluate(() => __fsStore.users.u2.plan === 'free') && /doesn’t match a plan price/.test(await page.textContent('body')), 'an amount that matches no plan is refused');
  await asAdmin(page); await page.fill(`[data-sub-recv="${t2}"]`, '299'); await page.click(`[data-sub-approve="${t2}"]`); await wait(page, 700);
  const u2 = await page.evaluate(() => __fsStore.users.u2), tk2 = await ticketOf(page, 'u2');
  ok(u2.planExpiry === '2027-01-01' && u2.subscription.plan === 'monthly' && u2.subscription.amount === 299, 'asked Yearly but ₹299 received → Monthly, 30 days (not a year, not the 1830 days in the request)');
  ok(tk2.planApplied === 'monthly' && tk2.planRequested === 'yearly' && tk2.amountReceived === 299 && /You selected Yearly, but the payment received was ₹299, so Pro Monthly/.test(tk2.adminNote), 'user is told why Monthly was applied');
  ok(await page.evaluate(() => Object.values(__fsStore.auditLog || {}).some(a => /₹299 received \(user had selected Yearly\)/.test(JSON.stringify(a)))), 'Audit Log records the amount and the change');
  const t1 = (await ticketOf(page, 'u1')).id;
  await asAdmin(page); await page.fill(`[data-sub-recv="${t1}"]`, '1999'); await page.click(`[data-sub-approve="${t1}"]`); await wait(page, 700);
  ok(await page.evaluate(() => __fsStore.users.u1.planExpiry === '2027-12-02'), 'if Razorpay really shows ₹1,999, Yearly is applied');
  await asAdmin(page); await wait(page);
  const appr = await page.textContent('#subApprovedTable');
  ok(/changed/.test(appr) && /₹299/.test(appr) && /₹1,999/.test(appr), 'Approved payments show the amount received and flag the changed plan');
  ok(/₹2,298/.test(await page.textContent('.sub-admin-stats')), '"Received (approved)" totals the real amounts (₹299 + ₹1,999)');
  await page.screenshot({ path: `${OUT}/after_3_admin_approved.png` });
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  console.log(`h38 plan follows the amount paid: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
