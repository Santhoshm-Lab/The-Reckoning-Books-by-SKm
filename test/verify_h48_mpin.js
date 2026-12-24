// h48 — RB Admin opens with an MPIN (or fingerprint / face in the Android app) instead of the password.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h47.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out48';
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const SEED = JSON.stringify({
  users: { ad:{ id:'ad', name:'Santhosh Kumar', username:'admin', email:'admin@reckoningbooks.local', role:'admin', plan:'lifetime' },
    u1:{ id:'u1', name:'Ravi Kumar', username:'ravi', role:'user', plan:'free' } },
  usernames: { admin:{ email:'admin@reckoningbooks.local' } },
  supportTickets: { w1:{ id:'w1', type:'subscription_payment', userId:'u1', userName:'Ravi Kumar', paymentId:'pay_NEW', status:'open', createdAt:'2026-12-04T08:00:00Z' } },
  settings: { subscription:{ enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, graceDays:1 } },
});
// runs before the app on every load: the database, a saved sign-in (after the first visit) and, if asked, the phone's fingerprint reader
function init(seed){
  window.__liveMock = true; window.__fsStore = JSON.parse(seed);
  if(localStorage.getItem('__mu')) window.__mockUser = { uid:'ad', email:'admin@reckoningbooks.local', async reauthenticateWithCredential(){} };
  if(localStorage.getItem('__bio')) window.RBNative = { available: () => true, authenticate: () => { window.__bioAsked = (window.__bioAsked||0) + 1; setTimeout(() => window.rbNativeAuth(localStorage.getItem('__bioOk')==='1', localStorage.getItem('__bioOk')==='1' ? 'ok' : 'cancel'), 60); } };
}
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const txt = (page, sel) => page.evaluate((s)=>(document.querySelector(s)||{}).textContent||'', sel);
async function pin(page, digits){ for(const d of digits){ await page.click(`#rbaLock [data-rbl="${d}"]`); } await wait(page, 700); }
const shot = (page, n) => page.screenshot({ path: `${OUT}/${n}.png` });
async function reopen(page){ await page.evaluate(()=>localStorage.setItem('__mu','1')); await page.reload({ waitUntil:'domcontentloaded' }); await page.waitForFunction(()=>typeof screen!=='undefined' && screen!=='loading'); await wait(page, 1500); }

