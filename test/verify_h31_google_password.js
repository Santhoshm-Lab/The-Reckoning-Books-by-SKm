// h31 — Google accounts choose a password (sign-up) or add one later, so username + password login works next time.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h30.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out31';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const GOOD = 'Kite-Ledger-2047!';
async function boot(file, opts) {
  const h = await open(file, opts);
  await h.page.evaluate(() => { __fsStore.usernames = { taken: { email:'x@y.z', uid:'zz' } }; __fsStore.users = {}; window.__subToday = '2026-12-01'; try { localStorage.clear(); } catch (e) {} });
  return h;
}
// a fake Firebase user from a Google popup; behaviour of linkWithCredential set per test via window.__linkMode
const googleStep = (page) => page.evaluate(() => {
  window.__links = []; window.__reauth = 0;
  const u = { uid:'g1', email:'new.person@gmail.com', displayName:'New Person', providerData:[{ providerId:'google.com' }],
    async linkWithCredential(c){ const m = window.__linkMode; if (m === 'inuse') throw Object.assign(new Error('x'), { code:'auth/credential-already-in-use' });
      if (m === 'recent' && !window.__reauth) throw Object.assign(new Error('x'), { code:'auth/requires-recent-login' });
      window.__links.push(c); this.providerData.push({ providerId:'password' }); return { user:this }; },
    async reauthenticateWithPopup(){ window.__reauth++; } };
  googleAuthUser = u; googleDraft = { name:'New Person', username:'', mobile:'', email:u.email }; gpwPwDraft && (gpwPwDraft = { p1:'', p2:'' });
  googleSignInError = ''; googleSignInBusy = false; screen = 'login'; renderLogin();
});
const fill = async (page, f) => { for (const [id, v] of Object.entries(f)) await page.fill('#' + id, v); };
const err = async page => (await page.$('.auth-error')) ? (await page.textContent('.auth-error')) : '';

