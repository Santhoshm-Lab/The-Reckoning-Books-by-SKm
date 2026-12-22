// h39 — (1) Pro ending / plan set to Free → back to a normal user; (2) users no longer choose the plan when sending a Payment ID.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h38.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out39';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const sub = (o) => ({ source:'razorpay', status:'active', plan:'monthly', lastPaymentId:'pay_x', upgradedRole:true, ...o });
const SEED = () => ({
  users: {
    ended: { id:'ended', name:'Ended Pro', username:'ended', role:'support', plan:'paid', planExpiry:'2026-11-25', groupName:"Santhosh's team", subscription: sub({}) },
    grace: { id:'grace', name:'In Grace', username:'grace', role:'support', plan:'paid', planExpiry:'2026-12-01', subscription: sub({}) },
    freed: { id:'freed', name:'Set To Free', username:'freed', role:'support', plan:'free', planExpiry:null, subscription: sub({}) },
    wasSup: { id:'wasSup', name:'Support Then Pro', username:'wassup', role:'support', plan:'paid', planExpiry:'2026-11-20', subscription: sub({ upgradedRole:false }) },
    manual: { id:'manual', name:'Manual Support', username:'manual', role:'support', plan:'free' },
    paidSup: { id:'paidSup', name:'Paid Support', username:'paidsup', role:'support', plan:'paid', planExpiry:'2027-06-01' },
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', role:'user', plan:'free' },
    ad: { id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'lifetime' },
  },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, supportSeats:5, graceDays:1, payLinks:{ monthly:'https://rzp.io/rzp/m', yearly:'https://rzp.io/rzp/y' } } },
  supportTickets: {},
});
async function boot(file) { const h = await open(file); await h.page.evaluate((s) => { for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; window.__subToday = '2026-12-02'; window.open = () => null; }, JSON.stringify(SEED())); return h; }
const login = (page, uid) => page.evaluate(async (uid) => { const d = JSON.parse(JSON.stringify(__fsStore.users[uid])); currentUser = { ...d, isAdmin: d.role !== 'user' }; subProfileLoadedFor = ''; modal = null; subUi = null; try { subRender(); } catch (e) {} myTickets = []; if (typeof subAutoExpireAt !== 'undefined') subAutoExpireAt = 0; subAdminCheckedFor = ''; await loadSubscriptionSettings(); await subEnsureProfile(); screen = 'gateway'; renderGateway(); }, uid);
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const U = (page, id) => page.evaluate((id) => __fsStore.users[id], id);

