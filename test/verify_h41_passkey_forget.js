// h41 — "Not you, or not working? Remove @user from this browser" under the saved passkey sign-in button.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h40.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out41';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const seedPk = () => { try { if (!window.PublicKeyCredential) window.PublicKeyCredential = function(){}; if (!navigator.credentials) Object.defineProperty(navigator, 'credentials', { value: { create(){}, get(){} } }); } catch (e) {} localStorage.setItem('rb_passkey_login_uSkm', JSON.stringify({ credId:'abc', username:'skm', email:'s@x.y', uid:'uSkm', wrapped:'x', iv:'y', createdAt:'2026-11-01T00:00:00Z' })); localStorage.setItem('rb_passkey_login_uOld', JSON.stringify({ credId:'old', username:'skm', uid:'uOld', createdAt:'2026-10-01T00:00:00Z' })); localStorage.setItem('reckoningBooksBySKm:theme', 'light'); };
(async () => {
  {
    const { browser, page } = await open(BEFORE, { initScript: seedPk });
    await page.evaluate(() => { screen = 'login'; authMode = 'login'; passkeyLoginError = 'Could not verify with this Passkey — try your username and password instead.'; renderLogin(); });
    ok(!!await page.$('#authPasskeyLoginBtn') && !await page.$('#authPasskeyForgetLink'), 'before: no way to remove it from the login page');
    await page.screenshot({ path: `${OUT}/before_1_login.png` }); await browser.close();
  }
  const { browser, page, errors } = await open(AFTER, { initScript: seedPk });
  await page.evaluate(() => { screen = 'login'; authMode = 'login'; passkeyLoginError = 'Could not verify with this Passkey — try your username and password instead.'; renderLogin(); });
  ok(/Not you, or not working\? Remove @skm from this browser/.test(await page.textContent('body')), 'link shown under "Continue as @skm"');
  await page.screenshot({ path: `${OUT}/after_1_login_with_remove_link.png` });
  await page.click('#authPasskeyForgetLink'); await page.waitForTimeout(400);
  const r = await page.evaluate(() => ({ keys: Object.keys(localStorage), btn: !!document.getElementById('authPasskeyLoginBtn'), err: passkeyLoginError, focus: document.activeElement && document.activeElement.id }));
  ok(!r.keys.some(k => k.startsWith('rb_passkey_login_')), 'both saved passkey sign-ins for @skm removed from this browser');
  ok(r.keys.includes('reckoningBooksBySKm:theme'), 'other saved settings kept');
  ok(!r.btn && !r.err && r.focus === 'authUsername', 'button and error gone; cursor in Username');
  ok(/Removed from this browser/.test(await page.textContent('body')), 'confirmation shown');
  await page.screenshot({ path: `${OUT}/after_2_removed.png` });
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  console.log(`h41 passkey remove link: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