(async () => {
  // ---------- before ----------
  {
    const { browser, page } = await boot(BEFORE);
    await page.evaluate(() => { googleAuthUser = { uid:'g1', email:'new.person@gmail.com', providerData:[{ providerId:'google.com' }] }; googleDraft = { name:'New Person', username:'', mobile:'', email:'new.person@gmail.com' }; screen = 'login'; renderLogin(); });
    await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/before_1_google_signup_step.png`, fullPage: false });
    await browser.close();
  }
  const { browser, page, errors } = await boot(AFTER);
  if (HAS_OLD) { const rx = /const RECOMMENDED_FIRESTORE_RULES = `[\s\S]*?`;/; ok(fs.readFileSync('/home/claude/rb/index.h48.html','utf8').match(rx)[0]  /* h49 changed the rules on purpose — verify_h49 checks those edits */.replace(/    \/\/ Sign-up step-1 details[\s\S]*?match \/signupDrafts\/\{token\} \{[\s\S]*?\n    \}\n/, '') === fs.readFileSync(BEFORE,'utf8').match(rx)[0], 'Firestore rules unchanged (apart from the h37 signupDrafts block)'); }

  // ---------- new Google sign-up ----------
  await googleStep(page); await page.waitForTimeout(300);
  ok(!!await page.$('#googlePassword') && !!await page.$('#googlePassword2') && /set a password/.test(await page.textContent('.login-card, body')), 'Google sign-up step now asks for a password + confirm');
  await page.screenshot({ path: `${OUT}/after_1_google_signup_step.png` });
  await fill(page, { googleUsername:'newperson', googleMobile:'9876543210' });
  await page.click('#googleCompleteBtn'); await page.waitForTimeout(300);
  ok(/Choose a password/.test(await err(page)) && await page.evaluate(() => !__fsStore.users.g1), 'no password → refused, nothing created');
  await fill(page, { googlePassword:'password123', googlePassword2:'password123' }); await page.click('#googleCompleteBtn'); await page.waitForTimeout(300);
  ok(/^Password:/.test(await err(page)), 'weak/common password refused by the same policy as normal sign-up');
  await fill(page, { googlePassword: GOOD, googlePassword2: GOOD + 'x' }); await page.click('#googleCompleteBtn'); await page.waitForTimeout(300);
  ok(/do not match/.test(await err(page)), 'mismatched passwords refused');
  ok(await page.inputValue('#googlePassword') === GOOD && await page.inputValue('#googleUsername') === 'newperson', 'typed values kept after an error');
  // link refused by Firebase (email already has a password login)
  await page.evaluate(() => { window.__linkMode = 'inuse'; });
  await fill(page, { googlePassword2: GOOD }); await page.click('#googleCompleteBtn'); await page.waitForTimeout(400);
  ok(/already have a Reckoning Books account with this email/.test(await page.textContent('body')) && await page.evaluate(() => authMode === 'login' && googleAuthUser === null && !__fsStore.users.g1 && !__fsStore.usernames.newperson), 'email already has an account (h35): back to Log In, no account created');
  await page.evaluate(() => { window.__linkMode = ''; }); await googleStep(page); await fill(page, { googleUsername:'newperson', googleMobile:'9876543210', googlePassword: GOOD, googlePassword2: GOOD });
  // taken username checked before the password is attached
  await page.evaluate(() => { window.__linkMode = ''; });
  await fill(page, { googleUsername:'taken', googlePassword: GOOD, googlePassword2: GOOD }); await page.click('#googleCompleteBtn'); await page.waitForTimeout(400);
  ok(/already taken/.test(await err(page)) && await page.evaluate(() => __links.length === 0), 'taken username is caught first — no password attached');
  // success
  await fill(page, { googleUsername:'newperson', googlePassword: GOOD, googlePassword2: GOOD });
  await page.press('#googlePassword2', 'Enter'); await page.waitForTimeout(800);
  const r = await page.evaluate(() => ({ links: __links, user: __fsStore.users.g1, uname: __fsStore.usernames.newperson, screen, draft: gpwPwDraft }));
  ok(r.links.length === 1 && r.links[0].email === 'new.person@gmail.com' && r.links[0].password === 'Kite-Ledger-2047!', 'password attached to the same Google account (Firebase linkWithCredential, email + password)');
  ok(r.user && r.user.username === 'newperson' && r.user.role === 'user' && r.user.plan === 'free' && !('password' in r.user) && r.uname && r.uname.email === 'new.person@gmail.com', 'profile + username created as before; the password is never stored by the app');
  ok(r.screen === 'gateway' && r.draft.p1 === '' && r.draft.p2 === '', 'lands on the Gateway; typed passwords cleared from memory');
  ok(await page.evaluate(() => Object.values(__fsStore.auditLog || {}).some(a => /via Google, with password/.test(JSON.stringify(a)))), 'Audit Log says the account was created with a password');
  ok(await page.evaluate(() => !JSON.stringify(__fsStore).includes('Kite-Ledger-2047!')), 'the password appears nowhere in the database');
  // requires-recent-login → confirm with Google, then retry
  await googleStep(page); await page.evaluate(() => { window.__linkMode = 'recent'; });
  await fill(page, { googleUsername:'second.person', googleMobile:'9876500000', googlePassword: GOOD, googlePassword2: GOOD });
  await page.click('#googleCompleteBtn'); await page.waitForTimeout(700);
  ok(await page.evaluate(() => __reauth === 1 && __links.length === 1 && !!__fsStore.users.g1), 'if Firebase asks, Google confirms once and the password is attached');
  await page.evaluate(() => { window.__linkMode = ''; });
  // Google account whose email is only on the provider entry (Firebase "multiple accounts per email" setting)
  await page.evaluate(() => { delete __fsStore.users.g1; delete __fsStore.usernames['second.person']; delete __fsStore.usernames['third.person']; });
  await googleStep(page);
  await page.evaluate(() => { googleAuthUser.email = null; googleAuthUser.providerData = [{ providerId:'google.com', email:'third.person@gmail.com' }]; googleDraft.email = ''; });
  await fill(page, { googleUsername:'third.person', googleMobile:'9876511111', googlePassword: GOOD, googlePassword2: GOOD });
  await page.click('#googleCompleteBtn'); await page.waitForTimeout(700);
  const t3 = await page.evaluate(() => ({ l: __links[0], u: __fsStore.users.g1, n: __fsStore.usernames['third.person'] }));
  ok(t3.l && t3.l.email === 'third.person@gmail.com' && t3.u && t3.u.email === 'third.person@gmail.com' && t3.n.email === 'third.person@gmail.com', 'fix: Google email read from the provider entry when Firebase leaves user.email empty (was auth/missing-email)');
  ok(await page.evaluate(() => gpwGoogleEmail({ email:null, providerData:[{ providerId:'google.com', email:'a@b.c' }] }) === 'a@b.c' && gpwGoogleEmail({ email:'x@y.z', providerData:[] }) === 'x@y.z'), 'email helper prefers user.email, falls back to the Google entry');
  await googleStep(page);
  await page.evaluate(() => { googleAuthUser.email = null; googleAuthUser.providerData = [{ providerId:'google.com' }]; googleDraft.email = ''; });
  await fill(page, { googleUsername:'fourth.person', googleMobile:'9876522222', googlePassword: GOOD, googlePassword2: GOOD });
  await page.click('#googleCompleteBtn'); await page.waitForTimeout(400);
  ok(/did not share your email/.test(await err(page)) && await page.evaluate(() => __links.length === 0), 'no email anywhere: clear message instead of a Firebase error');
  // email only in the ID token claims
  await page.evaluate(() => { delete __fsStore.users.g1; });
  await googleStep(page);
  await page.evaluate(() => { googleAuthUser.email = null; googleAuthUser.providerData = [{ providerId:'google.com' }]; googleDraft.email = ''; googleAuthUser.getIdTokenResult = async () => ({ claims:{ email:'claims.person@gmail.com' } }); });
  await fill(page, { googleUsername:'claims.person', googleMobile:'9876533333', googlePassword: GOOD, googlePassword2: GOOD });
  await page.click('#googleCompleteBtn'); await page.waitForTimeout(700);
  ok(await page.evaluate(() => __links[0] && __links[0].email === 'claims.person@gmail.com' && __fsStore.users.g1.email === 'claims.person@gmail.com'), 'email taken from the sign-in token when the user record has none');
  // nothing anywhere until Google is asked again (on the button click) → email from the new sign-in result
  await page.evaluate(() => { delete __fsStore.users.g1; });
  await googleStep(page);
  await page.evaluate(() => { googleAuthUser.email = null; googleAuthUser.providerData = [{ providerId:'google.com' }]; googleDraft.email = '';
    googleAuthUser.reauthenticateWithPopup = async (p) => { window.__reauth++; return { user: googleAuthUser, additionalUserInfo:{ profile:{ email:'popup.person@gmail.com' } } }; }; });
  await fill(page, { googleUsername:'popup.person', googleMobile:'9876544444', googlePassword: GOOD, googlePassword2: GOOD });
  await page.click('#googleCompleteBtn'); await page.waitForTimeout(700);
  ok(await page.evaluate(() => __reauth === 1 && __links[0] && __links[0].email === 'popup.person@gmail.com' && __fsStore.usernames['popup.person'].email === 'popup.person@gmail.com'), 'otherwise Google is asked once for the email, then sign-up completes');
  // different Google account chosen in that window
  await googleStep(page);
  await page.evaluate(() => { googleAuthUser.email = null; googleAuthUser.providerData = [{ providerId:'google.com' }]; googleDraft.email = '';
    googleAuthUser.reauthenticateWithPopup = async () => { throw Object.assign(new Error('x'), { code:'auth/user-mismatch' }); }; });
  await fill(page, { googleUsername:'mismatch.person', googleMobile:'9876555555', googlePassword: GOOD, googlePassword2: GOOD });
  await page.click('#googleCompleteBtn'); await page.waitForTimeout(500);
  ok(/same Google account/.test(await err(page)), 'choosing a different Google account is explained');
  ok(await page.evaluate(() => { const b = s => btoa(JSON.stringify(s)).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
    const tok = b({alg:'RS256'}) + '.' + b({ email:'jwt.person@gmail.com', email_verified:true }) + '.sig';
    return gpwEmailFromCred({ user:{ email:null, providerData:[] }, credential:{ idToken: tok } }) === 'jwt.person@gmail.com' && gpwEmailFromCred({ user:{ email:null, providerData:[] }, additionalUserInfo:{ profile:{ email:'p@q.r' } } }) === 'p@q.r'; }), 'sign-in result: email read from Google profile or its ID token');
  // ordinary login screen untouched
  await page.evaluate(() => { googleAuthUser = null; screen = 'login'; renderLogin(); }); await page.waitForTimeout(200);
  ok(!!await page.$('#authUsername') && !!await page.$('#authPassword') && !!await page.$('#googleSignInBtn') && !await page.$('#googlePassword'), 'normal login screen unchanged');

  // ---------- existing Google account without a password ----------
  await page.evaluate(() => {
    __fsStore.users.u1 = { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi.k@gmail.com', role:'user', plan:'free' };
    __fsStore.usernames.ravi = { email:'', uid:'u1' };
    window.__links = []; window.__reauth = 0;
    fbAuth.currentUser = { uid:'u1', email:'ravi.k@gmail.com', providerData:[{ providerId:'google.com' }],
      async linkWithCredential(c){ window.__links.push(c); this.providerData.push({ providerId:'password' }); }, async reauthenticateWithPopup(){ window.__reauth++; }, async reload(){} };
    currentUser = { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi.k@gmail.com', role:'user', plan:'free', isAdmin:false };
    screen = 'gateway'; modal = null; renderGateway();
  }); await page.waitForTimeout(400);
  ok(!!await page.$('.gpw-nudge') && /@ravi/.test(await page.textContent('.gpw-nudge')), 'Gateway reminder: set a password to log in as @ravi');
  await page.screenshot({ path: `${OUT}/after_2_gateway_reminder.png` });
  await page.evaluate(() => { userProfileMenuOpen = true; renderGateway(); }); await page.waitForTimeout(200);
  ok(/Off — Google only/.test(await page.textContent('.gw-user-dropdown')) && !!await page.$('.gw-user-dropdown [data-gpw-open]'), 'profile menu shows "Username & password login: Off" with Set password');
  await page.screenshot({ path: `${OUT}/after_3_profile_menu.png` });
  await page.click('.gw-user-dropdown [data-gpw-open]'); await page.waitForTimeout(300);
  ok(!!await page.$('#gpwRoot .gpw-card') && /@ravi/.test(await page.textContent('#gpwRoot')), 'Set a password window opens');
  await page.fill('#gpwPass1', 'ravi12345678'); await page.fill('#gpwPass2', 'ravi12345678'); await page.click('#gpwSaveBtn'); await page.waitForTimeout(300);
  ok(/^Password:/.test(await page.textContent('#gpwRoot .auth-error')) && await page.evaluate(() => __links.length === 0), 'weak password (contains the username) refused');
  ok(await page.inputValue('#gpwPass1') === 'ravi12345678', 'typed password kept after the error');
  await page.screenshot({ path: `${OUT}/after_4_set_password_window.png` });
  await page.fill('#gpwPass1', GOOD); await page.fill('#gpwPass2', GOOD); await page.click('#gpwSaveBtn'); await page.waitForTimeout(500);
  ok(/isn’t connected to your Google email/.test(await page.textContent('#gpwRoot .auth-error')) && await page.evaluate(() => __links.length === 0), 'old account whose username has no email: explained, nothing attached');
  await page.evaluate(() => { __fsStore.usernames.ravi = { email:'Ravi.K@gmail.com', uid:'u1' }; fbAuth.currentUser.email = null; fbAuth.currentUser.providerData = [{ providerId:'google.com', email:'ravi.k@gmail.com' }]; });
  await page.press('#gpwPass2', 'Enter'); await page.waitForTimeout(600);
  ok(await page.evaluate(() => __links.length === 1 && __links[0].email === 'ravi.k@gmail.com') && !await page.$('#gpwRoot'), 'password attached; window closes');
  ok(!await page.$('.gpw-nudge'), 'reminder disappears once a password is set');
  await page.evaluate(() => { userProfileMenuOpen = true; renderGateway(); }); await page.waitForTimeout(200);
  ok(/✓ On/.test(await page.textContent('.gw-user-dropdown')) && !await page.$('.gw-user-dropdown [data-gpw-open]'), 'profile menu now says On');
  ok(await page.evaluate(() => Object.values(__fsStore.auditLog || {}).some(a => /Added username \+ password login/.test(JSON.stringify(a)))), 'recorded in the Audit Log');
  // Not now
  await page.evaluate(() => { userProfileMenuOpen = false; fbAuth.currentUser.providerData = [{ providerId:'google.com' }]; renderGateway(); }); await page.waitForTimeout(200);
  await page.click('#gpwNudgeLater'); await page.waitForTimeout(200);
  ok(!await page.$('.gpw-nudge') && await page.evaluate(() => gpwMenuRowHtml().includes('Set password')), '"Not now" hides the reminder; the profile menu option stays');
  // password-only account: nothing shown
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} fbAuth.currentUser.providerData = [{ providerId:'password' }]; renderGateway(); }); await page.waitForTimeout(200);
  ok(!await page.$('.gpw-nudge') && await page.evaluate(() => gpwMenuRowHtml() === ''), 'username/password accounts see nothing new');
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();

  // phone + dark
  {
    const h = await boot(AFTER, { viewport: { width: 390, height: 844 } });
    await googleStep(h.page); await h.page.waitForTimeout(300);
    await h.page.evaluate(() => document.getElementById('googlePassword').scrollIntoView({ block:'center' }));
    const w = await h.page.evaluate(() => document.documentElement.scrollWidth); ok(w <= 390, 'phone: sign-up step fits');
    await h.page.screenshot({ path: `${OUT}/after_5_phone_signup.png` });
    await h.browser.close();
    const d = await boot(AFTER, { dark: true });
    await d.page.evaluate(() => { try { if (typeof darkMode !== 'undefined' && !darkMode) toggleTheme(); } catch (e) {} });
    await d.page.evaluate(() => { __fsStore.users.u1 = { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi.k@gmail.com', role:'user', plan:'free' };
      fbAuth.currentUser = { uid:'u1', email:'ravi.k@gmail.com', providerData:[{ providerId:'google.com' }], async linkWithCredential(){} };
      currentUser = { id:'u1', name:'Ravi Kumar', username:'ravi', email:'ravi.k@gmail.com', role:'user', plan:'free', isAdmin:false }; screen = 'gateway'; renderGateway(); gpwOpen(); });
    await d.page.waitForTimeout(300); await d.page.screenshot({ path: `${OUT}/after_6_dark_window.png` });
    await d.browser.close();
  }
  console.log(`h31 Google password: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
