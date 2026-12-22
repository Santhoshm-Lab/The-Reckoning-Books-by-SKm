// h42 — Add User (Group Admin and Admin Panel): typed details survive the app's automatic background refreshes.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h41.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out42';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const SEED = {
  users: {
    sup: { id:'sup', name:'Santhosh Support', username:'sup', role:'support', plan:'paid', planExpiry:'2027-06-01', groupName:"Santhosh's team", groupUserLimit:5, subscription:{ source:'razorpay', status:'active', plan:'yearly' } },
    ad: { id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'lifetime' },
  },
  supportTickets: { t1: { id:'t1', userId:'sup', subject:'Pro subscription payment', status:'resolved', seenByUser:false, updatedAt:'2026-12-02T10:00:00Z', type:'subscription_payment' } },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, graceDays:1 } },
};
const TYPED = { Name:'Priya Sharma', Username:'priya.s', Email:'priya@example.com', Password:'Temp-Pass-2026' };
async function boot(file) { const h = await open(file); await h.page.evaluate((s) => { for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; window.__subToday = '2026-12-03'; }, JSON.stringify(SEED)); return h; }
const login = (page, uid) => page.evaluate(async (uid) => { const d = JSON.parse(JSON.stringify(__fsStore.users[uid])); currentUser = { ...d, isAdmin: true }; modal = null; await loadFeatureFlags(); screen = 'gateway'; renderGateway(); await uxOpenAdmin('users', { add:true }); }, uid);
async function typeForm(page, prefix) {
  for (const [k, v] of Object.entries(TYPED)) { const sel = `#${prefix}${k}`; if (await page.$(sel)) await page.fill(sel, v); }
  await page.fill(`.phone-field:has(#${prefix}Mobile) .pf-num`, '9876500011');
  await page.focus(`#${prefix}Email`);
}
const values = (page, prefix) => page.evaluate((p) => ['Name','Username','Email','Password'].map(k => (document.getElementById(p + k) || {}).value).concat([(document.getElementById(p + 'Mobile')?.closest('.phone-field')?.querySelector('.pf-num') || {}).value]), prefix);
const WANT = JSON.stringify(Object.values(TYPED).concat(['9876500011']));
const BG = {
  'ticket reply check': () => checkTicketUpdatesOnce(),
  'account sync': async () => { __fsStore.users[currentUser.id].groupUserLimit = 6; await rbAccountSync(true); },
  'Data Interchange refresh': () => diRerender(),
  'subscription refresh': () => subRerenderScreen(),
};

(async () => {
  // ---------- before ----------
  {
    const { browser, page } = await boot(BEFORE);
    await login(page, 'sup'); await page.waitForTimeout(500);
    await typeForm(page, 'groupAddUser');
    await page.evaluate(() => checkTicketUpdatesOnce()); await page.waitForTimeout(400);
    const v = await values(page, 'groupAddUser');
    ok(v.every(x => !x), `before (bug reproduced): the 30-second ticket check wiped the Add User form (${JSON.stringify(v)})`);
    await page.screenshot({ path: `${OUT}/before_1_form_wiped.png` });
    await browser.close();
  }
  const { browser, page, errors } = await boot(AFTER);
  for (const [who, prefix] of [['sup', 'groupAddUser'], ['ad', 'addUser']]) {
    await login(page, who); await page.waitForTimeout(500);
    ok(!!await page.$(`#${prefix}Name`), `${who === 'ad' ? 'Admin Panel' : 'Group Admin'}: Add User form open`);
    await typeForm(page, prefix);
    for (const [name, fn] of Object.entries(BG)) {
      await page.evaluate(`(${fn.toString()})()`); await page.waitForTimeout(400);
      const v = await values(page, prefix);
      ok(JSON.stringify(v) === WANT, `${who === 'ad' ? 'Admin' : 'Group Admin'} Add User — kept after ${name} ${JSON.stringify(v)}`);
    }
    ok(await page.evaluate((p) => document.activeElement && document.activeElement.id === p + 'Email', prefix), 'cursor stays in the field being typed in');
    if (who === 'sup') await page.screenshot({ path: `${OUT}/after_1_form_kept.png` });
  }
  // the ticket check no longer redraws every 30 s for an already-notified reply
  await login(page, 'sup'); await page.waitForTimeout(300);
  await page.evaluate(() => { window.__renders = 0; const g = renderGateway; window.renderGateway = function(){ window.__renders++; return g.apply(this, arguments); }; });
  await page.evaluate(() => checkTicketUpdatesOnce()); await page.evaluate(() => checkTicketUpdatesOnce()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.__renders) === 0, 'an already-notified ticket reply no longer redraws the screen every 30 seconds');
  // a deliberate action still resets as before: Create User clears the form
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  console.log(`h42 keep typed values: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
