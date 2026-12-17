// h100 — Google Play app: no Pro purchase inside the Android app (Pro upgrade, renewal and Razorpay screens hidden;
// Pro-only features say they are not in the current plan). The website in a normal browser is unchanged.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const SEED = {
  users: {
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', role:'user', plan:'free' },
    p1: { id:'p1', name:'Pro Person', username:'pro', role:'support', plan:'paid', planExpiry:'2026-12-05', subscription:{ source:'razorpay', status:'active', plan:'monthly', lastPaymentId:'pay_x' } },
  },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:2999, days:365 } }, supportSeats:5, graceDays:1 } },
  supportTickets: {},
};
const login = (page, uid) => page.evaluate(async (uid) => {
  const d = __fsStore.users[uid]; currentUser = { ...JSON.parse(JSON.stringify(d)), isAdmin: d.role === 'admin' || d.role === 'support' };
  subProfileLoadedFor = ''; modal = null; subUi = null; try { subRender(); } catch (e) {}
  if (typeof subGwPrefetched !== 'undefined') { subGwPrefetched = ''; subBannerHidden = false; }
  await loadSubscriptionSettings(); await subEnsureProfile(true); screen = 'gateway'; renderGateway();
}, uid);
const vis = (page, sel) => page.evaluate(sel => [...document.querySelectorAll(sel)].some(e => e.offsetParent !== null), sel);
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:412, height:880 } });
  await page.evaluate(seed => { for (const [k, v] of Object.entries(JSON.parse(seed))) __fsStore[k] = v; window.__subToday = '2026-12-01'; try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} }, JSON.stringify(SEED));
  ok(await page.evaluate(() => /^h1\d\d/.test(RB_BUILD) && typeof rbPlayApp==='function'), 'Build h100');

  // detection
  const det = await page.evaluate(() => { const mk = () => { const m = {}; return { setItem:(k, v) => { m[k] = v; }, getItem:k => m[k] ?? null }; };
    const a = mk(), b = mk(), c = mk();
    return { url:rbPlayDetect('?app=play', '', a), remembered:rbPlayDetect('', '', a), ref:rbPlayDetect('', 'android-app://app.web.reckoning_books.twa/', b), browser:rbPlayDetect('', 'https://www.google.com/', c), wa:rbPlayDetect('', 'android-app://com.whatsapp/', mk()), gm:rbPlayDetect('', 'android-app://com.google.android.gm/', mk()), twa:rbPlayDetect('?source=twa', '', mk()) }; });
  ok(det.url && det.remembered && det.ref && det.twa && !det.browser && !det.wa && !det.gm, 'Play app recognised by ?app=play, ?source=twa or the android-app:// referrer, and remembered for the app session; a normal browser, or a link opened from WhatsApp or Gmail, is not');
  ok(await page.evaluate(() => !rbPlayApp() && !document.documentElement.classList.contains('rb-play')), 'Normal browser: not the Play app');

  // website (browser): Pro can be bought as before
  await login(page, 'u1'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => subCanBuy()) && await vis(page, '.sub-gw') && await vis(page, '.sub-top-pill'), 'Website: Get Pro banner and pill shown to a free user');
  await page.evaluate(() => openSubscribe('')); await page.waitForTimeout(200);
  ok(await page.evaluate(() => !!subUi && !!document.querySelector('#subRoot .sub-plan')), 'Website: the Pro window with plans opens');
  await page.evaluate(() => closeSubscribe());

  // Play app
  await page.evaluate(() => { rbPlaySet(true); renderGateway(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => rbPlayApp() && document.documentElement.classList.contains('rb-play') && sessionStorage.getItem('rb_play_app')==='1'), 'Play app mode on');
  ok(await page.evaluate(() => !subCanBuy() && subGatewayBannerHtml()===''), 'Play app: nothing can be bought');
  ok(!(await vis(page, '.sub-gw')) && !(await vis(page, '.sub-top-pill:not(.is-on):not(.is-admin)')) && !(await vis(page, '[data-sub-open]:not(.sub-top-pill)')), 'Play app: no Get Pro banner, pill or upgrade buttons on screen');
  await page.evaluate(() => { document.querySelectorAll('script[src*="razorpay"]').forEach(s => s.remove()); try{ delete window.Razorpay; }catch(e){} openSubscribe('GST'); }); await page.waitForTimeout(300);
  const t1 = await page.evaluate(() => ({ ui:subUi, plans:!!document.querySelector('#subRoot .sub-plan'), rzp:!!document.querySelector('script[src*="checkout.razorpay.com"]'), toast:(document.querySelector('.toast, #toast, .rb-toast') || {}).textContent || document.body.innerText }));
  ok(t1.ui===null && !t1.plans && !t1.rzp && /Your plan: Free/.test(t1.toast), 'Play app: opening Pro shows only “Your plan: Free.” — no plans, prices or Razorpay checkout');
  const locked = await page.evaluate(() => paidFeatureLockedView('Inventory'));
  ok(/not included in this plan/.test(locked) && !/data-sub-open|Upgrade|₹|299|Razorpay|administrator/i.test(locked), 'Play app: a Pro-only screen says it is not in the current plan, with no upgrade button or price');
  ok(await page.evaluate(() => { const k = (PRO_FLAGS[0] || {}).key; if(!k) return true; const f = PRO_FLAGS[0].flag, keep = featureFlags[f]; featureFlags[f] = true; const blocked = proGate(k, 'Payroll'); featureFlags[f] = keep; return blocked===true && subUi===null; }), 'Play app: a gated feature is blocked without opening the Pro window');
  ok(await page.evaluate(() => { let got = ''; const o = toast; const inner = msg => { got = msg; }; toast = (orig => function(m){ return orig.apply(this, arguments); })(toast); toast('GST is a Paid-plan feature — contact the administrator to upgrade.'); const txt = (document.body.innerText || ''); toast = o; return /not included in this account’s current plan/.test(txt) && !/contact the administrator to upgrade/.test(txt.slice(-400)); }), 'Play app: older “contact the administrator to upgrade” notes read as a plain plan note');

  // a Pro member in the Play app sees status only
  await login(page, 'p1'); await page.waitForTimeout(300);
  const pro = await page.evaluate(() => ({ pill:!!document.querySelector('.sub-top-pill.is-on'), renew:subRenewHtml() }));
  ok(pro.renew==='' && !(await vis(page, '.sub-renew')), 'Play app: no renewal banner or Renew button for a Pro member');
  await page.evaluate(() => openSubscribe('')); await page.waitForTimeout(200);
  ok(await page.evaluate(() => subUi===null && /Your plan: Pro — \d+ days? left/.test(document.body.innerText)), 'Play app: Pro status shown as a note (days left), no payment screen');

  // back to the browser
  await page.evaluate(() => { rbPlaySet(false); }); await login(page, 'u1'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !rbPlayApp() && subCanBuy()) && await vis(page, '.sub-gw'), 'Leaving Play mode restores the website behaviour');

  const errs = clean(errors);
  ok(!errs.length, 'No page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(`h100 Play app: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
