// h50 — chat next level (Data Interchange + RB Admin) · Administrator god control · RB Admin next level.
const { open } = require('./harness'); const fs = require('fs'); const path = require('path');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h49.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out50';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const section = t => console.log('— ' + t);
const ago = ms => new Date(Date.now() - ms).toISOString();
const PNG = [path.join(__dirname, '..', 'out49', 'after_10_pay_page.png'), path.join(__dirname, '..', 'og-image.png')].find(f => fs.existsSync(f)); // any picture will do for sending a photo
const SEED = {
  users: {
    ad: { id:'ad', name:'Santhosh Kumar', username:'admin', email:'admin@reckoningbooks.local', role:'admin', plan:'lifetime', diLastSeen:{} },
    sup: { id:'sup', name:'Meena Support', username:'meena', role:'support', plan:'paid', planExpiry:'2027-03-01', groupName:"Meena's team", groupUserLimit:5, diLastSeen:{}, lastActiveAt: ago(60e3) },
    sup2: { id:'sup2', name:'Arjun Support', username:'arjun', role:'support', plan:'paid', planExpiry:'2027-03-01', groupName:"Arjun's team", diLastSeen:{} },
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', usernameLower:'ravi', role:'user', plan:'free', groupOwnerId:'sup', createdAt: ago(3600e3) },
    u2: { id:'u2', name:'Priya Shop', username:'priya', role:'user', plan:'free', createdAt: ago(5*86400e3) },
  },
  usernames: { admin:{ email:'admin@reckoningbooks.local' }, ravi:{ email:'ravi@x.in', uid:'u1' } },
  companies: { c1: { id:'c1', name:'Ravi Stores', ownerId:'u1', groupId:'sup', ledgers:[], vouchers:[] }, c2: { id:'c2', name:'Priya Textiles', ownerId:'u2', groupId:null, ledgers:[], vouchers:[] } },
  interchangeThreads: {
    admin_sup: { id:'admin_sup', type:'admin', groupOwnerId:'sup', supportName:'Meena Support', groupName:"Meena's team", lastSenderId:'sup', lastSenderName:'Meena Support', lastMessageText:'Can you add 3 seats?', updatedAt: ago(7200e3) },
    admin_sup2: { id:'admin_sup2', type:'admin', groupOwnerId:'sup2', supportName:'Arjun Support', groupName:"Arjun's team", lastSenderId:'sup2', lastMessageText:'Hi', updatedAt: ago(9000e3) },
  },
  interchangeMessages: {
    m1: { threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', senderId:'sup', senderName:'Meena Support', senderRole:'support', text:'Can you add 3 seats?', attachments:[], topic:'general', createdAt: ago(7300e3) },
    m2: { threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', senderId:'ad', senderName:'Administrator', senderRole:'admin', text:'Sure, give me a minute', attachments:[], topic:'general', createdAt: ago(7200e3) },
  },
  errorLog: { e1:{ id:'e1', message:'TypeError: x is undefined', at: ago(5*60e3), userName:'Priya Shop' }, e2:{ id:'e2', message:'Network failed', at: ago(9*60e3) }, e3:{ id:'e3', message:'Quota', at: ago(20*60e3) } },
  supportTickets: { del1: { id:'del1', type:'account_deletion', userId:'u1', userName:'Ravi Kumar', username:'ravi', subject:'Delete my account', message:'…', status:'open', createdAt: ago(86400e3) } },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, graceDays:1 } },
};
function initFakes(){
  window.__liveMock = true;
  try{ navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [{ stop(){} }] }); }catch(e){}
  window.MediaRecorder = class { constructor(){ this.mimeType = 'audio/webm;codecs=opus'; this.state = 'inactive'; } static isTypeSupported(t){ return /webm/.test(t); }
    start(){ this.state = 'recording'; } stop(){ this.state = 'inactive'; this.ondataavailable && this.ondataavailable({ data: new Blob([new Uint8Array(4000).fill(7)], { type:'audio/webm' }) }); setTimeout(() => this.onstop && this.onstop(), 10); } };
  window.__copied = ''; try{ navigator.clipboard.writeText = async (t) => { window.__copied = t; }; }catch(e){}
}
const wait = (p, ms) => p.waitForTimeout(ms || 400);
async function boot(file, o = {}) {
  const h = await open(file, { viewport: o.viewport || { width:1366, height:900 }, ctx: o.ctx, query: o.query || '', secure: true, initScript: initFakes, promptValue: o.prompt });
  await h.page.evaluate((s) => { for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; }, JSON.stringify(SEED));
  return h;
}
async function rbAdmin(file){
  const h = await boot(file, { query:'?app=admin', viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 }, prompt:'ravi' });
  const { page } = h;
  await page.evaluate(() => { const a = firebase.auth(); a.signInWithEmailAndPassword = async (email) => { const u = { uid:'ad', email, async reauthenticateWithCredential(){} }; a.currentUser = u; return { user:u }; }; });
  await page.fill('#authUsername', 'admin'); await page.fill('#authPassword', 'x'); await page.click('#authSubmitBtn'); await wait(page, 1200);
  await page.evaluate(() => { if (document.getElementById('rbaLock')) RBL_ACT.skip(); }); await wait(page, 1000);
  return h;
}
const shot = (page, n) => page.screenshot({ path: `${OUT}/${n}.png` });
const lastMine = (page) => page.evaluate(() => { const b = [...document.querySelectorAll('.ra-bub.me')].pop(); return b ? { id: b.id.replace('rbaM-',''), tick: (b.querySelector('.rb-tick')||{}).className || '', html: b.innerHTML } : null; });

