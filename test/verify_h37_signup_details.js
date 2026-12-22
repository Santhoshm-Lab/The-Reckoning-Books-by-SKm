// h37 — sign-up details travel with the verification link: another browser only asks for the password.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h36.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out37';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const GOOD = 'Kite-Ledger-2047!';
// Browser 1: fill step 1 and click Verify Email
async function step1(file, breakDrafts) {
  const h = await open(file);
  await h.page.evaluate(() => { authMode = 'signup'; screen = 'login'; renderLogin(); });
  if (breakDrafts) await h.page.evaluate(() => { const orig = db.collection.bind(db); db.collection = n => n === 'signupDrafts' ? { doc: () => ({ set: async () => { throw Object.assign(new Error('denied'), { code:'permission-denied' }); } }) } : orig(n); });
  await h.page.fill('#authName', 'Asha R'); await h.page.fill('#authUsername', 'asha'); await h.page.fill('#authMobile', '9876500001'); await h.page.fill('#authEmail', 'Asha@Example.com');
  await h.page.click('#verifyEmailBtn'); await h.page.waitForTimeout(700);
  const r = await h.page.evaluate(() => ({ drafts: __fsStore.signupDrafts || {}, sent: window.__sentLinks || [], local: JSON.parse(localStorage.getItem('reckoningBooksBySKm:pendingSignupDraft') || 'null') }));
  await h.page.screenshot({ path: `${OUT}/${breakDrafts ? 'x' : 'after'}_0_step1_sent.png` });
  await h.browser.close();
  return r;
}
// Browser 2 (e.g. the Gmail app's own browser): no local storage from browser 1
async function linkInOtherBrowser(file, url, seed, promptValue) {
  const h = await open(file, { query: url, promptValue, initScript: (s) => { window.__emailLink = true; window.__fsStore = JSON.parse(s); try { localStorage.clear(); } catch (e) {} }, initArg: JSON.stringify(seed) });
  await h.page.waitForTimeout(1400);
  return h;
}
const firebaseLink = (sentUrl) => '?apiKey=x&oobCode=abc&mode=signIn&continueUrl=' + encodeURIComponent(sentUrl) + '&lang=en';

