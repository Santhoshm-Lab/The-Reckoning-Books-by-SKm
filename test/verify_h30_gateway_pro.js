// h30 — Gateway "Get Pro" banner + top-bar pill; Administrator pop-up and badge for new payment requests.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h29.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out30';
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const SEED = {
  users: {
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi@example.com', role:'user', plan:'free' },
    u2: { id:'u2', name:'Meena S', username:'meena', role:'user', plan:'free' },
    p1: { id:'p1', name:'Pro Person', username:'pro', role:'support', plan:'paid', planExpiry:'2026-12-20', subscription:{ source:'razorpay', status:'active', plan:'monthly', lastPaymentId:'pay_x' } },
    ad: { id:'ad', name:'Santhosh (Admin)', username:'admin', role:'admin', plan:'free' },
  },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:2999, days:365 } }, supportSeats:5, graceDays:1, payLinks:{ monthly:'https://rzp.io/rzp/m', yearly:'https://rzp.io/rzp/y' } } },
  supportTickets: {},
};
async function boot(file, opts) {
  const h = await open(file, opts);
  await h.page.evaluate((seed) => { for (const [k, v] of Object.entries(JSON.parse(seed))) __fsStore[k] = v; window.__subToday = '2026-12-01'; try { localStorage.clear(); } catch (e) {} }, JSON.stringify(SEED));
  return h;
}
const login = (page, uid) => page.evaluate(async (uid) => {
  const d = __fsStore.users[uid]; currentUser = { ...JSON.parse(JSON.stringify(d)), isAdmin: d.role === 'admin' || d.role === 'support' };
  subProfileLoadedFor = ''; modal = null; subUi = null; try { subRender(); } catch (e) {}
  if (typeof subGwPrefetched !== 'undefined') { subGwPrefetched = ''; subBannerHidden = false; subAdminCheckedFor = ''; subAdminPending = null; document.getElementById('subAdminAlert')?.remove(); subAdminAlertOpen = false; }
  await loadSubscriptionSettings(); await subEnsureProfile(true); screen = 'gateway'; renderGateway();
}, uid);
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const text = async (page, sel) => (await page.$(sel)) ? (await page.textContent(sel)) : '';

