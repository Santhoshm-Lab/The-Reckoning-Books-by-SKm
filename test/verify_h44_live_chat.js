// h44 — Data Interchange works like a messenger: messages, "Seen" and "typing…" arrive live, nobody reloads.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h43.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out44';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const SEED = {
  users: {
    ad: { id:'ad', name:'Santhosh Kumar', username:'admin', email:'admin@reckoningbooks.local', role:'admin', plan:'lifetime', diLastSeen:{} },
    sup: { id:'sup', name:'Meena Support', username:'meena', role:'support', plan:'paid', planExpiry:'2027-03-01', groupName:"Meena's team", groupUserLimit:5, diLastSeen:{} },
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', role:'user', plan:'free', groupOwnerId:'sup', diLastSeen:{} },
  },
  usernames: { admin:{ email:'admin@reckoningbooks.local' } },
  interchangeThreads: { group_sup: { id:'group_sup', type:'group', groupOwnerId:'sup', supportName:'Meena Support', groupName:"Meena's team", lastSenderId:'sup', lastSenderName:'Meena Support', lastMessageText:'Welcome team', updatedAt:'2026-12-03T05:00:00Z' } },
  interchangeMessages: { g1: { threadId:'group_sup', threadType:'group', groupOwnerId:'sup', senderId:'sup', senderName:'Meena Support', senderRole:'support', text:'Welcome team', attachments:[], topic:'general', createdAt:'2026-12-03T05:00:00Z' } },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, graceDays:1 } },
};
async function boot(file, query) {
  const h = await open(file, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 }, query: query || '', initScript: () => { window.__liveMock = true; } });
  await h.page.evaluate((s) => {
    for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; window.__subToday = '2026-12-03';
    const auth = firebase.auth();
    auth.signInWithEmailAndPassword = async (email, p) => { if (p !== 'Admin#Pass1') throw Object.assign(new Error('bad'), { code:'auth/invalid-credential' }); const u = { uid:'ad', email, async reauthenticateWithCredential(){} }; auth.currentUser = u; return { user: u }; };
    window.__loads = 0; const L = diLoadThread; window.diLoadThread = function(){ window.__loads++; return L.apply(this, arguments); };
    // someone else, on another phone: writes straight to the database (what the other device would do)
    window.otherSays = async (from, tid, type, gid, text) => { const now = new Date(Date.now() + 5).toISOString(); const u = __fsStore.users[from];
      await db.collection('interchangeMessages').add({ threadId:tid, threadType:type, groupOwnerId:gid, senderId:from, senderName:u.name, senderRole:u.role, text, attachments:[], topic:'general', createdAt:now });
      await db.collection('interchangeThreads').doc(tid).set({ id:tid, type, groupOwnerId:gid, updatedAt:now, lastSenderId:from, lastSenderName:u.name, lastMessageText:text, lastTopic:'general' }, { merge:true }); };
    window.otherTypes = (from, tid, type, gid, on) => db.collection('interchangeThreads').doc(tid).set({ id:tid, type, groupOwnerId:gid, typing:{ [from]: on ? { at:new Date().toISOString(), name:__fsStore.users[from].name, topic:'general' } : firebase.firestore.FieldValue.delete() } }, { merge:true });
  }, JSON.stringify(SEED));
  return h;
}
const as = (page, uid) => page.evaluate(async (uid) => { currentUser = { ...JSON.parse(JSON.stringify(__fsStore.users[uid])), isAdmin: __fsStore.users[uid].role !== 'user' }; modal = null; screen = 'gateway'; renderGateway(); startInterchangePoll(); }, uid);
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const txt = (page, sel) => page.evaluate((s) => (document.querySelector(s) || {}).textContent || '', sel);

