// h40 — a signed-in Support user loses Support the moment the Administrator sets the plan to Free (no sign-out needed).
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h39.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out40';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const SEED = {
  users: {
    pro: { id:'pro', name:'Priya Pro', username:'priya', role:'support', plan:'paid', planExpiry:'2027-01-01', groupName:"Priya's team", groupUserLimit:5, subscription:{ source:'razorpay', status:'active', plan:'monthly', upgradedRole:true } },
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', role:'user', plan:'free' },
    ad: { id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'lifetime' },
  },
  companies: { cp: { id:'cp', name:'Priya Traders', ownerId:'pro', groupId:'pro' } },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, graceDays:1, payLinks:{ monthly:'https://rzp.io/rzp/m', yearly:'https://rzp.io/rzp/y' } } },
};
async function boot(file) { const h = await open(file); await h.page.evaluate((s) => { for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; window.__subToday = '2026-12-02'; }, JSON.stringify(SEED)); return h; }
const login = (page, uid) => page.evaluate(async (uid) => { const d = JSON.parse(JSON.stringify(__fsStore.users[uid])); currentUser = { ...d, isAdmin: d.role !== 'user' }; subProfileLoadedFor = ''; modal = null; await loadFeatureFlags(); screen = 'gateway'; renderGateway(); }, uid);
const adminSetsFree = (page, uid) => page.evaluate((uid) => { Object.assign(__fsStore.users[uid], { plan:'free', planExpiry:null, role:'user', subscription:{ ...__fsStore.users[uid].subscription, status:'expired' } }); }, uid);
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const st = (page) => page.evaluate(() => ({ role: currentUser.role, isAdmin: currentUser.isAdmin, card: !!document.querySelector('.ux-admin-card'), groupModal: modal === 'groupAdmin', rpt: typeof isFeatureGated === 'function' ? isFeatureGated('rptAi') : null, roc: isTabGated('roc') }));

(async () => {
  // ---------- before ----------
  {
    const { browser, page } = await boot(BEFORE);
    await login(page, 'pro'); await wait(page);
    await adminSetsFree(page, 'pro'); await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await wait(page, 1500);
    const s = await st(page);
    ok(s.role === 'support' && s.card, 'before (bug reproduced): plan set to Free, but the open session is still a Group admin');
    await page.screenshot({ path: `${OUT}/before_1_still_group_admin.png` });
    await browser.close();
  }
  const { browser, page, errors } = await boot(AFTER);
  // ---------- on the Gateway ----------
  await login(page, 'pro'); await wait(page);
  ok((await st(page)).card, 'Pro Support user starts with Group admin');
  await page.evaluate(() => rbAccountSync(true)); await wait(page);
  ok((await st(page)).role === 'support', 'no change → nothing happens');
  await adminSetsFree(page, 'pro');
  await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); await wait(page, 700);
  let s = await st(page);
  ok(s.role === 'user' && !s.isAdmin && !s.card && s.rpt === true && s.roc === true, 'within seconds: no Group admin, Pro features locked, ROC locked');
  ok(/no longer a Support administrator/.test(await page.textContent('body')), 'user is told why');
  ok(!!await page.$('.sub-gw') || !!await page.$('.sub-top-pill'), 'offered Get Pro again');
  await page.screenshot({ path: `${OUT}/after_1_now_normal_user.png` });
  // ---------- inside a company with Group Admin open ----------
  await page.evaluate((s) => { __fsStore.users = JSON.parse(s).users; }, JSON.stringify(SEED));
  await login(page, 'pro');
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.cp))); document.querySelectorAll('button').forEach(b => { if (/^Skip tour$/.test(b.textContent.trim())) b.click(); }); });
  await page.evaluate(async () => { try { await uxOpenAdmin('overview'); } catch (e) {} }); await wait(page, 500);
  ok(await page.evaluate(() => modal === 'groupAdmin'), 'Group Admin panel open');
  await adminSetsFree(page, 'pro'); await page.evaluate(() => rbAccountSync(true)); await wait(page, 600);
  s = await st(page);
  ok(!s.groupModal && s.role === 'user', 'Group Admin panel closes; now a normal user');
  // ---------- Pro runs out while signed in (end date + grace passed) ----------
  await page.evaluate((s) => { __fsStore.users = JSON.parse(s).users; }, JSON.stringify(SEED));
  await login(page, 'pro'); await page.evaluate(() => { __fsStore.users.pro.planExpiry = '2026-11-25'; }); await page.evaluate(() => rbAccountSync(true)); await wait(page);
  ok((await st(page)).role === 'user', 'Pro ran out while signed in → normal user straight away');
  // ---------- approval arrives while signed in ----------
  await login(page, 'u1'); await page.evaluate(() => { Object.assign(__fsStore.users.u1, { role:'support', plan:'paid', planExpiry:'2027-01-02', subscription:{ source:'razorpay', status:'active', plan:'monthly' } }); });
  await page.evaluate(() => rbAccountSync(true)); await wait(page);
  s = await st(page);
  ok(s.role === 'support' && s.isAdmin && s.rpt === false, 'approved while signed in → becomes Support with everything unlocked, no sign-out needed');
  // ---------- the Administrator's own session is never touched ----------
  await login(page, 'ad'); await page.evaluate(() => { __fsStore.users.ad.role = 'user'; }); await page.evaluate(() => rbAccountSync(true)); await wait(page);
  ok(await page.evaluate(() => currentUser.role === 'admin'), 'Administrator session unaffected');
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  console.log(`h40 live account sync: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
