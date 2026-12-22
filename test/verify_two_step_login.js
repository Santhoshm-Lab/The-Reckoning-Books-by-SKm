// Two-step login (h105), against the real Firebase 10.14.1 sign-in script (test/vendor) and a small stand-in for Google's sign-in server.
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'index.html');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const KEY = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const totp = (t = Date.now()) => { const bits = [...KEY].map(c => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0')).join(''), k = Buffer.from(bits.match(/.{8}/g).map(b => parseInt(b, 2)));
  const m = Buffer.alloc(8); m.writeUInt32BE(Math.floor(t / 30000), 4); const h = crypto.createHmac('sha1', k).update(m).digest(), o = h[19] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, '0'); };
const srv = { on: false, allowed: true, log: [], n: 0 };
const jwt = () => { const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), n = Math.floor(Date.now() / 1000); return `${b({ alg:'none' })}.${b({ iss:'x', sub:'u1', user_id:'u1', email:'demo@example.com', iat:n, exp:n + 3600, auth_time:n, n:++srv.n })}.x`; };
const mfaInfo = () => [{ mfaEnrollmentId:'f1', displayName:'Authenticator app', totpInfo:{}, enrolledAt:'2026-12-22T00:00:00Z' }];
function answer(p, b) {
  const E = m => [400, { error:{ code:400, message:m } }], T = () => ({ idToken:jwt(), refreshToken:'r', expiresIn:'3600' });
  if (p === 'v1/accounts:signInWithPassword') { if (b.password !== 'right-pass') return E('INVALID_LOGIN_CREDENTIALS'); return srv.on ? [200, { localId:'u1', email:b.email, mfaPendingCredential:'pend', mfaInfo:mfaInfo() }] : [200, { localId:'u1', email:b.email, registered:true, ...T() }]; }
  if (p === 'v1/accounts:lookup') return [200, { users:[{ localId:'u1', email:'demo@example.com', emailVerified:true, providerUserInfo:[{ providerId:'password', email:'demo@example.com', rawId:'demo@example.com' }], mfaInfo:srv.on ? mfaInfo() : undefined, lastLoginAt:'1', createdAt:'1' }] }];
  if (p === 'v2/accounts/mfaEnrollment:start') return srv.allowed ? [200, { totpSessionInfo:{ sharedSecretKey:KEY, verificationCodeLength:6, hashingAlgorithm:'SHA1', periodSec:30, sessionInfo:'sess' } }] : E('OPERATION_NOT_ALLOWED : TOTP based MFA not enabled.');
  if (p === 'v2/accounts/mfaEnrollment:finalize') { if (b.totpVerificationInfo.sessionInfo !== 'sess' || b.totpVerificationInfo.verificationCode !== totp()) return E('INVALID_CODE'); srv.on = true; return [200, { ...T(), totpAuthInfo:{} }]; }
  if (p === 'v2/accounts/mfaSignIn:finalize') { if (b.mfaPendingCredential !== 'pend' || b.mfaEnrollmentId !== 'f1') return E('INVALID_MFA_PENDING_CREDENTIAL'); if (b.totpVerificationInfo.verificationCode !== totp()) return E('INVALID_CODE'); return [200, { ...T() }]; }
  if (p === 'v2/accounts/mfaEnrollment:withdraw') { srv.on = false; return [200, T()]; }
  if (p === 'v1/token') return [200, { id_token:jwt(), access_token:jwt(), refresh_token:'r', expires_in:'3600' }];
  return E('NOT_IN_TEST ' + p);
}
(async () => {
  const { browser, ctx, page, errors } = await open(FILE);
  await ctx.route(/(identitytoolkit|securetoken)\.googleapis\.com/, r => { const q = r.request(), cors = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'*' }; if (q.method() === 'OPTIONS') return r.fulfill({ status:200, headers:cors });
    const p = new URL(q.url()).pathname.slice(1); let b = {}; try { b = q.postDataJSON() || {}; } catch (e) {} srv.log.push(p); const [s, j] = answer(p, b); return r.fulfill({ status:s, headers:cors, contentType:'application/json', body:JSON.stringify(j) }); });
  await page.evaluate(() => { window.__mockFb = window.firebase; delete window.firebase; });
  for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js']) await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'vendor', f), 'utf8') });
  await page.evaluate(async () => {
    firebase.initializeApp({ apiKey:'k', projectId:'p', authDomain:'p.firebaseapp.com' }); window.RA = firebase.auth(); await RA.setPersistence('none');
    firebase.firestore = window.__mockFb.firestore; logAudit = async () => {};
    window.login = pw => ts2Run(() => RA.signInWithEmailAndPassword('demo@example.com', pw)).then(c => { fbAuth.currentUser = c.user; return 'in:' + c.user.uid; }, e => e.code);
  });
  const type = async c => { await page.fill('#ts2Code', c); }; const box = () => page.$('#ts2Box'); const errText = () => page.$eval('.ts2-err', e => e.hidden ? '' : e.textContent);
  ok(await page.evaluate(() => login('right-pass')) === 'in:u1', 'Account without two-step login: signs in exactly as before'); ok(!(await box()), '…and no code is asked for');
  ok(await page.evaluate(() => login('wrong')) !== 'in:u1' && !(await box()), 'A wrong password is refused before any code is asked for');
  // the menu row
  ok(await page.evaluate(() => { currentUser = { id:'u1', name:'Demo', username:'demo', role:'user' }; rbPlatform.twoStep = false; return ts2MenuRowHtml() === ''; }), 'Not offered until the Administrator switches it on');
  ok(await page.evaluate(() => { rbPlatform.twoStep = true; return /Set Up/.test(ts2MenuRowHtml()); }), 'Offered in the account menu once switched on');
  // project not ready
  srv.allowed = false; await page.evaluate(() => { document.getElementById('toastHost').innerHTML = ''; ts2SetUp(); }); await page.fill('#ts2Pw', 'right-pass'); await page.click('[data-ts2="ok"]'); await page.waitForFunction(() => /not switched on/.test(document.getElementById('toastHost').innerText)); ok(true, 'Project setting missing: says so plainly, nothing is changed'); srv.allowed = true;
  // setting up
  await page.evaluate(() => { ts2SetUp(); }); await page.fill('#ts2Pw', 'nope'); await page.click('[data-ts2="ok"]'); await page.waitForFunction(() => /Incorrect password/.test(document.querySelector('.ts2-err').textContent)); ok(true, 'Setting up asks for the password first; a wrong one is refused');
  await page.fill('#ts2Pw', 'right-pass'); await page.keyboard.press('Enter'); await page.waitForSelector('.ts2-key');
  ok((await page.$eval('.ts2-key code', e => e.textContent)).replace(/ /g, '') === KEY, 'Shows the key to type'); ok(!!(await page.$('.ts2-qr svg')), 'Shows the QR picture');
  ok(/^otpauth:\/\/totp\/The%20Reckoning%20Books:demo\?secret=JBSW.*&issuer=The%20Reckoning%20Books&algorithm=SHA1&digits=6&period=30$/.test(await page.evaluate(k => ts2KeyUri(k, { hashingAlgorithm:'SHA1' }), KEY)), 'The QR picture holds a standard authenticator link, without an email address');
  await type('12'); await page.click('.ts2-ok'); ok(/all 6 digits/.test(await errText()), 'A short code is explained'); await type('000000' === totp() ? '111111' : '000000'); await page.click('.ts2-ok'); await page.waitForFunction(() => /not right/.test(document.querySelector('.ts2-err').textContent)); ok(!srv.on, 'A wrong code does not turn it on');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  await type(totp()); await page.click('.ts2-ok'); await page.waitForFunction(() => !document.getElementById('ts2Box')); ok(srv.on, 'The right code turns it on'); await page.waitForFunction(() => !!ts2Factor()); ok(/Turn Off/.test(await page.evaluate(() => ts2MenuRowHtml())), 'The menu now shows it as on');
  // signing in with it
  let r = page.evaluate(() => RA.signOut().then(() => login('right-pass'))); await page.waitForSelector('#ts2Code'); ok(await page.evaluate(() => !RA.currentUser), 'Password right, code not given yet: nobody is signed in'); await page.keyboard.press('Escape'); ok(await r === 'auth/two-step-cancelled' && await page.evaluate(() => !RA.currentUser), 'Closing the window: still not signed in');
  r = page.evaluate(() => login('right-pass')); await page.waitForSelector('#ts2Code'); await type(totp(Date.now() - 6e5)); await page.waitForFunction(() => /not right/.test(document.querySelector('.ts2-err').textContent)); ok(await page.evaluate(() => !RA.currentUser), 'An old code is refused'); await page.waitForTimeout(100); await type(totp()); ok(await r === 'in:u1' && !(await box()), 'The right code signs in (without pressing the button)');
  // turning off
  await page.evaluate(() => { ts2TurnOff(); }); await page.fill('#ts2Pw', 'right-pass'); await page.click('[data-ts2="ok"]'); await page.waitForSelector('#ts2Code'); ok(srv.on, 'Turning off asks for a code as well'); await type(totp()); await page.waitForFunction(() => /is off/.test(document.getElementById('toastHost').innerText)); ok(!srv.on, 'Two-step login is off again');
  ok(await page.evaluate(() => login('right-pass')) === 'in:u1', 'The password alone signs in again');
  ok(await page.evaluate(() => ['signInWithEmailAndPassword', 'signInWithPopup'].every(k => /ts2Run/.test(String(fbAuth[k])))), 'Password and Google sign-in both go through the second step');
  ok(!errors.filter(e => !/400|ERR_/.test(e)).length, 'No errors on the page ' + errors.slice(0, 2)); await browser.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
