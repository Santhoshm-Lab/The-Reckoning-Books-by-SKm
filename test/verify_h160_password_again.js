// h160: "Confirm it's you" and the ledger password box check the sign-in email of the account itself, also for accounts with a real email
// address, and accounts that sign in with Google confirm with Google. Against the real Firebase sign-in script and a small stand-in server.
const fs = require('fs'), path = require('path'); const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || path.join(__dirname, '..', 'dist', 'index.html');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const USERS = { 'demo@example.com':'u1', 'old.user@reckoningbooks.local':'u2' }, srv = { who:'u1', email:'demo@example.com', down:false, asked:[] };
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = () => { const n = Math.floor(Date.now() / 1000); return `${b64({ alg:'none' })}.${b64({ iss:'x', sub:srv.who, user_id:srv.who, email:srv.email, iat:n, exp:n + 3600, auth_time:n })}.x`; };
function answer(p, b) {
  const T = () => ({ idToken:jwt(), refreshToken:'r', expiresIn:'3600' });
  if (p === 'v1/accounts:signInWithPassword') { srv.asked.push(b.email); if (srv.down) return [400, { error:{ code:400, message:'TOO_MANY_ATTEMPTS_TRY_LATER' } }]; return USERS[b.email] === srv.who && b.password === 'right-pass' ? [200, { localId:srv.who, email:b.email, ...T() }] : [400, { error:{ code:400, message:'INVALID_LOGIN_CREDENTIALS' } }]; }
  if (p === 'v1/accounts:lookup') return [200, { users:[{ localId:srv.who, email:srv.email, emailVerified:true, providerUserInfo:[{ providerId:'password', email:srv.email, rawId:srv.email }], lastLoginAt:'1', createdAt:'1' }] }];
  if (p === 'v1/token') return [200, { id_token:jwt(), access_token:jwt(), refresh_token:'r', expires_in:'3600' }];
  return [400, { error:{ code:400, message:'NOT_IN_TEST' } }];
}
(async () => {
  const { browser, ctx, page, errors } = await open(FILE, { asks:true });
  await ctx.route(/(identitytoolkit|securetoken)\.googleapis\.com/, r => { const q = r.request(), cors = { 'access-control-allow-origin':'*', 'access-control-allow-headers':'*' }; if (q.method() === 'OPTIONS') return r.fulfill({ status:200, headers:cors });
    let b = {}; try { b = q.postDataJSON() || {}; } catch (e) {} const [s, j] = answer(new URL(q.url()).pathname.slice(1), b); return r.fulfill({ status:s, headers:cors, contentType:'application/json', body:JSON.stringify(j) }); });
  await page.evaluate(() => { window.__mockFb = window.firebase; delete window.firebase; });
  for (const f of ['firebase-app-compat.js', 'firebase-auth-compat.js']) await page.addScriptTag({ content: fs.readFileSync(path.join(__dirname, 'vendor', f), 'utf8') });
  await page.evaluate(async () => { firebase.initializeApp({ apiKey:'k', projectId:'p', authDomain:'p.firebaseapp.com' }); window.RA = firebase.auth(); await RA.setPersistence('none'); firebase.firestore = window.__mockFb.firestore; logAudit = async () => {}; window.__done = 0; });
  // signs in at the stand-in server and opens a small company
  const enter = (who, email, username, admin) => { srv.who = who; srv.email = email; return page.evaluate(async ([who, email, username, admin]) => {
    const c = await RA.signInWithEmailAndPassword(email, 'right-pass'); fbAuth.currentUser = c.user; currentUser = { id:who, name:'Demo User', username, role: admin ? 'admin' : 'user', isAdmin:!!admin, plan:'paid', planExpiry:'2099-01-01' }; isDemoUser = false;
    const co = { id:'c1', name:'Demo Trading Co.', country:'India', ownerId:who, fyStart:'2026-04-01', booksFrom:'2026-04-01' }; window.__fsStore.companies = { c1:{ ...co, ledgers:[...DEFAULT_LEDGERS.map(l => ({ ...l })), { id:'lx', name:'Spare', group:DEFAULT_LEDGERS[DEFAULT_LEDGERS.length - 1].group, opening:0 }, { id:'ly', name:'Spare 2', group:DEFAULT_LEDGERS[DEFAULT_LEDGERS.length - 1].group, opening:0 }], vouchers:[] } }; companies = [co]; screen = 'gateway'; await enterCompanyApp(co); await new Promise(r => setTimeout(r, 300)); }, [who, email, username, admin]); };
  const ask = () => page.evaluate(() => { window.__done = 0; requireStepUp('Test action', () => { window.__done++; }); });
  const give = async pw => { await page.fill('#stepUpPasswordInput', pw); await page.click('#stepUpPasswordSubmit'); await page.waitForFunction(() => !stepUpBusy); };
  const text = () => page.evaluate(() => (document.querySelector('.modal-card') || {}).innerText || ''), done = () => page.evaluate(() => window.__done);

  console.log('An account with a real email address'); await enter('u1', 'demo@example.com', 'demo');
  await ask(); await give('wrong'); ok(/Incorrect password/.test(await text()) && await done() === 0, 'A wrong password is refused');
  await give('right-pass'); ok(await done() === 1 && await page.evaluate(() => modal === null), 'The right password is accepted, and the action runs once'); ok(srv.asked.every(e => e === 'demo@example.com'), 'Only the email of the account is used ' + [...new Set(srv.asked)]);
  await page.evaluate(() => { document.getElementById('menuEdit').click(); }); await page.waitForSelector('#menuDeleteCompany'); await page.evaluate(() => document.getElementById('menuDeleteCompany').click()); await page.waitForTimeout(300);
  { const b = await page.$('.rb-ask [data-ask="ok"]'); if (b) { await b.click(); await page.waitForTimeout(300); } } await page.waitForSelector('#stepUpPasswordInput'); ok(/Delete company/.test(await text()), 'Delete Company asks first'); await page.click('#stepUpCancelBtn'); ok(await page.evaluate(() => !!window.__fsStore.companies.c1), 'Cancelled: nothing is deleted');

  console.log('An account made with a username only'); await enter('u2', 'old.user@reckoningbooks.local', 'old.user'); srv.asked = [];
  await ask(); await give('right-pass'); ok(await done() === 1 && srv.asked.join() === 'old.user@reckoningbooks.local', 'It works as before');

  console.log('Clear messages'); await enter('u1', 'demo@example.com', 'demo'); srv.down = true; await ask(); await give('right-pass'); ok(/Too many attempts/.test(await text()) && !/Incorrect/.test(await text()) && await done() === 0, 'Google asks to wait: it says so, not "incorrect password"'); srv.down = false; await page.click('#stepUpCancelBtn');
  ok(await page.evaluate(async () => { const u = fbAuth.currentUser; fbAuth.currentUser = null; requireStepUp('Test action', () => { window.__done++; }); document.getElementById('stepUpPasswordInput').value = 'right-pass'; document.getElementById('stepUpPasswordSubmit').click(); await new Promise(r => setTimeout(r, 200)); const t = document.querySelector('.modal-card').innerText; fbAuth.currentUser = u; document.getElementById('stepUpCancelBtn').click(); return /sign in again/i.test(t) && window.__done === 0; }), 'Nobody signed in at Google: refused, with the reason');
  ok(await page.evaluate(async () => { const u = fbAuth.currentUser; let go; fbAuth.currentUser = { uid:'u1', email:'demo@example.com', providerData:[{ providerId:'password' }], reauthenticateWithCredential:() => new Promise(r => { go = r; }) }; requireStepUp('Test action', () => { window.__done++; }); document.getElementById('stepUpPasswordInput').value = 'right-pass'; document.getElementById('stepUpPasswordSubmit').click(); await new Promise(r => setTimeout(r, 50)); document.getElementById('stepUpCancelBtn').click(); go(); await new Promise(r => setTimeout(r, 50)); fbAuth.currentUser = u; return window.__done === 0 && modal === null; }), 'Cancelled while it is checking: the action does not run');

  console.log('An account that signs in with Google only');
  const google = code => page.evaluate(code => { window.__pop = 0; fbAuth.currentUser = { uid:'u1', email:'demo@example.com', providerData:[{ providerId:'google.com' }], reauthenticateWithPopup:async () => { window.__pop++; if (code) throw Object.assign(new Error('x'), { code }); }, reauthenticateWithCredential:async () => { throw Object.assign(new Error('x'), { code:'auth/invalid-credential' }); } }; }, code);
  await google('auth/popup-closed-by-user'); await ask(); ok(!await page.$('#stepUpPasswordInput') && /Continue with Google/.test(await text()), 'It is not asked for a password it does not have'); await page.click('#stepUpPasswordSubmit'); await page.waitForFunction(() => !stepUpBusy); ok(await done() === 0 && /was closed/.test(await text()), 'Google window closed: nothing happens');
  await google('auth/user-mismatch'); await page.click('#stepUpPasswordSubmit'); await page.waitForFunction(() => !stepUpBusy); ok(await done() === 0 && /same Google account/.test(await text()), 'Another Google account is refused'); await google(''); await page.click('#stepUpPasswordSubmit'); await page.waitForFunction(() => window.__done === 1); ok(await page.evaluate(() => __pop) === 1, 'The same Google account is accepted');

  console.log('An account that signs in with a passkey'); await enter('u1', 'demo@example.com', 'demo');
  await page.evaluate(() => { webauthnSupported = () => true; getStoredPasskey = () => null; getStoredPasskeyLogin = () => ({ uid:'u1' }); window.__unlock = ''; unwrapPasskeyLoginPassword = async () => window.__unlock; }); await ask(); await page.click('#stepUpPasskeyBtn'); await page.waitForFunction(() => !stepUpBusy); ok(await done() === 0 && /Passkey verification failed/.test(await text()), 'Passkey refused: nothing happens'); await page.evaluate(() => { window.__unlock = 'right-pass'; }); await page.click('#stepUpPasskeyBtn'); await page.waitForFunction(() => window.__done === 1); ok(true, 'Its passkey is accepted here too');

  console.log('Deleting a ledger'); await enter('u1', 'demo@example.com', 'demo', true);
  const led = id => page.evaluate(id => { ledgerDeleteConfirmId = id; ledgerDeletePasswordError = ''; ledgerDeletePasswordBusy = false; modal = 'deleteLedgerPassword'; view = 'ledgers'; render(); }, id), has = id => page.evaluate(id => state.ledgers.some(l => l.id === id), id);
  await led('lx'); await page.fill('#deleteLedgerPasswordInput', 'wrong'); await page.click('#deleteLedgerPasswordSubmit'); await page.waitForFunction(() => !ledgerDeletePasswordBusy); ok(await has('lx') && /Incorrect password/.test(await text()), 'A wrong password keeps the ledger'); await page.fill('#deleteLedgerPasswordInput', 'right-pass'); await page.click('#deleteLedgerPasswordSubmit'); await page.waitForFunction(() => modal === null); ok(!await has('lx') && await has('ly'), 'The right password deletes that ledger only');
  await google(''); await led('ly'); ok(!await page.$('#deleteLedgerPasswordInput'), 'Google only: no password field'); await page.click('#deleteLedgerPasswordSubmit'); await page.waitForFunction(() => modal === null); ok(!await has('ly'), 'Google only: confirmed with Google');
  const bad = errors.filter(e => !/400|ERR_/.test(e)); ok(!bad.length, 'No errors on the page ' + bad.slice(0, 2)); await browser.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(String(e).slice(0, 400)); console.log(`${pass} passed, ${fail + 1} failed`); process.exit(1); });
