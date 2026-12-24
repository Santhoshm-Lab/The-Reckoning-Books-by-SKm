// h52 — RB Admin alerts (notification centre, permissions, background-check hand-off) + the accounting app on phones.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h51.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out52';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const ago = ms => new Date(Date.now() - ms).toISOString();
const SEED = JSON.stringify({
  users: { ad:{ id:'ad', name:'Santhosh Kumar', username:'admin', email:'admin@reckoningbooks.local', role:'admin', plan:'lifetime', diLastSeen:{} },
    sup:{ id:'sup', name:'Meena Support', username:'meena', role:'support', groupName:"Meena's team", diLastSeen:{} }, u1:{ id:'u1', name:'Ravi Kumar', username:'ravi', role:'user', plan:'free', createdAt: ago(5*86400e3) } },
  usernames: { admin:{ email:'admin@reckoningbooks.local' } },
  interchangeThreads: { admin_sup:{ id:'admin_sup', type:'admin', groupOwnerId:'sup', supportName:'Meena Support', lastSenderId:'ad', lastMessageText:'ok', updatedAt: ago(3600e3) } },
  settings: { subscription:{ enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, graceDays:1 } },
});
function init(seed){
  window.__liveMock = true; window.__fsStore = JSON.parse(seed);
  window.__native = { calls:[] };
  if(localStorage.getItem('__native14')){
    const st = { mic:'ask', notif:'ask' };
    window.RBNative = { available:()=>false, authenticate(){}, version:()=> '1.4',
      notify:(t,b)=>window.__native.calls.push(['notify',t,b]), setAuth:(j)=>window.__native.calls.push(['setAuth',JSON.parse(j)]), clearAuth:()=>window.__native.calls.push(['clearAuth']),
      markChecked:(t)=>window.__native.calls.push(['markChecked',t]), micStatus:()=>st.mic, notifStatus:()=>st.notif, bgStatus:()=>true,
      requestMic:()=>{ window.__native.calls.push(['requestMic']); }, requestNotif:()=>{ window.__native.calls.push(['requestNotif']); }, openSettings(){}, saveFile(){} };
    window.__setPerm = (k,v)=>{ st[k] = v; };
  }
}
async function rbAdmin(file, native){
  const h = await open(file, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 }, query:'?app=admin', secure:true, initScript:init, initArg:SEED });
  const { page } = h;
  if(native){ await page.evaluate(() => localStorage.setItem('__native14','1')); await page.reload({ waitUntil:'domcontentloaded' }); await page.waitForFunction(() => typeof screen!=='undefined' && screen!=='loading'); }
  await page.evaluate(() => { const a = firebase.auth(); a.signInWithEmailAndPassword = async (email) => { const u = { uid:'ad', email, refreshToken:'RT-secret-123', metadata:{ lastSignInTime: new Date().toUTCString() } }; a.currentUser = u; return { user:u }; }; });
  await page.fill('#authUsername','admin'); await page.fill('#authPassword','x'); await page.click('#authSubmitBtn'); await page.waitForTimeout(1200);
  await page.waitForSelector('#rbaLock', { timeout:15000 }).catch(() => {}); // the MPIN offer can come a moment later on a busy computer
  await page.evaluate(() => { if(document.getElementById('rbaLock')) RBL_ACT.skip(); }); await page.waitForTimeout(1200);
  return h;
}
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const calls = (page, k) => page.evaluate((k) => window.__native.calls.filter(c => c[0]===k), k);
(async () => {
  // ---------- before ----------
  { const { browser, page } = await rbAdmin(BEFORE, false);
    ok(!await page.$('.ra-bell'), 'before: no alerts bell in RB Admin');
    await page.screenshot({ path:`${OUT}/before_1_rbadmin_home.png` }); await browser.close(); }
  // ---------- RB Admin alerts ----------
  const { browser, page, errors } = await rbAdmin(AFTER, true);
  ok(!!await page.$('.ra-bell'), '🔔 bell in the header');
  ok(await page.evaluate(() => rbAlertFeed().length === 0), 'first run: what already exists is not announced');
  const sa = await calls(page, 'setAuth');
  ok(sa.length >= 1 && sa[0][1].refreshToken === 'RT-secret-123' && sa[0][1].projectId === 'reckoning-books' && sa[0][1].prefs.p_pay === true, 'the Android app gets the sign-in for background checks (with alert choices)');
  ok(!!await page.$('.ra-permcard') && /Allow alerts/.test(await page.textContent('.ra-permcard')) && /Allow microphone/.test(await page.textContent('.ra-permcard')), 'Home: “Turn on alerts and voice messages” card');
  await page.screenshot({ path:`${OUT}/after_1_rbadmin_home_permissions.png` });
  await page.click('.ra-permcard [data-rba="askMic"]'); await page.click('.ra-permcard [data-rba="askNotif"]'); await wait(page);
  ok((await calls(page, 'requestMic')).length === 1 && (await calls(page, 'requestNotif')).length === 1, 'Allow buttons ask Android for the microphone and notifications');
  await page.evaluate(() => { __setPerm('mic','granted'); rbNativePerm('mic', true); }); await wait(page, 300);
  ok(/Microphone allowed/.test(await page.textContent('#toastHost')), 'answer comes back to the page');
  // new Pro payment
  await page.evaluate(() => { __fsStore.supportTickets = { p1:{ id:'p1', type:'subscription_payment', userId:'u1', userName:'Ravi Kumar', paymentId:'pay_X', amountPaid:299, status:'open', createdAt:new Date().toISOString() } }; });
  await page.evaluate(() => rbaLoad(true)); await wait(page, 900);
  ok(await page.evaluate(() => rbAlertFeed()[0] && /New Pro payment/.test(rbAlertFeed()[0].t)), 'new Pro payment → alert');
  ok(/1/.test(await page.textContent('.ra-bell-n')), 'bell shows 1 new');
  ok(/New Pro payment/.test(await page.textContent('#toastHost')), 'app on screen: banner + chime');
  // a chat message while the app is in the background
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable:true, get:()=>true }); });
  await page.evaluate(() => db.collection('interchangeThreads').doc('admin_sup').set({ lastSenderId:'sup', lastSenderName:'Meena Support', lastMessageText:'Please add 2 seats', updatedAt:new Date().toISOString() }, { merge:true })); await wait(page, 1500);
  const nt = await calls(page, 'notify');
  ok(nt.some(c => /Meena Support/.test(c[1]) && /2 seats/.test(c[2])), 'app in the background: phone notification for the new chat message');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable:true, get:()=>false }); });
  // sign-up and deletion request
  await page.evaluate(() => { __fsStore.users.u9 = { id:'u9', name:'Kavya Rao', username:'kavya', role:'user', plan:'free', createdAt:new Date().toISOString() }; __fsStore.supportTickets.d1 = { id:'d1', type:'account_deletion', userId:'u1', userName:'Ravi Kumar', status:'open', createdAt:new Date().toISOString() }; });
  await page.evaluate(() => rbaLoad(true)); await wait(page, 900);
  const kinds = await page.evaluate(() => rbAlertFeed().map(x=>x.kind));
  ok(kinds.includes('p_user') && kinds.includes('p_del') && kinds.includes('p_chat') && kinds.includes('p_pay'), 'alerts for sign-ups, deletion requests, chats and payments');
  // notification centre
  await page.click('.ra-bell'); await wait(page);
  ok(/Alerts/.test(await page.textContent('.ra-top h1')) && (await page.$$('.ra-al.is-new')).length >= 4, 'notification centre lists them, newest first');
  await page.screenshot({ path:`${OUT}/after_2_rbadmin_alerts.png` });
  const payIdx = await page.evaluate(() => rbAlertFeed().findIndex(x => x.kind==='p_pay'));
  await page.click(`[data-rba="alertOpen"][data-v="${payIdx}"]`); await wait(page);
  ok(await page.evaluate(() => rbaTab==='pay' && rbaPayView==='waiting'), 'tap an alert → straight to the right screen (Money → waiting)');
  // settings
  await page.evaluate(() => RBA_ACT.sub('notify')); await wait(page);
  ok(/Microphone/.test(await page.textContent('.ra-main')) && /Check every 15 minutes/.test(await page.textContent('.ra-main')) && /Pro payments/.test(await page.textContent('.ra-main')), 'Notifications & permissions screen');
  await page.screenshot({ path:`${OUT}/after_3_rbadmin_notify_settings.png` });
  await page.click('[data-rba="alertPref"][data-v="p_user"]'); await wait(page, 300);
  ok(await page.evaluate(() => rbAlertPrefs().p_user === false) && (await calls(page,'setAuth')).slice(-1)[0][1].prefs.p_user === false, 'turning a type off is passed to the background checks too');
  await page.evaluate(() => { __fsStore.users.u10 = { id:'u10', name:'Arun', username:'arun', role:'user', createdAt:new Date().toISOString() }; }); await page.evaluate(() => rbaLoad(true)); await wait(page, 800);
  ok(await page.evaluate(() => !rbAlertFeed().some(x => x.id==='user:u10')), '…and that type is no longer announced');
  // tapping a phone notification opens the right place
  await page.evaluate(() => rbNativeGo('chats')); await wait(page);
  ok(await page.evaluate(() => rbaTab==='chats'), 'notification tap (Chats) opens Chats');
  // microphone permission before recording
  await page.evaluate(() => { __setPerm('mic','ask'); window.__native.calls = []; });
  await page.click('[data-rba="chat"][data-v="sup"]'); await wait(page, 700);
  await page.click('[data-rba="voice"]'); await wait(page, 400);
  ok((await calls(page,'requestMic')).length === 1 && !await page.$('.rb-rec'), 'no microphone permission yet → asks for it first');
  // sign-out removes the hand-over
  await page.evaluate(() => performFullLogout()); await wait(page, 500);
  ok((await calls(page,'clearAuth')).length >= 1, 'signing out removes the sign-in from the phone');
  ok(errors.length === 0, 'RB Admin: no errors ' + errors.join(' | '));
  await browser.close();
  // ---------- the accounting app on a phone ----------
  async function books(file, vp, ctx){
    const h = await open(file, { viewport: vp, ctx });
    await h.page.evaluate(async () => {
      __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
      await ensureSkDemoCompany(); const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c; delete __fsStore.companies.co_skdemo;
      try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
      await loadFeatureFlags(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1)));
      const b=[...document.querySelectorAll('button')].find(x=>/FY 2026-27/.test(x.textContent)); if(b) b.click(); tourStep=-1; modal=null; render(); });
    await h.page.waitForTimeout(800); return h;
  }
  { const { browser, page } = await books(BEFORE, { width:390, height:844 }, { isMobile:true, hasTouch:true, deviceScaleFactor:2 });
    await page.evaluate(() => { view='daybook'; render(); }); await wait(page, 600); await page.screenshot({ path:`${OUT}/before_2_phone_daybook.png` });
    ok(await page.evaluate(() => [...document.querySelectorAll('.stat .val')].some(v => v.scrollWidth > v.parentElement.clientWidth)), 'before: a big amount was cut off in its tile');
    await browser.close(); }
  { const { browser, page, errors } = await books(AFTER, { width:390, height:844 }, { isMobile:true, hasTouch:true, deviceScaleFactor:2 });
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.rb-bnav')).display==='flex' && document.body.classList.contains('rb-has-bnav')), 'phone: bottom bar (Home · Day Book · ＋ · Reports · More)');
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.titlebar .tb-short')).display!=='none' && document.querySelector('.titlebar .tb-short').textContent==='Sri Lakshmi Traders' && getComputedStyle(document.querySelector('.titlebar .tb-full')).display==='none'), 'phone header shows just the company name');
    await page.click('[data-rb-bn="daybook"]'); await wait(page, 600);
    ok(await page.evaluate(() => view==='daybook') && await page.evaluate(() => document.querySelector('[data-rb-bn="daybook"]').classList.contains('is-on')), 'bottom bar: Day Book');
    ok(await page.evaluate(() => [...document.querySelectorAll('.stat .val')].every(v => v.scrollWidth <= v.parentElement.clientWidth + 1)), 'big amounts fit their tiles');
    await page.screenshot({ path:`${OUT}/after_4_phone_daybook.png` });
    await page.click('.rb-bnav-plus'); await wait(page, 600);
    ok(await page.evaluate(() => view==='voucher'), '＋ opens a new voucher');
    await page.screenshot({ path:`${OUT}/after_5_phone_voucher.png` });
    for(const v of ['reports:incomeStatement','gst','dashboard']){
      await page.evaluate((v) => { const [a,b] = v.split(':'); view=a; reportsSelected=b||null; render(); window.scrollTo(0,0); }, v); await wait(page, 700);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${v}: no sideways scrolling of the page`);
      if(v.startsWith('reports')) await page.screenshot({ path:`${OUT}/after_6_phone_pl.png` });
      if(v==='gst') await page.screenshot({ path:`${OUT}/after_7_phone_gst.png` });
    }
    await page.click('[data-rb-bn="more"]'); await wait(page, 400);
    ok(await page.evaluate(() => document.getElementById('mobileNavBtn').getAttribute('aria-expanded')==='true' || document.body.classList.contains('mobile-nav-open') || !!document.querySelector('.sidebar.open, #appSidebar.open, .is-open#appSidebar')), 'More opens the full menu');
    ok(errors.length === 0, 'phone: no errors ' + errors.join(' | '));
    await browser.close(); }
  { const { browser, page } = await books(AFTER, { width:1366, height:860 });
    ok(await page.evaluate(() => getComputedStyle(document.querySelector('.rb-bnav')).display==='none' && getComputedStyle(document.querySelector('.titlebar .tb-full')).display!=='none'), 'computer: unchanged (no bottom bar, full title)');
    await browser.close(); }
  console.log(`h52 alerts + phone: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