(async () => {
  // ---------- before ----------
  {
    const { browser, page } = await boot(BEFORE);
    await login(page, 'u1'); await wait(page);
    await page.screenshot({ path: `${OUT}/before_1_gateway_user.png` });
    await page.evaluate(() => { __fsStore.supportTickets.t1 = { id:'t1', userId:'u1', userName:'Ravi Kumar', type:'subscription_payment', plan:'monthly', amount:299, paymentId:'pay_A1b2C3d4E5f6', status:'open', createdAt:'2026-12-01T05:00:00Z' }; });
    await login(page, 'ad'); await wait(page, 600);
    await page.screenshot({ path: `${OUT}/before_2_gateway_admin.png` });
    await browser.close();
  }
  const { browser, page, errors } = await boot(AFTER);
  // free user
  await login(page, 'u1'); await wait(page);
  ok(!!await page.$('.sub-gw') && /Unlock every feature/.test(await text(page, '.sub-gw')), 'free user: big Get Pro banner on the Gateway');
  ok(/₹299/.test(await text(page, '.sub-gw')) && /₹2,999\/year/.test(await text(page, '.sub-gw')) && /save 16%/.test(await text(page, '.sub-gw')), 'banner shows the live prices and saving');
  ok(/Get Pro/.test(await text(page, '.fx-gw-top .sub-top-pill')), 'gold Get Pro pill in the Gateway top bar');
  await page.screenshot({ path: `${OUT}/after_1_gateway_user.png` });
  await page.click('#subGwGetPro'); await wait(page);
  ok(!!await page.$('#subRoot .sub-card') && !!await page.$('#subPayLink'), 'Get Pro opens the Pro window straight from the Gateway');
  await page.keyboard.press('Escape'); await wait(page, 200);
  await page.click('.fx-gw-top .sub-top-pill'); await wait(page);
  ok(!!await page.$('#subRoot .sub-card'), 'the top-bar pill opens it too');
  await page.keyboard.press('Escape'); await wait(page, 200);
  await page.click('#subGwLater'); await wait(page, 200);
  ok(!await page.$('.sub-gw') && !!await page.$('.fx-gw-top .sub-top-pill'), 'Later hides the banner for this session; the pill stays');
  // pending request
  await page.evaluate(() => { __fsStore.supportTickets.t1 = { id:'t1', userId:'u1', userName:'Ravi Kumar', type:'subscription_payment', plan:'monthly', amount:299, days:30, paymentId:'pay_A1b2C3d4E5f6', status:'open', createdAt:'2026-12-01T05:00:00Z' }; myTickets = []; });
  await login(page, 'u1'); await wait(page, 700);
  ok(/waiting for approval/i.test(await text(page, '.sub-gw')) && /pay_A1b2C3d4E5f6/.test(await text(page, '.sub-gw')), 'after sending a Payment ID the banner shows "waiting for approval"');
  await page.screenshot({ path: `${OUT}/after_2_gateway_pending.png` });
  // active Pro, disabled, admin, demo
  await login(page, 'p1'); await wait(page);
  ok(!await page.$('.sub-gw') && /Pro · 19 days/.test(await text(page, '.fx-gw-top .sub-top-pill')), 'active Pro: no banner, pill shows days left');
  await page.evaluate(() => { __fsStore.settings.subscription.enabled = false; });
  await login(page, 'u2'); await wait(page);
  ok(!await page.$('.sub-gw') && !await page.$('.sub-top-pill'), 'subscriptions switched off: nothing shown');
  await page.evaluate(() => { __fsStore.settings.subscription.enabled = true; });
  await page.evaluate(async () => { isDemoUser = true; await loadSubscriptionSettings(); renderGateway(); }); await wait(page);
  ok(!await page.$('.sub-gw') && !await page.$('.sub-top-pill'), 'demo session: nothing shown');
  await page.evaluate(() => { isDemoUser = false; });

  // ---------- Administrator ----------
  await page.evaluate(() => { __fsStore.supportTickets.t2 = { id:'t2', userId:'u2', userName:'Meena S', type:'subscription_payment', plan:'yearly', amount:2999, days:365, paymentId:'pay_Z9y8X7w6V5u4', status:'open', createdAt:'2026-12-01T06:00:00Z' }; __fsStore.supportTickets.t0 = { id:'t0', userId:'u2', userName:'Meena S', subject:'Help', type:'', status:'open' }; });
  await login(page, 'ad'); await wait(page, 700);
  ok(!await page.$('.sub-gw'), 'Administrator: no Get Pro banner');
  ok(!!await page.$('#subAdminAlert') && /2 payment requests waiting/.test(await text(page, '#subAdminAlert')) && /Ravi Kumar/.test(await text(page, '#subAdminAlert')) && /Meena S/.test(await text(page, '#subAdminAlert')), 'pop-up on opening the app: 2 requests with names');
  ok((await text(page, '.fx-gw-top .sub-top-pill.is-admin b')) === '2', 'badge in the top bar shows 2');
  await page.screenshot({ path: `${OUT}/after_3_gateway_admin_popup.png` });
  await page.click('#subAdminAlertLater'); await wait(page, 200);
  ok(!await page.$('#subAdminAlert') && !!await page.$('.sub-top-pill.is-admin'), 'Later closes the pop-up; the badge stays');
  await page.evaluate(() => subAdminCheck(true)); await wait(page, 400);
  ok(!await page.$('#subAdminAlert'), 'no repeat pop-up for requests already seen');
  await page.evaluate(() => { __fsStore.supportTickets.t3 = { id:'t3', userId:'u1', userName:'Ravi Kumar', type:'subscription_payment', plan:'yearly', amount:2999, days:365, paymentId:'pay_New000000001', status:'open', createdAt:'2026-12-01T07:00:00Z' }; });
  await page.evaluate(() => subAdminCheck(true)); await wait(page, 500);
  ok(/3 payment requests waiting/.test(await text(page, '#subAdminAlert')) && /1 new since you last looked/.test(await text(page, '#subAdminAlert')) && (await text(page, '.sub-top-pill.is-admin b')) === '3', 'a new request (5-minute check) pops up again, badge 3');
  ok(await page.evaluate(() => typeof subAdminPollTimer === 'number' || !!subAdminPollTimer), '5-minute check is running');
  await page.click('#subAdminAlertGo'); await wait(page, 700);
  ok(await page.evaluate(() => modal === 'adminPanel' && adminTab === 'billing') && (await page.$$('[data-sub-approve]')).length === 3, 'Review now opens Admin Panel → Subscriptions with the 3 requests');
  await page.fill('[data-sub-recv="t1"]', '299'); await page.click('[data-sub-approve="t1"]'); await wait(page, 700);
  await page.evaluate(() => { modal = null; renderGateway(); }); await wait(page, 300);
  ok((await text(page, '.fx-gw-top .sub-top-pill.is-admin b')) === '2', 'after approving one, the badge drops to 2');
  ok(await page.evaluate(() => /data-ux-admin-go="billing"/.test(subTopPillHtml())), 'the same badge is used in the in-company menu bar for the Administrator');
  await page.evaluate(() => { for (const id of ['t2','t3']) __fsStore.supportTickets[id].status = 'resolved'; subAdminCheck(true); }); await wait(page, 500);
  ok(!await page.$('.sub-top-pill.is-admin'), 'no waiting requests: badge disappears');
  ok(await page.evaluate(() => !__fsWrites.some(w => /^users\//.test(w.path) && w.path !== 'users/u1')), 'nothing here writes to any account (only the approval)');
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();

  // phone + dark
  {
    const h = await boot(AFTER, { viewport: { width: 390, height: 844 } });
    await login(h.page, 'u1'); await wait(h.page);
    const w = await h.page.evaluate(() => [document.documentElement.scrollWidth, document.querySelector('.sub-gw').getBoundingClientRect().right]);
    ok(w[0] <= 390 && w[1] <= 390, 'phone: banner fits, no sideways scroll');
    await h.page.evaluate(() => document.querySelector('.sub-gw').scrollIntoView({ block: 'center' }));
    await h.page.screenshot({ path: `${OUT}/after_4_phone.png` });
    await h.browser.close();
    const d = await boot(AFTER, { dark: true });
    await d.page.evaluate(() => { try { if (typeof darkMode !== 'undefined' && !darkMode) toggleTheme(); } catch (e) {} });
    await login(d.page, 'u1'); await wait(d.page);
    await d.page.screenshot({ path: `${OUT}/after_5_dark.png` });
    await d.page.evaluate(() => { __fsStore.supportTickets.t9 = { id:'t9', userId:'u2', userName:'Meena S', type:'subscription_payment', plan:'monthly', amount:299, paymentId:'pay_Dark00000001', status:'open', createdAt:'2026-12-01T08:00:00Z' }; });
    await login(d.page, 'ad'); await wait(d.page, 700);
    await d.page.screenshot({ path: `${OUT}/after_6_dark_admin_popup.png` });
    await d.browser.close();
  }
  console.log(`h30 gateway Pro + admin alert: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