(async () => {
  // ---------- before: reopening RB Admin needed the password ----------
  { const { browser, page } = await open(BEFORE, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 }, query:'?app=admin', secure:true, initScript: init, initArg: SEED });
    await page.evaluate(()=>{ localStorage.setItem('rb_lastActivity', String(Date.now() - 20*60000)); });
    await reopen(page);
    ok(await page.evaluate(()=>screen==='login') && /inactivity/.test(await page.textContent('#app')), 'before: after a while away RB Admin asked for the full password again');
    await shot(page, 'before_password_again'); await browser.close(); }
  const { browser, page, errors } = await open(AFTER, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 }, query:'?app=admin', secure:true, initScript: init, initArg: SEED });
  await page.evaluate(()=>{ const a = firebase.auth(); a.signInWithEmailAndPassword = async (email, p)=>{ if(p!=='Admin#Pass1') throw Object.assign(new Error('x'), { code:'auth/invalid-credential' }); const u = { uid:'ad', email, async reauthenticateWithCredential(){} }; a.currentUser = u; return { user:u }; }; });
  // ---------- first time: password once, then choose the MPIN ----------
  await page.fill('#authUsername','admin'); await page.fill('#authPassword','Admin#Pass1'); await page.click('#authSubmitBtn'); await wait(page, 1500);
  ok(/Set up quick sign-in/.test(await txt(page, '#rbaLock')), 'after the first password sign-in, RB Admin offers to set an MPIN');
  await shot(page, 'after_1_setup');
  await pin(page, '111111');
  ok(/Too easy to guess/.test(await txt(page, '#rbaLock')), 'an easy MPIN (111111) is refused');
  await pin(page, '950595');
  ok(/Confirm your MPIN/.test(await txt(page, '#rbaLock')), 'asks to confirm');
  await pin(page, '950596');
  ok(/didn’t match/.test(await txt(page, '#rbaLock')), 'a mismatch starts again');
  await pin(page, '950595'); await pin(page, '950595');
  ok(!await page.$('#rbaLock') && !!await page.$('.rba .ra-nav'), 'MPIN set — straight into RB Admin');
  const rec = await page.evaluate(()=>localStorage.getItem('rb_admin_mpin'));
  ok(rec && !rec.includes('950595') && JSON.parse(rec).iter >= 200000 && JSON.parse(rec).uid==='ad', 'stored only as a salted hash on this phone (the digits are not kept)');
  ok(await page.evaluate(()=>Object.values(__fsStore.auditLog||{}).some(a=>a.action==='mpin_set')), 'Audit Log notes that the MPIN was set');
  // ---------- next time: MPIN instead of the password ----------
  await page.evaluate(()=>{ localStorage.setItem('rb_lastActivity', String(Date.now() - 20*60000)); });   // even after a long time away
  await reopen(page);
  ok(/Welcome back, Administrator/.test(await txt(page, '#rbaLock')) && await page.evaluate(()=>screen!=='login'), 'reopening RB Admin asks for the MPIN — not the password (even after a long time away)');
  ok(await page.evaluate(()=>!rbaLoadedAt), 'nothing is loaded behind the lock');
  await shot(page, 'after_2_lock');
  await pin(page, '123456');
  ok(/Wrong MPIN — 4 tries left/.test(await txt(page, '#rbaLock')), 'wrong MPIN: “4 tries left”');
  ok(await page.evaluate(()=>window.rbBack()) && !!await page.$('#rbaLock'), 'the phone’s back button cannot skip the lock');
  await pin(page, '950595');
  ok(!await page.$('#rbaLock') && /Good (morning|afternoon|evening), Administrator/.test(await txt(page, '.ra-hero')), 'right MPIN opens RB Admin');
  await wait(page, 800);
  ok(await page.evaluate(()=>rbaLoadedAt>0) && /1 Pro payment to approve/.test(await txt(page, '.ra-needs')), 'data loads once unlocked');
  // ---------- locks again by itself ----------
  await page.evaluate(()=>{ rbaHiddenAt = Date.now() - 2*60000; document.dispatchEvent(new Event('visibilitychange')); }); await wait(page, 300);
  ok(/Welcome back/.test(await txt(page, '#rbaLock')), 'locks after the app was in the background for over a minute');
  await pin(page, '950595');
  await page.evaluate(()=>idleSignOut()); await wait(page, 300);
  ok(!!await page.$('#rbaLock') && await page.evaluate(()=>!!currentUser), '15 minutes without use: locks with the MPIN instead of signing out');
  await pin(page, '950595');
  // ---------- More → Security ----------
  await page.click('.ra-nav button:nth-child(5)'); await wait(page);
  ok(/Change MPIN/.test(await txt(page, '.ra-main')) && /Lock now/.test(await txt(page, '.ra-main')), 'More → Security: Change MPIN, Lock now');
  await page.click('[data-rba="pinChange"]'); await wait(page);
  await pin(page, '000000');
  ok(/not your current MPIN/.test(await txt(page, '#rbaLock')), 'change MPIN: the current one is checked first');
  await pin(page, '950595'); await pin(page, '270481'); await pin(page, '270481');
  ok(!await page.$('#rbaLock'), 'new MPIN saved');
  await page.click('[data-rba="lockNow"]'); await wait(page);
  await pin(page, '950595');
  ok(/Wrong MPIN/.test(await txt(page, '#rbaLock')), 'the old MPIN no longer works');
  await pin(page, '270481');
  ok(!await page.$('#rbaLock'), 'the new MPIN works');
  ok(errors.length===0, 'no script errors: ' + errors.join(' | '));
  // ---------- fingerprint / face (RB Admin Android app 1.1) ----------
  await page.evaluate(()=>{ localStorage.setItem('__bio','1'); localStorage.setItem('__bioOk','1'); });
  await reopen(page);
  ok(/Welcome back/.test(await txt(page, '#rbaLock')) && !await page.$('#rbaLock [data-rbl="bio"]'), 'fingerprint is off until you turn it on');
  await pin(page, '270481');
  await page.click('.ra-nav button:nth-child(5)'); await wait(page);
  await page.click('[data-rba-bio]'); await wait(page, 500);
  ok(await page.evaluate(()=>localStorage.getItem('rb_admin_bio')==='1') && await page.isChecked('[data-rba-bio]'), 'More → “Fingerprint / face unlock” turned on (after one scan)');
  await page.evaluate(()=>{ document.querySelector('[data-rba-bio]').closest('.ra-card, .ra-list, section, div').scrollIntoView({block:'center'}); document.querySelectorAll('#toastHost > *').forEach(t=>t.remove()); }); await wait(page, 300);
  await shot(page, 'after_3_more_security');
  await reopen(page);
  ok(await page.evaluate(()=>!document.getElementById('rbaLock')) && await page.evaluate(()=>window.__bioAsked>=1), 'reopening: the fingerprint prompt appears by itself and unlocks');
  await page.evaluate(()=>localStorage.setItem('__bioOk','0')); await page.evaluate(()=>rbaLockNow()); await wait(page, 600);
  ok(!!await page.$('#rbaLock [data-rbl="bio"]') && !!await page.$('#rbaLock'), 'fingerprint cancelled: the MPIN keypad (with a fingerprint key) stays');
  await shot(page, 'after_4_lock_fingerprint');
  await pin(page, '270481');
  // ---------- too many wrong MPINs, and Forgot MPIN ----------
  await page.evaluate(()=>{ localStorage.removeItem('__bio'); rbaLockNow(); }); await wait(page, 300);
  for(let i=0;i<5;i++) await pin(page, '111222');
  ok(await page.evaluate(()=>screen==='login' && !currentUser) && /5 wrong MPIN attempts/.test(await page.textContent('#app')), '5 wrong MPINs: signed out — the password is needed');
  ok(await page.evaluate(()=>!localStorage.getItem('rb_admin_mpin') && Object.values(__fsStore.auditLog||{}).some(a=>a.action==='mpin_locked_out')), 'MPIN removed from the phone + Audit Log entry');
  await page.evaluate(()=>{ const a = firebase.auth(); a.signInWithEmailAndPassword = async (email)=>{ const u = { uid:'ad', email, async reauthenticateWithCredential(){} }; a.currentUser = u; return { user:u }; }; });
  await page.fill('#authUsername','admin'); await page.fill('#authPassword','Admin#Pass1'); await page.click('#authSubmitBtn'); await page.waitForSelector('#rbaLock', { timeout:15000 }).catch(() => {}); await wait(page, 300);
  ok(/Set up quick sign-in/.test(await txt(page, '#rbaLock')), 'after the password, a new MPIN can be chosen');
  await pin(page, '481516'); await pin(page, '481516');
  await page.evaluate(()=>rbaLockNow()); await wait(page, 300);
  await page.click('#rbaLock [data-rbl="forgot"]'); await wait(page, 800);
  ok(await page.evaluate(()=>screen==='login' && !localStorage.getItem('rb_admin_mpin')), '“Forgot MPIN?” signs out and clears the MPIN');
  await browser.close();
  // ---------- the normal website is not affected ----------
  { const { browser, page, errors } = await open(AFTER, { secure:true, initScript: init, initArg: SEED });
    await page.evaluate(()=>localStorage.setItem('__mu','1')); await page.reload({ waitUntil:'domcontentloaded' }); await page.waitForFunction(()=>typeof screen!=='undefined' && screen!=='loading'); await page.waitForTimeout(1500);
    ok(!await page.$('#rbaLock') && await page.evaluate(()=>screen==='gateway'), 'normal website: no MPIN screen');
    ok(errors.length===0, 'normal website: no errors ' + errors.join(' | ')); await browser.close(); }
  console.log(`h48 RB Admin MPIN: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
