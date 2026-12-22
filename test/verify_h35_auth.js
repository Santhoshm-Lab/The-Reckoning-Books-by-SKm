// h35 — email-verification link lands on "Set a password"; Google sign-up for an email that already has an account.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h34.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out35';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const GOOD = 'Kite-Ledger-2047!';
const linkInit = ({ draft, fail }) => {
  window.__emailLink = true; if (fail) window.__emailLinkFail = fail;
  try { localStorage.clear(); if (draft) localStorage.setItem('reckoningBooksBySKm:pendingSignupDraft', JSON.stringify({ ...draft, sentAt: Date.now() })); } catch (e) {}
};
const DRAFT = { name:'Asha R', username:'asha', mobile:'9876500001', email:'asha@example.com' };
const openLink = (file, arg, seed) => open(file, { query:'?apiKey=x&oobCode=abc&mode=signIn&lang=en', initScript: linkInit, initArg: arg }).then(async h => { if (seed) await h.page.evaluate(s => { for (const [k, v] of Object.entries(s)) __fsStore[k] = v; }, seed); await h.page.waitForTimeout(900); return h; });
const text = async (page, sel) => (await page.$(sel)) ? (await page.textContent(sel)) : '';

(async () => {
  // ---------- before: the link is processed but the screen is never redrawn ----------
  {
    const h = await openLink(BEFORE, { draft: DRAFT });
    ok(await h.page.evaluate(() => !!pendingVerifyUser) && !await h.page.$('#authConfirmPassword'), 'before (bug reproduced): link verified, but the screen still shows Log In');
    await h.page.screenshot({ path: `${OUT}/before_1_after_clicking_email_link.png` });
    await h.browser.close();
  }
  // ---------- after ----------
  {
    const { browser, page, errors } = await openLink(AFTER, { draft: DRAFT });
    ok(/Step 2 of 2/.test(await text(page, '.step-label')) && /Set a password/.test(await text(page, '.step-label')), 'after: link lands on "Step 2 of 2 — Set a password"');
    ok(!!await page.$('#authPassword') && !!await page.$('#authConfirmPassword'), 'password + confirm boxes shown');
    await page.screenshot({ path: `${OUT}/after_1_after_clicking_email_link.png` });
    await page.fill('#authPassword', GOOD); await page.fill('#authConfirmPassword', GOOD);
    await page.click('#authSubmitBtn'); await page.waitForTimeout(1200);
    const r = await page.evaluate(() => ({ pw: window.__pwSet, user: __fsStore.users && __fsStore.users.e1, un: __fsStore.usernames && __fsStore.usernames.asha, screen }));
    ok(r.pw === GOOD && r.user && r.user.username === 'asha' && r.user.email === 'asha@example.com' && r.user.role === 'user' && r.un && r.un.email === 'asha@example.com' && r.screen === 'gateway', 'finishing step 2 creates the account and opens the Gateway');
    ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
    await browser.close();
  }
  {
    const { browser, page } = await openLink(AFTER, { draft: DRAFT, fail: 'auth/invalid-action-code' });
    const body = await page.textContent('body');
    ok(/expired|already been used|invalid/i.test(body) && await page.evaluate(() => verifyLinkAwaiting === true && authMode === 'signup'), 'expired / used link: message shown with the option to resend');
    await page.screenshot({ path: `${OUT}/after_2_expired_link.png` });
    await browser.close();
  }
  {
    const h = await open(AFTER, { query:'?apiKey=x&oobCode=abc&mode=signIn', initScript: linkInit, initArg: { draft: DRAFT } });
    await h.browser.close();
    const { browser, page } = await open(AFTER, { query:'?apiKey=x&oobCode=abc&mode=signIn', initScript: () => {
      window.__emailLink = true; try { localStorage.clear(); localStorage.setItem('reckoningBooksBySKm:pendingSignupDraft', JSON.stringify({ name:'Asha R', username:'asha', mobile:'9876500001', email:'asha@example.com', sentAt: Date.now() })); } catch (e) {}
      // the account already finished sign-up earlier: seed its profile before the app looks it up
      const iv = setInterval(() => { if (window.__fsStore) { window.__fsStore.users = { e1: { id:'e1', username:'asha', role:'user' } }; clearInterval(iv); } }, 1);
    } });
    await page.waitForTimeout(900);
    ok(/already registered to a completed account/.test(await page.textContent('body')) && await page.evaluate(() => authMode === 'login'), 'link for an already-finished account: shows Log In with a clear message');
    await browser.close();
  }
  // ---------- Google sign-up for an email that already has a username/password account ----------
  {
    const { browser, page, errors } = await open(AFTER);
    await page.evaluate(() => {
      __fsStore.usernames = {}; __fsStore.users = {}; window.__deletedG = false;
      googleAuthUser = { uid:'g9', email:'asha@example.com', providerData:[{ providerId:'google.com', email:'asha@example.com' }],
        async linkWithCredential(){ throw Object.assign(new Error('x'), { code:'auth/email-already-in-use' }); }, async delete(){ window.__deletedG = true; } };
      googleDraft = { name:'Asha R', username:'', mobile:'', email:'asha@example.com' }; screen = 'login'; renderLogin();
    });
    await page.fill('#googleUsername', 'asha2'); await page.fill('#googleMobile', '9876500002');
    await page.fill('#googlePassword', GOOD); await page.fill('#googlePassword2', GOOD);
    await page.click('#googleCompleteBtn'); await page.waitForTimeout(700);
    const g = await page.evaluate(() => ({ del: window.__deletedG, gau: googleAuthUser, mode: authMode, users: Object.keys(__fsStore.users), un: Object.keys(__fsStore.usernames) }));
    ok(g.del && g.gau === null && g.mode === 'login' && g.users.length === 0 && g.un.length === 0, 'existing email: empty Google account removed, no duplicate created, back to Log In');
    ok(/already have a Reckoning Books account with this email/.test(await page.textContent('body')) && !!await page.$('#authUsername'), 'clear message on the Log In form');
    await page.screenshot({ path: `${OUT}/after_3_google_existing_email.png` });
    ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
    await browser.close();
  }
  console.log(`h35 sign-up fixes: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
