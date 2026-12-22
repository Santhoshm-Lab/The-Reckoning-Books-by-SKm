// h103 — the Administrator can start a Data Interchange chat with ANY user (new or old, never chatted),
// on the desktop app and in RB Admin; the user sees it, gets the unread dot, and can reply.
const { open } = require('./harness'); const fs = require('fs');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out103';
fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const SEED = {
  users: {
    ad:{ id:'ad', name:'Santhosh Kumar', username:'admin', email:'admin@reckoningbooks.local', role:'admin', plan:'lifetime', diLastSeen:{} },
    sup:{ id:'sup', name:'Meena Support', username:'meena', email:'meena@gmail.com', role:'support', plan:'paid', groupName:"Meena's team", createdAt:'2026-10-01T05:00:00Z', diLastSeen:{} },
    u1:{ id:'u1', name:'Priya Sharma', username:'priya', email:'priya.s@gmail.com', role:'user', plan:'free', createdAt:'2026-12-17T09:00:00Z', diLastSeen:{} },
    u2:{ id:'u2', name:'Old Customer', username:'oldc', email:'oldc@gmail.com', role:'user', plan:'free', createdAt:'2026-06-01T09:00:00Z', diLastSeen:{} },
    m1:{ id:'m1', name:'Ravi Kumar', username:'ravi', email:'ravi@gmail.com', role:'user', plan:'free', groupOwnerId:'sup', createdAt:'2026-11-01T09:00:00Z', diLastSeen:{} },
  },
  interchangeThreads: {
    admin_sup:{ id:'admin_sup', type:'admin', groupOwnerId:'sup', supportName:'Meena Support', groupName:"Meena's team", lastSenderId:'sup', lastSenderName:'Meena Support', lastMessageText:'Hello admin', updatedAt:'2026-12-10T05:00:00Z' },
    group_sup:{ id:'group_sup', type:'group', groupOwnerId:'sup', supportName:'Meena Support', groupName:"Meena's team", lastSenderId:'sup', lastSenderName:'Meena Support', lastMessageText:'Welcome team', updatedAt:'2026-12-03T05:00:00Z' },
  },
  interchangeMessages: {
    a1:{ threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', senderId:'sup', senderName:'Meena Support', senderRole:'support', text:'Hello admin', attachments:[], topic:'general', createdAt:'2026-12-10T05:00:00Z' },
    g1:{ threadId:'group_sup', threadType:'group', groupOwnerId:'sup', senderId:'sup', senderName:'Meena Support', senderRole:'support', text:'Welcome team', attachments:[], topic:'general', createdAt:'2026-12-03T05:00:00Z' },
  },
};
const as = (page, uid) => page.evaluate(async (uid) => { stopInterchangePoll(); diOpen = false; diTab = 'group'; diActiveAdminThreadId = null; diMessages = {};
  currentUser = { ...JSON.parse(JSON.stringify(__fsStore.users[uid])), isAdmin: __fsStore.users[uid].role !== 'user' }; users = currentUser.role === 'admin' ? Object.values(__fsStore.users) : [];
  modal = null; screen = 'gateway'; renderGateway(); startInterchangePoll(); }, uid);
const wait = (p, ms) => p.waitForTimeout(ms || 350);
(async () => {
  // ---------- desktop app ----------
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:860 }, initScript: () => { window.__liveMock = true; } });
  await page.evaluate(s => { for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; try{ localStorage.setItem('rb_dxExpanded', '0'); }catch(e){} }, JSON.stringify(SEED));
  await as(page, 'ad'); await wait(page);
  ok(await page.evaluate(() => /^h1\d\d/.test(RB_BUILD) && /resource\.data\.type == 'admin' && resource\.data\.groupOwnerId == request\.auth\.uid/.test(RECOMMENDED_FIRESTORE_RULES)), 'Build h103; the rules shown in the app give every account its own Administrator line');
  await page.evaluate(() => { diOpen = true; dxExpanded = false; diLoadAdminThreads(); }); await wait(page, 500);
  const inbox = await page.evaluate(() => document.getElementById('diPanelEl').textContent);
  ok(/New chat/.test(inbox) && /Message any user/.test(inbox) && /Meena Support/.test(inbox), 'Administrator: Data Interchange shows “＋ New chat” above the conversations');
  await page.click('.rbdl-newbtn'); await wait(page);
  let rows = await page.evaluate(() => [...document.querySelectorAll('.rbdl-row')].map(r => r.textContent.replace(/\s+/g, ' ')));
  ok(rows.length === 4 && /Priya Sharma/.test(rows[0]) && /No chat yet/.test(rows[0]) && rows.some(r => /Meena Support.*Chatted before/.test(r)), 'Picker lists everyone (newest sign-up first), marks who never chatted');
  ok(!rows.some(r => /Santhosh Kumar/.test(r)), 'The Administrator is not in the list');
  await page.screenshot({ path: OUT + '/1_desktop_picker.png' });
  await page.click('.rbdl-chips button[data-v="new"]'); await wait(page, 200);
  rows = await page.evaluate(() => [...document.querySelectorAll('.rbdl-row')].map(r => r.textContent));
  ok(rows.length === 3 && !rows.some(r => /Meena/.test(r)), 'Filter “No chat yet”: only people who never chatted (3)');
  await page.fill('#rbDlQ', 'oldc@'); await wait(page, 200);
  rows = await page.evaluate(() => [...document.querySelectorAll('.rbdl-row')].map(r => r.textContent));
  ok(rows.length === 1 && /Old Customer/.test(rows[0]), 'Search by email finds the old user');
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'rbDlQ'), 'Typing in the search keeps the cursor in the box');
  await page.fill('#rbDlQ', ''); await page.click('.rbdl-chips button[data-v="all"]'); await wait(page, 200);
  await page.click('.rbdl-row[data-v="u1"]'); await wait(page, 500);
  const open1 = await page.evaluate(() => ({ id:diActiveAdminThreadId, head:document.querySelector('.dx-top-t').textContent, comp:!!document.getElementById('diInputBox') }));
  ok(open1.id === 'u1' && /Priya Sharma/.test(open1.head) && /Direct line/.test(open1.head) && open1.comp && (await page.evaluate(() => document.getElementById('diInputBox').placeholder)) === 'Write to Priya Sharma…', 'Choosing Priya opens an empty conversation with her name and a message box: ' + open1.head.trim());
  await page.evaluate(async () => { await diSendMessage(diAdminThreadId('u1'), 'admin', 'u1', 'Hi Priya, welcome to The Reckoning Books! Need any help getting started?'); }); await wait(page, 400);
  const st = await page.evaluate(() => ({ m:Object.values(__fsStore.interchangeMessages).filter(m => m.groupOwnerId === 'u1'), t:__fsStore.interchangeThreads.admin_u1 }));
  ok(st.m.length === 1 && st.m[0].threadType === 'admin' && st.m[0].senderId === 'ad', 'The Administrator’s first message is saved on Priya’s own line (admin_u1)');
  ok(st.t && st.t.type === 'admin' && st.t.groupOwnerId === 'u1' && st.t.supportName === 'Priya Sharma' && st.t.groupName === 'Direct line', 'Her conversation is labelled “Priya Sharma · Direct line”');
  await page.screenshot({ path: OUT + '/2_desktop_admin_wrote.png' });
  await page.click('#diBackToInbox').catch(() => {}); await wait(page, 400);
  ok(await page.evaluate(() => /Priya Sharma/.test(document.getElementById('diPanelEl').textContent) && /Direct line/.test(document.getElementById('diPanelEl').textContent)), 'She now appears in the conversation list');

  // ---------- Priya (no team) ----------
  await as(page, 'u1'); await wait(page, 500);
  ok(await page.evaluate(() => diUnreadBadge === true), 'Priya gets the unread dot on Data Interchange');
  await page.evaluate(() => document.getElementById('diFab').click()); await wait(page, 700);
  const pv = await page.evaluate(() => ({ head:document.querySelector('.dx-top-t').textContent, list:document.getElementById('diMessagesEl').textContent, nogroup:!!document.querySelector('.dx-nogroup'), parts:dxActiveParts() }));
  ok(!pv.nogroup && /Admin support line/.test(pv.head) && /welcome to The Reckoning Books/.test(pv.list) && pv.parts.groupOwnerId === 'u1', 'Priya (no team) sees the Administrator’s message on her “Admin support line” — no more “works inside a team” page');
  await page.screenshot({ path: OUT + '/3_user_sees_message.png' });
  await page.evaluate(async () => { await diSendMessage(diAdminThreadId('u1'), 'admin', 'u1', 'Thank you! How do I add a ledger?'); }); await wait(page, 300);
  ok(await page.evaluate(() => Object.values(__fsStore.interchangeMessages).filter(m => m.groupOwnerId === 'u1' && m.senderId === 'u1').length === 1), 'Priya can reply');

  // ---------- Ravi (team member) ----------
  await as(page, 'm1'); await wait(page, 300);
  await page.evaluate(() => { diOpen = true; dxExpanded = false; renderGateway(); }); await wait(page, 500);
  const strip = await page.evaluate(() => [...document.querySelectorAll('.dx-strip .dx-strip-b')].map(b => b.textContent.trim()));
  ok(strip.some(s => /Admin/.test(s)) && strip.some(s => /general/i.test(s)), 'A team member keeps the team topics and gets a “🛡️ Admin” channel: ' + strip.join(' | '));
  await page.click('.dx-strip [data-di-tab="admin"]'); await wait(page, 400);
  const rv = await page.evaluate(() => ({ p:dxActiveParts(), head:document.querySelector('.dx-top-t').textContent, strip:!!document.querySelector('.dx-strip [data-dx-topic]') }));
  ok(rv.p.threadId === 'admin_m1' && rv.p.groupOwnerId === 'm1' && /Admin support line/.test(rv.head) && rv.strip, 'His Admin channel is HIS OWN line (not Meena’s), and he can switch back to the team');
  await page.evaluate(async () => { const p = dxActiveParts(); await diSendMessage(p.threadId, p.threadType, p.groupOwnerId, 'Hello sir, I am in Meena’s team'); }); await wait(page, 300);
  ok(await page.evaluate(() => { const m = Object.values(__fsStore.interchangeMessages).find(x => x.senderId === 'm1'); return m && m.groupOwnerId === 'm1' && m.threadType === 'admin'; }), 'A team member can also write to the Administrator first');
  ok(await page.evaluate(() => !Object.values(__fsStore.interchangeMessages).some(x => x.groupOwnerId === 'sup' && x.senderId === 'm1')), 'Nothing lands on Meena’s private line');
  await page.click('.dx-strip [data-dx-topic]'); await wait(page, 300);
  ok(await page.evaluate(() => diTab === 'group' && dxActiveParts().threadType === 'group'), 'Back to the team chat in one tap');
  // Meena (Support) still has her own line as before
  await as(page, 'sup'); await page.evaluate(() => { diOpen = true; diTab = 'admin'; renderGateway(); }); await wait(page, 400);
  ok(await page.evaluate(() => { const p = dxActiveParts(); return p.threadId === 'admin_sup' && p.groupOwnerId === 'sup'; }), 'Support accounts keep their Administrator line as before');
  const e1 = clean(errors); await browser.close();

  // ---------- RB Admin (phone) ----------
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true }, query:'?app=admin', secure:true, initScript: () => { window.__liveMock = true; } }));
  await page.evaluate(async s => { for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; currentUser = { ...__fsStore.users.ad, isAdmin:true }; users = Object.values(__fsStore.users);
    await rbaPinSave('ad', '135790'); screen = 'gateway'; modal = null; rbaFull = false; rbaTab = 'chats'; rbaSub = ''; renderGateway(); }, JSON.stringify(SEED));
  await wait(page, 300);
  await page.evaluate(async () => { if(document.getElementById('rbaLock')){ for(const d of '135790') await rbaPinDigit(d); } }); await wait(page, 400);
  await page.evaluate(() => { users = Object.values(__fsStore.users); RBA_ACT.tab('chats'); RBA_ACT.newChat(); }); await wait(page, 300);
  const R = await page.evaluate(() => [...document.querySelectorAll('.ra-dl-sheet .ra-chatrow')].map(r => r.textContent.replace(/\s+/g, ' ')));
  ok(R.length === 4 && /Priya Sharma/.test(R[0]) && /New/.test(R[0]) && R.some(r => /Meena Support/.test(r) && /Chatted/.test(r)), 'RB Admin → Chats → ＋: everyone is listed, not only Support (4 people)');
  await page.screenshot({ path: OUT + '/4_rbadmin_newchat.png' });
  await page.fill('#rbaDlQ', 'old'); await wait(page, 200);
  ok(await page.evaluate(() => document.querySelectorAll('.ra-dl-sheet .ra-chatrow').length === 1), 'Search in RB Admin works');
  await page.evaluate(() => document.querySelector('.ra-dl-sheet .ra-chatrow').click()); await wait(page, 400);
  ok(await page.evaluate(() => rbaChatSid === 'u2' && /Old Customer/.test(document.querySelector('.rba').textContent) && /User · direct line/.test(document.querySelector('.ra-chat-who').textContent)), 'Tapping Old Customer opens a chat with him');
  await page.evaluate(async () => { await diSendMessage(diAdminThreadId('u2'), 'admin', 'u2', 'Hello! We have new features for you.'); }); await wait(page, 300);
  ok(await page.evaluate(() => { const t = __fsStore.interchangeThreads.admin_u2; return t && t.supportName === 'Old Customer' && Object.values(__fsStore.interchangeMessages).some(m => m.groupOwnerId === 'u2' && m.senderId === 'ad'); }), 'RB Admin’s first message is saved on his own line');
  await page.screenshot({ path: OUT + '/5_rbadmin_chat.png' });
  ok(await page.evaluate(() => RB_ALERT_KINDS.find(k => k[0] === 'p_chat')[2] === 'A user or Support admin sent you a message'), 'Chat alerts now say “a user or Support admin”');
  const e2 = clean(errors); await browser.close();
  ok(!e1.length && !e2.length, 'No page errors: ' + [...e1, ...e2].slice(0, 3).join(' | '));
  console.log(`h103 admin starts any chat: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
