// h36 — clicking the email link finishes sign-up in the ORIGINAL tab; the link's tab just says "verified".
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h35.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out36';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const DRAFT = { name:'Asha R', username:'asha', mobile:'9876500001', email:'asha@example.com' };
const GOOD = 'Kite-Ledger-2047!';
// Tab A: the sign-up tab, waiting after "Verify Email" was clicked
async function signupTab(file) {
  const h = await open(file);
  await h.page.evaluate((d) => {
    localStorage.setItem('reckoningBooksBySKm:pendingSignupDraft', JSON.stringify({ ...d, sentAt: Date.now() }));
    authDraft = { ...d }; authMode = 'signup'; pendingVerifyEmail = d.email; verifyLinkAwaiting = true; screen = 'login'; renderLogin();
  }, DRAFT);
  return h;
}
// Tab B: the tab the email link opens, in the SAME browser
async function linkTab(ctx, opts) {
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript((o) => { window.__emailLink = true; if (o.fail) window.__emailLinkFail = o.fail; if (o.ping) window.__evlPingMs = o.ping; if (o.draft) localStorage.setItem('reckoningBooksBySKm:pendingSignupDraft', JSON.stringify({ ...o.draft, sentAt: Date.now() })); }, opts || {});
  await p.goto('http://rb.test/index.html?apiKey=x&oobCode=abc&mode=signIn&lang=en', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1800);
  return { p, errs };
}
const tabAState = page => page.evaluate(() => ({ pv: !!pendingVerifyUser, step: document.querySelector('.step-label')?.textContent || '', pw: !!document.getElementById('authConfirmPassword'), mode: authMode, err: authError, used: !!window.__elUser }));

(async () => {
  // ---------- before ----------
  {
    const A = await signupTab(BEFORE);
    const { p } = await linkTab(A.ctx);
    const a = await tabAState(A.page);
    ok(!a.pv && !a.pw, 'before: the sign-up tab never moves on (user must continue in the new tab)');
    await A.page.screenshot({ path: `${OUT}/before_1_signup_tab_after_link.png` });
    await p.screenshot({ path: `${OUT}/before_2_link_tab.png` });
    await A.browser.close();
  }
  // ---------- after: sign-up tab open and waiting ----------
  {
    const A = await signupTab(AFTER);
    await A.page.screenshot({ path: `${OUT}/after_0_signup_tab_waiting.png` });
    ok(/keep this tab open/.test(await A.page.textContent('body')), 'waiting screen tells the person to keep this tab open');
    const { p, errs } = await linkTab(A.ctx);
    const a = await tabAState(A.page);
    ok(a.pv && a.used && /Step 2 of 2/.test(a.step) && a.pw, 'sign-up tab moved on by itself to "Step 2 of 2 — Set a password"');
    ok(/Email verified/.test(await A.page.textContent('body')) && /Email verified/.test(await A.page.title()), 'sign-up tab shows "Email verified ✓" and flags its tab title');
    ok(await p.evaluate(() => !window.__elUser && screen === 'verifyDone'), 'the link tab did NOT use the link itself');
    ok(/Email verified/.test(await p.textContent('body')) && /Go back to your Reckoning Books tab/.test(await p.textContent('body')) && !!await p.$('#evlCloseBtn'), 'link tab: "Email verified — go back to your tab", with Close this tab');
    ok(await p.evaluate(() => !/oobCode/.test(location.href)), 'link removed from the link tab address bar');
    await A.page.screenshot({ path: `${OUT}/after_1_signup_tab_moved_on.png` });
    await p.screenshot({ path: `${OUT}/after_2_link_tab.png` });
    // finish in tab A
    await A.page.fill('#authPassword', GOOD); await A.page.fill('#authConfirmPassword', GOOD);
    await A.page.click('#authSubmitBtn'); await A.page.waitForTimeout(1200);
    ok(await A.page.evaluate(() => screen === 'gateway' && !!__fsStore.users.e1 && __fsStore.usernames.asha.email === 'asha@example.com'), 'password set in the original tab → account created → Gateway');
    ok(A.errors.length === 0 && errs.length === 0, 'no script errors: ' + A.errors.concat(errs).join(' | '));
    await A.browser.close();
  }
  // ---------- no sign-up tab (other device, or tab closed): link tab finishes itself, as before ----------
  {
    const h = await open(AFTER, { query:'?apiKey=x&oobCode=abc&mode=signIn', initScript: (d) => { window.__emailLink = true; window.__evlPingMs = 400; localStorage.setItem('reckoningBooksBySKm:pendingSignupDraft', JSON.stringify({ ...d, sentAt: Date.now() })); }, initArg: DRAFT });
    await h.page.waitForTimeout(1200);
    const a = await tabAState(h.page);
    ok(a.pv && a.pw && a.used, 'no waiting tab: the link tab goes to "Set a password" itself');
    await h.browser.close();
  }
  // ---------- a tab is open but NOT waiting (e.g. already logged in elsewhere) ----------
  {
    const A = await open(AFTER);
    await A.page.evaluate(() => { currentUser = { id:'zz', name:'Z', role:'user', plan:'free' }; screen = 'gateway'; renderGateway(); });
    const { p } = await linkTab(A.ctx, { ping: 400, draft: DRAFT });
    ok(await p.evaluate(() => !!pendingVerifyUser && !!window.__elUser), 'only a tab waiting for verification answers; otherwise the link tab carries on');
    ok(await A.page.evaluate(() => screen === 'gateway' && !pendingVerifyUser), 'the unrelated tab is left alone');
    await A.browser.close();
  }
  // ---------- expired link: the waiting tab shows the error; link tab carries on and shows it too ----------
  {
    const A = await signupTab(AFTER);
    await A.page.evaluate(() => { window.__emailLinkFail = 'auth/invalid-action-code'; });
    const { p } = await linkTab(A.ctx, { fail: 'auth/invalid-action-code' });
    ok(await A.page.evaluate(() => !pendingVerifyUser && !!verifyLinkError) && /expired|used|invalid/i.test(await p.textContent('body')), 'expired link: both tabs explain it, nothing created');
    await A.browser.close();
  }
  // ---------- email already finished sign-up ----------
  {
    const A = await signupTab(AFTER);
    await A.page.evaluate(() => { __fsStore.users = { e1: { id:'e1', username:'asha', role:'user' } }; });
    const { p } = await linkTab(A.ctx);
    ok(await A.page.evaluate(() => authMode === 'login' && /already registered/.test(authError)) && /already has an account/.test(await p.textContent('body')), 'already registered: sign-up tab switches to Log In; link tab says so');
    await A.browser.close();
  }
  // phone
  {
    const A = await signupTab(AFTER);
    const p = await A.ctx.newPage(); await p.setViewportSize({ width: 390, height: 844 });
    await p.addInitScript(() => { window.__emailLink = true; });
    await p.goto('http://rb.test/index.html?apiKey=x&oobCode=abc&mode=signIn', { waitUntil:'domcontentloaded' }); await p.waitForTimeout(1800);
    ok(await p.evaluate(() => document.documentElement.scrollWidth) <= 390, 'phone: link tab card fits');
    await p.screenshot({ path: `${OUT}/after_3_link_tab_phone.png` });
    await A.browser.close();
  }
  console.log(`h36 verify hand-off: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