(async () => {
  // ---------- before ----------
  {
    const { browser, page } = await boot(BEFORE);
    await login(page, 'freed'); await wait(page);
    ok(await page.evaluate(() => currentUser.role === 'support' && !!document.querySelector('.ux-admin-card')), 'before (bug reproduced): plan set to Free but still a Group admin');
    await page.screenshot({ path: `${OUT}/before_1_plan_free_still_group_admin.png` });
    await browser.close();
  }
  const { browser, page, errors } = await boot(AFTER);
  // ---------- (1a) the user's own app: acts as a normal user immediately ----------
  for (const [id, label] of [['freed', 'plan set to Free'], ['ended', 'end date + grace passed']]) {
    await login(page, id); await wait(page);
    const st = await page.evaluate(() => ({ role: currentUser.role, isAdmin: currentUser.isAdmin, card: !!document.querySelector('.ux-admin-card'), gated: isTabGated('gst') || true, ent: userEntitled('rptAi') }));
    ok(st.role === 'user' && !st.isAdmin && !st.card && !st.ent, `${label}: no Group admin, Pro features locked straight away`);
    ok(!!await page.$('.sub-gw') || !!await page.$('.sub-top-pill'), `${label}: offered Get Pro / Renew again`);
  }
  await login(page, 'freed'); await wait(page);
  await page.screenshot({ path: `${OUT}/after_1_plan_free_normal_user.png` });
  await login(page, 'grace'); await wait(page);
  ok(await page.evaluate(() => currentUser.role === 'support' && !!document.querySelector('.ux-admin-card')), 'within the grace day: still Support');
  await login(page, 'manual'); await wait(page);
  ok(await page.evaluate(() => currentUser.role === 'support'), 'Support made by the Administrator (no subscription) is never touched');
  // ---------- (1b) the Administrator's app saves it ----------
  await login(page, 'ad'); await wait(page, 900);
  const [e, g, f, w, m] = await Promise.all(['ended', 'grace', 'freed', 'wasSup', 'manual'].map(id => U(page, id)));
  ok(e.role === 'user' && e.plan === 'free' && e.subscription.status === 'expired', 'admin app: expired Pro → normal user, Free, saved');
  ok(f.role === 'user' && f.subscription.status === 'expired', 'admin app: plan already Free → normal user, saved');
  ok(w.role === 'user', 'Support-then-Pro account also becomes a normal user when Pro ends (as asked)');
  ok(g.role === 'support' && g.plan === 'paid', 'in grace: unchanged');
  ok(m.role === 'support', 'manual Support: unchanged');
  ok(await page.evaluate(() => Object.values(__fsStore.auditLog || {}).filter(a => /Pro ended automatically/.test(JSON.stringify(a))).length === 3), 'Audit Log has one entry per account ended');
  ok(await page.evaluate(() => __fsStore.users.ad.role === 'admin'), 'Administrator never changed');
  // ---------- (1c) Users tab: Paid → Free on a Support account ----------
  await page.evaluate(async () => { users = Object.values(JSON.parse(JSON.stringify(__fsStore.users))); modal = 'adminPanel'; adminTab = 'users'; editingPlanUserId = 'paidSup'; renderGateway(); });
  await wait(page, 500);
  await page.selectOption('[data-plan-select="paidSup"]', 'free'); await page.click('[data-save-plan="paidSup"]'); await wait(page, 600);
  const ps = await U(page, 'paidSup');
  ok(ps.plan === 'free' && ps.role === 'user', 'Users tab: Paid → Free on a Support account makes it a normal user');
  ok(/is now a normal user/.test(await page.textContent('body')), 'toast says so');
  await page.evaluate(async () => { editingPlanUserId = 'manual'; renderGateway(); }); await wait(page, 300);
  await page.selectOption('[data-plan-select="manual"]', 'free'); await page.click('[data-save-plan="manual"]'); await wait(page, 500);
  ok((await U(page, 'manual')).role === 'support', 'Free → Free on a manual Support account: role kept');
  // ---------- (2) no plan choice when sending the Payment ID ----------
  await login(page, 'u1'); await page.evaluate(() => openSubscribe('')); await wait(page);
  ok(!await page.$('[data-sub-paidfor]') && /₹299 = Monthly, ₹1,999 = Yearly/.test(await page.textContent('#subRoot')), 'user: no "Plan you paid for" buttons; told the plan follows the amount');
  await page.screenshot({ path: `${OUT}/after_2_user_no_plan_choice.png` });
  await page.click('[data-sub-plan="monthly"]'); await page.fill('#subPayId', 'pay_Monthly0000009'); await page.click('#subSendBtn'); await wait(page, 600);
  const t = await page.evaluate(() => Object.values(__fsStore.supportTickets).find(x => x.userId === 'u1'));
  ok(t && t.paymentId === 'pay_Monthly0000009' && !('plan' in t) && !('amount' in t) && !('days' in t), 'request carries only the Payment ID (no plan, amount or days)');
  await page.evaluate(() => { const x = Object.values(__fsStore.supportTickets).find(y => y.userId === 'u1'); x.plan = 'yearly'; x.days = 1830; });   // tampered request
  await login(page, 'ad'); await page.evaluate(async () => { users = Object.values(JSON.parse(JSON.stringify(__fsStore.users))); await refreshSupportTickets(); modal = 'adminPanel'; adminTab = 'billing'; renderGateway(); }); await wait(page, 500);
  ok(!/Asked for/.test(await page.textContent('#subRequestsTable')) && /Users don’t choose a plan/.test(await page.textContent('#subRequestsPanel')), 'admin: no "Asked for" column — only the Razorpay amount decides');
  await page.screenshot({ path: `${OUT}/after_3_admin_requests.png` });
  await page.fill(`[data-sub-recv="${t.id}"]`, '299'); await page.click(`[data-sub-approve="${t.id}"]`); await wait(page, 700);
  const u1 = await U(page, 'u1');
  ok(u1.role === 'support' && u1.planExpiry === '2027-01-01' && u1.subscription.plan === 'monthly', '₹299 received → Monthly 30 days, even with a tampered Yearly / 1830-day request');
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  console.log(`h39 Pro end + plan from amount: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