(async () => {
  // ---------- before ----------
  {
    const h = await linkInOtherBrowser(BEFORE, '?apiKey=x&oobCode=abc&mode=signIn&lang=en', {}, 'asha@example.com');
    ok(!!await h.page.$('#authName') && !!await h.page.$('#authMobile'), 'before (bug reproduced): another browser asks for name, username and mobile again');
    await h.page.screenshot({ path: `${OUT}/before_1_other_browser.png` });
    await h.browser.close();
  }
  // ---------- after ----------
  const s1 = await step1(AFTER);
  const ids = Object.keys(s1.drafts);
  ok(ids.length === 1 && /^[a-f0-9]{48}$/.test(ids[0]), 'Verify Email saves the step-1 details under a 48-character random id');
  const d = s1.drafts[ids[0]];
  ok(d && d.name === 'Asha R' && d.username === 'asha' && d.mobile === '9876500001' && d.email === 'asha@example.com' && Object.keys(d).sort().join() === 'createdAt,email,mobile,name,username', 'saved fields: name, username, mobile, email (lower-case), createdAt — nothing else');
  ok(s1.sent.length === 1 && s1.sent[0].url.endsWith('?rbd=' + ids[0]), 'only that id goes into the emailed link');
  ok(s1.local && s1.local.sdTok === ids[0], 'same-browser copy kept too');
  const seed = { signupDrafts: s1.drafts };
  for (const [label, url] of [['Firebase link (id inside continueUrl)', firebaseLink(s1.sent[0].url)], ['direct link', s1.sent[0].url.replace(/^.*\?/, '?') + '&apiKey=x&oobCode=abc&mode=signIn']]) {
    const { browser, page, errors } = await linkInOtherBrowser(AFTER, url, seed, 'asha@example.com');
    const st = await page.evaluate(() => ({ pv: !!pendingVerifyUser, step: document.querySelector('.step-label')?.textContent || '', name: !!document.getElementById('authName'), mob: !!document.getElementById('authMobile'), pw: !!document.getElementById('authPassword'), draft: authDraft }));
    ok(st.pv && /Step 2 of 2/.test(st.step) && !st.name && !st.mob && st.pw, `${label}: after typing the email, only "Set a password" is asked`);
    ok(st.draft.name === 'Asha R' && st.draft.username === 'asha' && st.draft.mobile === '9876500001' && /Asha R/.test(await page.textContent('body')) && /@asha/.test(await page.textContent('body')), `${label}: name, username and mobile brought back`);
    if (label.startsWith('Firebase')) {
      await page.screenshot({ path: `${OUT}/after_1_other_browser_only_password.png` });
      await page.fill('#authPassword', GOOD); await page.fill('#authConfirmPassword', GOOD); await page.click('#authSubmitBtn'); await page.waitForTimeout(1300);
      const r = await page.evaluate(() => ({ u: __fsStore.users && __fsStore.users.e1, un: __fsStore.usernames && __fsStore.usernames.asha, drafts: Object.keys(__fsStore.signupDrafts || {}), screen }));
      ok(r.u && r.u.name === 'Asha R' && r.u.username === 'asha' && r.u.mobile === '9876500001' && r.un && r.screen === 'gateway', 'account created with the step-1 details → Gateway');
      ok(r.drafts.length === 0, 'saved step-1 details deleted once the account exists');
      ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
    }
    await browser.close();
  }
  // someone else's email typed at the prompt: the details are NOT shown
  {
    const { browser, page } = await linkInOtherBrowser(AFTER, firebaseLink(s1.sent[0].url), seed, 'someone.else@example.com');
    ok(await page.evaluate(() => authDraft.name === '' && authDraft.username === '' && !!document.getElementById('authName')), 'different email: saved details stay hidden; the form asks for them');
    await browser.close();
  }
  // details missing (rule not published yet, or already used): falls back to the old form
  {
    const { browser, page } = await linkInOtherBrowser(AFTER, firebaseLink(s1.sent[0].url), {}, 'asha@example.com');
    ok(await page.evaluate(() => !!pendingVerifyUser && !!document.getElementById('authName')), 'no saved details: falls back to asking for them (never stuck)');
    await browser.close();
  }
  // saving refused (rule not published): the link is still sent, just without the id
  {
    const x = await step1(AFTER, true);
    ok(x.sent.length === 1 && !/rbd=/.test(x.sent[0].url) && x.local && x.local.name === 'Asha R', 'if saving is refused, the verification link is still sent (old behaviour)');
  }
  // rules text
  {
    const rules = (fs.existsSync('/home/claude/rb/index.h48.html') ? fs.readFileSync('/home/claude/rb/index.h48.html', 'utf8') : require('./harness').sourceOf(AFTER)).match(  /* h49 changed the rules on purpose — verify_h49 checks those edits *//const RECOMMENDED_FIRESTORE_RULES = `([\s\S]*?)`;/)[1];
    const before = HAS_OLD ? fs.readFileSync(BEFORE, 'utf8').match(/const RECOMMENDED_FIRESTORE_RULES = `([\s\S]*?)`;/)[1] : '';
    const block = rules.match(/    \/\/ Sign-up step-1 details[\s\S]*?match \/signupDrafts\/\{token\} \{[\s\S]*?\n    \}\n/);
    if (HAS_OLD) ok(block && rules.replace(block[0], '') === before, 'rules: only the new signupDrafts block was added; everything else identical');
    ok(/allow get, delete: if request\.auth != null && request\.auth\.token\.email != null\s+&& request\.auth\.token\.email\.lower\(\) == resource\.data\.email;/.test(block[0]) && /allow list: if isAdmin\(\);/.test(block[0]) && /allow update: if false;/.test(block[0]), 'rules: read/delete only by the same verified email; no listing except the Administrator; no updates');
  }
  console.log(`h37 sign-up details travel with the link: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