(async () => {
  // ================= before =================
  section('before');
  {
    const { browser, page } = await rbAdmin(BEFORE);
    await page.click('.ra-nav button:nth-child(3)'); await page.click('[data-rba="chat"][data-v="sup"]'); await wait(page, 800);
    ok(!await page.$('[data-rba="voice"]') && !await page.$('[data-rbqr="open-rba"]'), 'before: RB Admin chat has no voice, photos or quick replies');
    await shot(page, 'before_1_rbadmin_chat');
    await page.evaluate(() => rbBack()); await page.click('.ra-nav button:nth-child(5)'); await wait(page);
    ok(!/Control room/.test(await page.textContent('.ra-main')), 'before: no Control room / Data desk');
    await browser.close();
  }
  // ================= RB Admin chat =================
  section('rb admin chat');
  const { browser, page, errors } = await rbAdmin(AFTER);
  ok(await page.evaluate(() => !!__fsStore.users.ad.lastActiveAt), 'presence: the Administrator’s “last active” is recorded');
  await page.click('.ra-nav button:nth-child(3)'); await wait(page);
  await page.click('[data-rba="chat"][data-v="sup"]'); await wait(page, 900);
  ok(/last seen/.test(await page.textContent('.ra-chat-who small')) || /online/.test(await page.textContent('.ra-chat-who small')), 'header shows online / last seen');
  await page.evaluate(() => db.collection('interchangeThreads').doc('admin_sup').set({ here: { sup: new Date().toISOString() } }, { merge:true })); await wait(page, 600);
  ok((await page.textContent('.ra-chat-who small')).trim() === 'online' && !!await page.$('.ra-online-dot'), 'Meena opens the chat → “online” with a green dot');
  await page.evaluate(() => db.collection('interchangeThreads').doc('admin_sup').set({ here: { sup: new Date(Date.now() - 2*3600e3).toISOString() } }, { merge:true })); await page.evaluate(() => { __fsStore.users.sup.lastActiveAt = new Date(Date.now()-2*3600e3).toISOString(); users.find(u=>u.id==='sup').lastActiveAt = __fsStore.users.sup.lastActiveAt; rbaRepaint(); }); await wait(page, 600);
  ok(/^last seen (today|yesterday) at /.test((await page.textContent('.ra-chat-who small')).trim()), 'later → “last seen today at …”');
  // send + ticks
  await page.fill('#rbaChatInput', 'Done — 3 seats added'); await page.click('[data-rba="sendChat"]'); await wait(page, 700);
  let lm = await lastMine(page);
  ok(/is-sent/.test(lm.tick), '✓ sent');
  const sentAt = await page.evaluate(() => Object.values(__fsStore.interchangeMessages).find(m => m.text === 'Done — 3 seats added').createdAt);
  await page.evaluate((at) => db.collection('interchangeThreads').doc('admin_sup').set({ dlv: { sup: at } }, { merge:true }), sentAt); await wait(page, 600);
  lm = await lastMine(page); ok(/is-dlv/.test(lm.tick), '✓✓ delivered when Meena’s app receives it');
  await page.evaluate((at) => db.collection('interchangeReceipts').add({ cursor:true, threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', topic:'general', upTo:at, uid:'sup', name:'Meena Support', seenAt:new Date().toISOString() }), sentAt); await wait(page, 700);
  lm = await lastMine(page); ok(/is-read/.test(lm.tick), 'blue ✓✓ when she reads it');
  await shot(page, 'after_1_rbadmin_chat_ticks');
  // message menu
  await page.click(`#rbaM-${lm.id}`); await wait(page);
  ok(!!await page.$('.ra-msgsheet') && /Edit/.test(await page.textContent('.ra-msgsheet')) && /Delete for everyone/.test(await page.textContent('.ra-msgsheet')), 'tap a message → react, reply, copy, forward, star, edit, info, delete');
  await shot(page, 'after_2_rbadmin_msg_menu');
  await page.click('.ra-msgsheet [data-v^="react:👍"]'); await wait(page, 600);
  ok(/👍/.test(await page.textContent(`#rbaM-${lm.id}`)), 'react 👍');
  await page.click(`#rbaM-${lm.id}`); await wait(page); await page.click(`.ra-msgsheet [data-v="copy|${lm.id}"]`); await wait(page);
  ok(await page.evaluate(() => window.__copied === 'Done — 3 seats added'), 'copy');
  await page.click(`#rbaM-${lm.id}`); await wait(page); await page.click(`.ra-msgsheet [data-v="star|${lm.id}"]`); await wait(page);
  ok(/⭐/.test(await page.textContent(`#rbaM-${lm.id} .ra-meta`)), 'star ⭐');
  await page.click(`#rbaM-${lm.id}`); await wait(page); await page.click(`.ra-msgsheet [data-v="edit|${lm.id}"]`); await wait(page);
  await page.fill('#rbaChatInput', 'Done — 4 seats added'); await page.click('[data-rba="sendChat"]'); await wait(page, 700);
  ok(/Done — 4 seats added/.test(await page.textContent(`#rbaM-${lm.id}`)) && /edited/.test(await page.textContent(`#rbaM-${lm.id}`)), 'edit within 15 minutes → “edited”');
  const oldId = await page.evaluate(() => Object.entries(__fsStore.interchangeMessages).find(([k,m]) => m.text === 'Sure, give me a minute')[0]);
  await page.click(`#rbaM-${oldId}`); await wait(page);
  ok(!/✎/.test(await page.textContent('.ra-msgsheet')), 'an older message (2 hours) can no longer be edited');
  await page.click(`.ra-msgsheet [data-v="info|${oldId}"]`); await wait(page);
  ok(/Message info/.test(await page.textContent('.rba')) && /Sent/.test(await page.textContent('.rb-sheet')), 'message info: sent / delivered / read');
  await page.click('[data-rbinfo="close"].rb-x'); await wait(page);
  // reply
  await page.click(`#rbaM-${oldId}`); await wait(page); await page.click(`.ra-msgsheet [data-v="reply|${oldId}"]`); await wait(page);
  ok(/Replying to/.test(await page.textContent('.ra-replybar')), 'reply bar');
  await page.fill('#rbaChatInput', 'Following up'); await page.click('[data-rba="sendChat"]'); await wait(page, 700);
  ok(await page.evaluate(() => { const m = Object.values(__fsStore.interchangeMessages).find(x => x.text === 'Following up'); return m && m.replyTo && /Sure/.test(m.replyTo.preview); }), 'reply is linked to the quoted message');
  // forward
  lm = await lastMine(page);
  await page.click(`#rbaM-${lm.id}`); await wait(page); await page.click(`.ra-msgsheet [data-v="fwd|${lm.id}"]`); await wait(page);
  ok(/Arjun Support/.test(await page.textContent('.rb-sheet')), 'forward: pick another conversation');
  await page.click('.rb-sheet [data-rbfwd="to"]:has-text("Arjun")'); await wait(page, 700);
  ok(await page.evaluate(() => Object.values(__fsStore.interchangeMessages).some(m => m.threadId === 'admin_sup2' && m.fwd === true && m.text === 'Following up')), 'forwarded copy lands in Arjun’s chat marked “Forwarded”');
  // delete for everyone
  await page.click(`#rbaM-${lm.id}`); await wait(page); await page.click(`.ra-msgsheet [data-v="del|${lm.id}"]`); await wait(page);
  await page.click('[data-rba="confirmOk"]'); await wait(page, 700);
  ok(/This message was deleted/.test(await page.textContent('#rbaMsgs')), 'delete for everyone');
  // photo + voice
  await page.setInputFiles('#rbaFile', PNG); await wait(page, 900);
  ok(!!await page.$('.ra-pending .ra-chip img'), 'photo shows a preview before sending');
  await page.click('[data-rba="sendChat"]'); await wait(page, 800);
  ok(await page.evaluate(() => Object.values(__fsStore.interchangeMessages).some(m => m.threadId === 'admin_sup' && (m.attachments||[]).some(a => /^image\//.test(a.mimeType)))), 'photo sent');
  await page.click('[data-rba="voice"]'); await wait(page, 1300);
  ok(!!await page.$('.rb-rec') && /Recording/.test(await page.textContent('.rb-rec')), 'voice: recording bar with a timer');
  await shot(page, 'after_3_rbadmin_recording');
  await page.click('[data-rbvoice="send"]'); await wait(page, 900);
  ok(await page.evaluate(() => Object.values(__fsStore.interchangeMessages).some(m => (m.attachments||[]).some(a => a.voice && a.mimeType === 'audio/webm' && /^data:audio\/webm;base64,/.test(a.dataUrl)))), 'voice message sent');
  ok(!!await page.$('#rbaMsgs .rb-voice audio'), 'voice message plays in the chat');
  // quick replies
  await page.click('[data-rbqr="open-rba"]'); await wait(page);
  ok(/Quick replies/.test(await page.textContent('.rb-qr')), '⚡ quick replies open');
  await shot(page, 'after_4_rbadmin_quick_replies');
  await page.click('.rb-qr [data-rbqr="use"][data-i="1"]'); await wait(page);
  ok(/screenshot/.test(await page.inputValue('#rbaChatInput')), 'tap one → it is in the message box');
  await page.fill('#rbaChatInput', 'Your GST return is ready to file.'); await page.click('[data-rbqr="open-rba"]'); await wait(page); await page.click('[data-rbqr="add"]'); await wait(page, 500);
  ok(await page.evaluate(() => (__fsStore.users.ad.quickReplies||[])[0] === 'Your GST return is ready to file.'), 'save a new quick reply (kept on the Administrator’s account)');
  // search
  await page.click('[data-rba="chatSearch"]'); await wait(page); await page.fill('#rbaChatFind', 'seats'); await wait(page, 400);
  ok(/found/.test(await page.textContent('.ra-chatsearch')) && (await page.$$('#rbaMsgs .ra-bub')).length >= 1 && !/Following up/.test(await page.textContent('#rbaMsgs')), 'search inside the chat');
  await page.evaluate(() => rbBack()); await wait(page);
  // ================= Control room =================
  section('control room');
  await page.evaluate(() => rbaLoad(true)); await wait(page, 900);
  await page.click('.ra-nav button:nth-child(1)'); await wait(page);
  ok(/online now/.test(await page.textContent('.ra-live')) && /errors · 1h/.test(await page.textContent('.ra-live')), 'Home: live strip (online now, errors, sign-ups)');
  ok(/3 errors in the last hour/.test(await page.textContent('.ra-needs')) && /1 account deletion request/.test(await page.textContent('.ra-needs')), 'Home: alerts in “Needs you”');
  await shot(page, 'after_5_rbadmin_home');
  await page.click('.ra-nav button:nth-child(5)'); await wait(page); await page.click('[data-rba="sub"][data-v="control"]'); await wait(page, 500);
  ok(/Online now/.test(await page.textContent('.ra-main')) && /Emergency switches/.test(await page.textContent('.ra-main')), 'Control room opens');
  await page.click('[data-rbsw="maintenance"]'); await wait(page, 600);
  ok(await page.evaluate(() => __fsStore.settings.platform && __fsStore.settings.platform.maintenance === true), 'maintenance mode ON');
  await page.fill('#rbaMaintMsg', 'Back at 6 pm'); await page.click('[data-rbsw="msg"]'); await wait(page, 500);
  await page.click('[data-rbsw="signupsOff"]'); await wait(page, 500);
  ok(await page.evaluate(() => __fsStore.settings.platform.signupsOff === true && __fsStore.settings.platform.maintenanceMsg === 'Back at 6 pm'), 'pause sign-ups + maintenance message');
  await shot(page, 'after_6_rbadmin_control');
  await page.click('[data-rbsw="signout"]'); await wait(page, 500);
  ok(await page.evaluate(() => !!__fsStore.settings.platform.signOutAllAt), 'sign everyone out');
  ok(await page.evaluate(() => Object.values(__fsStore.auditLog||{}).filter(a => a.action === 'platform_switch').length >= 3), 'every switch is in the Audit Log');
  // ================= Data desk =================
  section('data desk');
  await page.evaluate(() => rbBack()); await page.click('[data-rba="sub"][data-v="datadesk"]'); await wait(page, 900);
  ok(/Ravi Kumar/.test(await page.textContent('.ra-main')) && /owns 1 company/.test(await page.textContent('.ra-main')), 'deletion request listed');
  await shot(page, 'after_7_rbadmin_datadesk');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-rbdesk="export"][data-u="u1"]')]);
  const exp = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok(exp.account.username === 'ravi' && exp.companiesOwned.length === 1 && exp.companiesOwned[0].name === 'Ravi Stores', 'export their data (JSON)');
  await page.selectOption('#rbaDeskCo', 'c2'); await wait(page, 400);
  await page.click('[data-rbdesk="freeze"][data-c="c2"]'); await wait(page, 600);
  ok(await page.evaluate(() => __fsStore.companies.c2.frozen === true), 'freeze a company');
  await page.click('[data-rbdesk="delete"][data-u="u1"]'); await wait(page, 900);
  ok(await page.evaluate(() => !__fsStore.users.u1 && !__fsStore.companies.c1 && !__fsStore.usernames.ravi && __fsStore.supportTickets.del1.status === 'resolved'), 'delete account + companies (after typing the username); request resolved');
  ok(await page.evaluate(() => Object.values(__fsStore.auditLog).some(a => a.action === 'account_deleted' && /their own request/.test(a.detail))), 'deletion recorded in the Audit Log');
  // ================= View as =================
  section('view as');
  await page.click('.ra-nav button:nth-child(4)'); await wait(page);
  await page.evaluate(() => { rbaSheet = { kind:'user', id:'u2' }; rbaRepaint(); }); await wait(page);
  ok(/View as Priya/.test(await page.textContent('.rba')) && /Last active/.test(await page.textContent('.rba')), 'user sheet: “View as” and last active');
  await page.click('[data-rba="viewAs"]'); await wait(page, 900);
  ok(/Priya Textiles/.test(await page.textContent('.rb-va')), 'their companies are listed');
  await page.click('[data-rbva="open"][data-c="c2"]'); await wait(page, 1200);
  ok(await page.evaluate(() => screen === 'app' && adminViewOnlyCompanyId === 'c2' && isReadOnlyMode()), 'opens their books read-only');
  ok(/as Priya Shop sees it/.test(await page.textContent('#app')), 'banner: “as Priya Shop sees it”');
  ok(await page.evaluate(() => Object.values(__fsStore.auditLog).some(a => a.action === 'view_as_user')), 'the look is in the Audit Log');
  ok(errors.length === 0, 'RB Admin: no errors ' + errors.join(' | '));
  await browser.close();
  // ================= Data Interchange (Support user on a computer) =================
  section('data interchange');
  {
    const { browser, page, errors } = await boot(AFTER);
    await page.evaluate(() => { Object.assign(__fsStore.interchangeThreads.admin_sup, { here: { ad: new Date().toISOString() }, lastSenderId:'ad', lastSenderName:'Administrator', updatedAt: new Date(Date.now()-60000).toISOString() }); });
    await page.evaluate(async () => { currentUser = { ...__fsStore.users.sup, isAdmin:true }; modal = null; screen = 'gateway'; renderGateway(); startInterchangePoll(); diOpen = true; diTab = 'admin'; dxLoadAll(); diRerender(); });
    await wait(page, 1200);
    ok(/online/.test(await page.textContent('.dx-top-t div span')), 'DI header: Administrator is online');
    ok(await page.evaluate(() => !!(__fsStore.interchangeThreads.admin_sup.dlv || {}).sup), 'opening the app marks the Administrator’s message delivered');
    ok(!!await page.$('[data-rbvoice="start-di"]') && !!await page.$('label[for="diCamInput"]'), 'composer: 🎤 voice and 📷 camera');
    await page.fill('#diInputBox', 'Thanks!'); await page.keyboard.press('Enter'); await wait(page, 700);
    const mine = await page.evaluate(() => { const els = [...document.querySelectorAll('.dx-msg.is-mine')]; const b = els.pop(); return b ? { id: b.id.replace('diMsg-',''), tick: (b.querySelector('.rb-tick')||{}).className||'', acts: [...b.querySelectorAll('.dx-actions button')].map(x=>x.getAttribute('aria-label')) } : null; });
    ok(mine && /rb-tick/.test(mine.tick), 'DI: ticks on my messages');
    ok(mine && ['Forward','Star','Copy','Message info','Edit'].every(a => mine.acts.includes(a)), 'DI: forward, star, copy, info and edit on a new message');
    const oldAdm = await page.evaluate(() => { const b = document.getElementById('diMsg-' + Object.entries(__fsStore.interchangeMessages).find(([k,m]) => m.text === 'Can you add 3 seats?')[0]); return b ? [...b.querySelectorAll('.dx-actions button')].map(x=>x.getAttribute('aria-label')) : []; });
    ok(!oldAdm.includes('Edit'), 'DI: no edit on a 2-hour-old message');
    await page.evaluate((id) => document.querySelector(`#diMsg-${id} [data-rbmsg="star"]`).click(), mine.id); await wait(page, 400);
    ok(await page.evaluate((id) => rbIsStar(id), mine.id), 'DI: star');
    await page.click('[data-rbvoice="start-di"]'); await wait(page, 1200);
    ok(!!await page.$('#diPanelEl .rb-rec'), 'DI: recording');
    await page.click('[data-rbvoice="send"]'); await wait(page, 900);
    ok(!!await page.$('#diMessagesEl .rb-voice audio'), 'DI: voice message in the chat');
    await page.screenshot({ path: `${OUT}/after_8_di_chat.png` });
    ok(await page.evaluate(() => !!__fsStore.users.sup.lastActiveAt), 'DI: presence recorded');
    ok(errors.length === 0, 'DI: no errors ' + errors.join(' | '));
    await browser.close();
  }
  // ================= what users feel =================
  section('effects on users');
  {
    const { browser, page, errors } = await boot(AFTER);
    await page.evaluate(() => { __fsStore.settings.platform = { maintenance:true, maintenanceMsg:'Back at 6 pm' }; __fsStore.companies.c2.frozen = true; });
    await page.evaluate(async () => { currentUser = { ...__fsStore.users.u2, isAdmin:false }; modal = null; screen = 'gateway'; renderGateway(); rbPlatform = rbPlatformRead(__fsStore.settings.platform); await rbPlatformApply(); });
    await wait(page, 400);
    ok(/We’ll be right back/.test(await page.textContent('#rbMaint')) && /Back at 6 pm/.test(await page.textContent('#rbMaint')), 'maintenance: users see “We’ll be right back” with your message');
    await page.screenshot({ path: `${OUT}/after_9_maintenance.png` });
    await page.evaluate(async () => { rbPlatform.maintenance = false; await rbPlatformApply(); await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c2))); tourStep = -1; modal = null; render(); }); await wait(page, 600);
    ok(await page.evaluate(() => isReadOnlyMode()) && /frozen by the Administrator/.test(await page.textContent('#app')), 'frozen company: read-only with a notice');
    await page.evaluate(async () => { rbPlatform.signOutAllAt = new Date(Date.now() + 1000).toISOString(); await rbPlatformApply(); }); await wait(page, 600);
    ok(await page.evaluate(() => !currentUser && screen === 'login') && /signed everyone out/.test(await page.textContent('#app')), 'sign everyone out: users are sent to the log in screen with a reason');
    await page.evaluate(() => { rbPlatform = rbPlatformRead({ signupsOff:true }); authMode = 'signup'; renderLogin(); }); await wait(page, 300);
    ok(!!await page.$('#rbSignupPaused'), 'pause sign-ups: the sign-up form says so');
    ok(errors.length === 0, 'users: no errors ' + errors.join(' | '));
    await browser.close();
  }
  // desktop Admin Panel tabs
  {
    const { browser, page, errors } = await boot(AFTER);
    await page.evaluate(async () => { currentUser = { ...__fsStore.users.ad, isAdmin:true }; screen = 'gateway'; await loadAdminPanelData(); await refreshErrorLog(); await refreshSupportTickets(); adminTab = 'control'; modal = 'adminPanel'; renderGateway(); }); await wait(page, 600);
    ok(/Emergency switches/.test(await page.textContent('#app')) && /Errors · last hour/.test(await page.textContent('#app')), 'desktop Admin Panel: Control room tab');
    await page.screenshot({ path: `${OUT}/after_10_desktop_control.png` });
    await page.evaluate(() => { adminTab = 'datadesk'; renderGateway(); }); await wait(page, 400);
    ok(/Account deletion requests/.test(await page.textContent('#app')) && /Move or freeze a company/.test(await page.textContent('#app')), 'desktop Admin Panel: Data desk tab');
    await page.screenshot({ path: `${OUT}/after_11_desktop_datadesk.png` });
    await page.evaluate(() => { adminTab = 'users'; renderGateway(); }); await wait(page, 400);
    ok(!!await page.$('[data-rb-viewas="u2"]'), 'desktop Users: 👁 View as');
    ok(errors.length === 0, 'desktop: no errors ' + errors.join(' | '));
    await browser.close();
  }
  // rules
  section('rules');
  const rules = require('./harness').sourceOf(AFTER).match(/const RECOMMENDED_FIRESTORE_RULES = `([\s\S]*?)`;/)[1];
  ok(/'diLastSeen','lastActiveAt'(,'quickReplies')?\]/.test(rules), 'rules: people may record their own “last active”');
  ok(/settings\/platform\) && get\(\/databases\/\$\(database\)\/documents\/settings\/platform\)\.data\.get\('signupsOff', false\) == true/.test(rules), 'rules: “Pause new sign-ups” is enforced by the database');
  ok((rules.match(/get\('frozen', false\) != true/g) || []).length >= 3, 'rules: frozen companies are read-only for everyone but the Administrator (books, attachments, archives, storage pieces)');
  ok((rules.match(/\{/g) || []).length === (rules.match(/\}/g) || []).length && (rules.match(/\(/g) || []).length === (rules.match(/\)/g) || []).length, 'rules: brackets balance');
  console.log(`h50 chat + god control: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