(async () => {
  // ---------- before: RB Admin chat did not update until reopened ----------
  {
    const { browser, page } = await boot(BEFORE, '?app=admin');
    await page.fill('#authUsername', 'admin'); await page.fill('#authPassword', 'Admin#Pass1'); await page.click('#authSubmitBtn'); await wait(page, 1200); await page.evaluate(() => { if(document.getElementById('rbaLock') && typeof RBL_ACT!=='undefined') RBL_ACT.skip(); }); await page.waitForTimeout(150);
    await page.evaluate(() => { __fsStore.interchangeThreads.admin_sup = { id:'admin_sup', type:'admin', groupOwnerId:'sup', supportName:'Meena Support', groupName:"Meena's team", lastSenderId:'sup', lastSenderName:'Meena Support', lastMessageText:'Hello', updatedAt:'2026-12-03T05:10:00Z' }; });
    await page.evaluate(() => rbaLoad(true)); await wait(page, 600);
    await page.evaluate(() => rbaOpenChat('sup')); await wait(page, 600);
    await page.evaluate(() => otherSays('sup', 'admin_sup', 'admin', 'sup', 'Are you there? Need 3 more seats')); await wait(page, 1500);
    ok(!/3 more seats/.test(await txt(page, '#rbaMsgs')), 'before (bug reproduced): the new message did not appear without reopening');
    await page.screenshot({ path: `${OUT}/before_1_message_missing.png` });
    await browser.close();
  }
  // ---------- Support user, main app: Admin line that does not exist yet ----------
  const { browser, page, errors } = await boot(AFTER);
  await as(page, 'sup'); await wait(page);
  await page.evaluate(() => { diOpen = true; diTab = 'admin'; dxLoadAll(); diRerender(); }); await wait(page, 600);
  const loads0 = await page.evaluate(() => window.__loads);
  await page.evaluate(() => otherSays('ad', 'admin_sup', 'admin', 'sup', 'Hi Meena — your 3 extra seats are added.')); await wait(page, 500);
  ok(/3 extra seats are added/.test(await txt(page, '#diPanelEl')), 'the Administrator’s first message appears at once, no reload');
  ok(await page.evaluate(() => window.__loads) === loads0, 'delivered by the live listener (no re-download of the conversation)');
  await page.evaluate(() => otherTypes('ad', 'admin_sup', 'admin', 'sup', true)); await wait(page, 400);
  ok(/Santhosh Kumar is typing…/.test(await txt(page, '#diPanelEl')), '“Santhosh Kumar is typing…” shows live');
  await page.screenshot({ path: `${OUT}/after_1_live_and_typing.png` });
  await page.evaluate(() => otherTypes('ad', 'admin_sup', 'admin', 'sup', false)); await wait(page, 400);
  ok(!/is typing/.test(await txt(page, '#diPanelEl')), 'typing line goes when they stop');
  await page.evaluate(() => otherTypes('ad', 'admin_sup', 'admin', 'sup', true)); await wait(page, 300);
  await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 8000; setTimeout(() => { Date.now = now; }, 2500); }); await wait(page, 2200);
  ok(!/is typing/.test(await txt(page, '#diPanelEl')), 'and fades by itself if their phone goes quiet');
  await page.evaluate(() => otherTypes('ad', 'admin_sup', 'admin', 'sup', false)); await wait(page, 200);
  // my side: typing is sent, sending clears it
  await page.fill('#diInputBox', 'Thank you'); await wait(page, 300);
  ok(await page.evaluate(() => !!(__fsStore.interchangeThreads.admin_sup.typing || {}).sup), 'my typing is shared with the other side');
  await page.click('#diSendBtn'); await wait(page, 800);
  ok(await page.evaluate(() => !(__fsStore.interchangeThreads.admin_sup.typing || {}).sup), 'sending clears my typing flag');
  ok(/Thank you/.test(await txt(page, '#diPanelEl')) && /✓ Sent/.test(await txt(page, '#diPanelEl')), 'my message shows “✓ Sent”');
  // the other side reads it → "Seen by" appears live
  await page.evaluate(async () => { const mine = Object.values(__fsStore.interchangeMessages).filter(m => m.senderId === 'sup' && m.threadId === 'admin_sup').pop();
    await db.collection('interchangeReceipts').add({ cursor:true, threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', topic:'general', upTo: mine.createdAt, uid:'ad', name:'Santhosh Kumar', seenAt:new Date().toISOString() }); });
  await wait(page, 500);
  ok(/Seen by Santhosh Kumar/.test(await txt(page, '#diPanelEl')), '“✓✓ Seen by Santhosh Kumar” appears live');
  await page.screenshot({ path: `${OUT}/after_2_seen.png` });
  // panel closed: unread dot + alert, live
  await page.evaluate(() => { diOpen = false; diRerender(); }); await wait(page, 300);
  await page.evaluate(() => otherSays('ad', 'admin_sup', 'admin', 'sup', 'One more thing — renew GST login.')); await wait(page, 600);
  ok(await page.evaluate(() => diUnreadBadge === true) && /renew GST login/.test(await txt(page, '#toastHost')), 'chat closed: red dot + message pop-up at once');
  // ---------- team member, group chat ----------
  await as(page, 'u1'); await wait(page);
  await page.evaluate(() => { diOpen = true; diTab = 'group'; dxLoadAll(); diRerender(); }); await wait(page, 600);
  await page.evaluate(() => otherSays('sup', 'group_sup', 'group', 'sup', 'Team: month-end close tomorrow 10 AM')); await wait(page, 500);
  ok(/month-end close tomorrow/.test(await txt(page, '#diPanelEl')), 'group chat: a team message appears at once');
  ok(await page.evaluate(() => !Object.keys(diThreadDocs).includes('admin_sup')), 'a team member never receives the Support account’s private admin line');
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  // ---------- RB Admin phone app ----------
  {
    const { browser, page, errors } = await boot(AFTER, '?app=admin');
    await page.fill('#authUsername', 'admin'); await page.fill('#authPassword', 'Admin#Pass1'); await page.click('#authSubmitBtn'); await wait(page, 1200); await page.evaluate(() => { if(document.getElementById('rbaLock') && typeof RBL_ACT!=='undefined') RBL_ACT.skip(); }); await page.waitForTimeout(150);
    await page.click('.ra-nav button:nth-child(3)'); await wait(page);
    await page.evaluate(() => otherSays('sup', 'admin_sup', 'admin', 'sup', 'Hello Admin, quick question')); await wait(page, 600);
    ok(/quick question/.test(await txt(page, '.ra-main')) && /1/.test(await txt(page, '.ra-chatrow .ra-count')), 'RB Admin: a new conversation appears in the list at once, with an unread count');
    ok(await page.evaluate(() => /\d/.test((document.querySelector('.ra-nav button:nth-child(3) .ra-badge') || {}).textContent || '')), 'Chats tab badge updates live');
    await page.click('[data-rba="chat"]'); await wait(page, 600);
    await page.evaluate(() => otherSays('sup', 'admin_sup', 'admin', 'sup', 'Are you there? Need 3 more seats')); await wait(page, 600);
    ok(/3 more seats/.test(await txt(page, '#rbaMsgs')), 'RB Admin: the message appears in the open chat at once');
    await page.evaluate(() => otherTypes('sup', 'admin_sup', 'admin', 'sup', true)); await wait(page, 400);
    ok(/typing…/.test(await txt(page, '.ra-chat-who small')), 'RB Admin: “typing…” under their name, like WhatsApp');
    await page.screenshot({ path: `${OUT}/after_3_rb_admin_live.png` });
    await page.evaluate(() => otherTypes('sup', 'admin_sup', 'admin', 'sup', false));
    await page.fill('#rbaChatInput', 'Yes — adding them now'); await wait(page, 300);
    ok(await page.evaluate(() => !!(__fsStore.interchangeThreads.admin_sup.typing || {}).ad), 'RB Admin: my typing is shared');
    await page.click('[data-rba="sendChat"]'); await wait(page, 800);
    ok(/adding them now/.test(await txt(page, '#rbaMsgs')) && await page.evaluate(() => !(__fsStore.interchangeThreads.admin_sup.typing || {}).ad), 'RB Admin: reply sent, typing cleared');
    ok(await page.evaluate(() => String(currentUser.diLastSeen.admin_sup || '') >= String(__fsStore.interchangeThreads.admin_sup.updatedAt || 'z')), 'messages seen while the chat is open count as read');
    ok(errors.length === 0, 'RB Admin: no script errors: ' + errors.join(' | '));
    await browser.close();
  }
  console.log(`h44 live chat: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
