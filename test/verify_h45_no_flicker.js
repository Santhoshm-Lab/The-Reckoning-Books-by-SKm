// h45 — sending or receiving a chat message redraws only the chat: the rest of the screen is never rebuilt (no flicker).
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h44.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out45';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const SEED = {
  users: {
    ad: { id:'ad', name:'Santhosh Kumar', username:'admin', email:'admin@reckoningbooks.local', role:'admin', plan:'lifetime', diLastSeen:{} },
    sup: { id:'sup', name:'Meena Support', username:'meena', role:'support', plan:'paid', planExpiry:'2027-03-01', groupName:"Meena's team", groupUserLimit:5, diLastSeen:{} },
  },
  usernames: { admin:{ email:'admin@reckoningbooks.local' } },
  interchangeThreads: { admin_sup: { id:'admin_sup', type:'admin', groupOwnerId:'sup', supportName:'Meena Support', groupName:"Meena's team", lastSenderId:'ad', lastSenderName:'Santhosh Kumar', lastMessageText:'Hello', updatedAt:'2026-12-03T05:00:00Z' } },
  interchangeMessages: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`m${i}`, { threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', senderId: i % 2 ? 'sup' : 'ad', senderName: i % 2 ? 'Meena Support' : 'Santhosh Kumar', senderRole: i % 2 ? 'support' : 'admin', text:`Earlier message ${i + 1}`, attachments:[], topic:'general', createdAt:`2026-12-03T04:${String(i).padStart(2, '0')}:00Z` }])),
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, graceDays:1 } },
};
async function boot(file, query) {
  const h = await open(file, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 }, query: query || '', initScript: () => { window.__liveMock = true; } });
  await h.page.evaluate((s) => {
    for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; window.__subToday = '2026-12-03';
    const auth = firebase.auth();
    auth.signInWithEmailAndPassword = async (email, p) => { const u = { uid:'ad', email, async reauthenticateWithCredential(){} }; auth.currentUser = u; return { user: u }; };
    window.otherSays = async (from, text) => { const now = new Date(Date.now() + 5).toISOString(); const u = __fsStore.users[from];
      await db.collection('interchangeMessages').add({ threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', senderId:from, senderName:u.name, senderRole:u.role, text, attachments:[], topic:'general', createdAt:now });
      await db.collection('interchangeThreads').doc('admin_sup').set({ updatedAt:now, lastSenderId:from, lastSenderName:u.name, lastMessageText:text }, { merge:true }); };
    // count full-screen redraws and watch for anything outside the chat being rebuilt
    window.__full = 0; const RG = renderGateway, R = render;
    window.renderGateway = function(){ window.__full++; return RG.apply(this, arguments); };
    window.render = function(){ window.__full++; return R.apply(this, arguments); };
  }, JSON.stringify(SEED));
  return h;
}
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const watch = (page) => page.evaluate(() => {
  window.__full = 0; window.__outside = 0; window.__marker = document.querySelector('.gx-shell') || document.querySelector('.rba');
  window.__mo && window.__mo.disconnect();
  window.__mo = new MutationObserver(list => list.forEach(m => { const host = document.getElementById('diWidgetHost'); if (!(host && (host === m.target || host.contains(m.target))) && !(m.target.closest && m.target.closest('#toastHost, .ra-chat, #rbaMsgs'))) window.__outside += m.removedNodes.length; }));
  window.__mo.observe(document.getElementById('app'), { childList:true, subtree:true });
});
const report = (page) => page.evaluate(() => ({ full: window.__full, outside: window.__outside, same: !!(window.__marker && document.body.contains(window.__marker)) }));

(async () => {
  // ---------- before ----------
  {
    const { browser, page } = await boot(BEFORE);
    await page.evaluate(async () => { currentUser = { ...__fsStore.users.sup, isAdmin:true }; modal = null; screen = 'gateway'; renderGateway(); startInterchangePoll(); diOpen = true; diTab = 'admin'; dxLoadAll(); diRerender(); });
    await wait(page, 800); await watch(page);
    await page.evaluate(() => otherSays('ad', 'New message while you watch')); await wait(page, 700);
    const r = await report(page);
    ok(r.full > 0 && !r.same, `before (bug reproduced): receiving one message redrew the whole screen ${r.full}× (company list rebuilt: ${!r.same})`);
    await browser.close();
  }
  // ---------- after: main app chat ----------
  const { browser, page, errors } = await boot(AFTER);
  await page.evaluate(async () => { currentUser = { ...__fsStore.users.sup, isAdmin:true }; modal = null; screen = 'gateway'; renderGateway(); startInterchangePoll(); diOpen = true; diTab = 'admin'; dxLoadAll(); diRerender(); });
  await wait(page, 800);
  await page.screenshot({ path: `${OUT}/after_0_chat_open.png` });
  await watch(page);
  const bubbleBefore = await page.evaluate(() => { const b = document.querySelector('#diMessagesEl [id^="diMsg-"]'); window.__b = b; return !!b; });
  await page.evaluate(() => otherSays('ad', 'Message 1 arrives')); await wait(page, 600);
  let r = await report(page);
  ok(/Message 1 arrives/.test(await page.textContent('#diPanelEl')), 'receive: the message appears');
  ok(r.full === 0 && r.same && r.outside === 0, `receive: nothing outside the chat is redrawn (full redraws ${r.full}, nodes rebuilt outside ${r.outside})`);
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.dx-panel')).animationName === 'none' && document.querySelector('.dx-panel').classList.contains('dx-steady')), 'receive: the chat window does not replay its opening animation');
  // send
  await page.click('#diInputBox'); await page.fill('#diInputBox', 'Reply without any blink'); await watch(page);
  await page.keyboard.press('Enter'); await wait(page, 700);
  r = await report(page);
  ok(/Reply without any blink/.test(await page.textContent('#diPanelEl')), 'send: my message appears');
  ok(r.full === 0 && r.same && r.outside === 0, `send: nothing outside the chat is redrawn (full ${r.full}, outside ${r.outside})`);
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id === 'diInputBox' && !document.activeElement.disabled && document.activeElement.value === ''), 'send: the message box keeps focus (phone keyboard stays open) and is empty');
  ok(await page.evaluate(() => (diMessages.admin_sup || []).filter(m => /Reply without any blink/.test(m.text)).length === 1), 'send: shown once (no duplicate while the live copy arrives)');
  // type while a message arrives
  await page.fill('#diInputBox', 'half-typed'); await page.evaluate(() => { const b = document.getElementById('diInputBox'); b.setSelectionRange(4, 4); });
  await page.evaluate(() => otherSays('ad', 'Message 2 while typing')); await wait(page, 600);
  ok(await page.evaluate(() => { const b = document.getElementById('diInputBox'); return b.value === 'half-typed' && document.activeElement === b && b.selectionStart === 4; }), 'typing is untouched when a message arrives (text, focus and cursor kept)');
  // scrolled up to read old messages: a new message must not yank the view
  await page.evaluate(() => { const l = document.getElementById('diMessagesEl'); l.scrollTop = 0; l.dispatchEvent(new Event('scroll')); });
  await wait(page, 200);
  await page.evaluate(() => otherSays('ad', 'Message 3 while reading older ones')); await wait(page, 600);
  ok(await page.evaluate(() => document.getElementById('diMessagesEl').scrollTop === 0), 'reading older messages: the view stays where you are');
  ok(await page.evaluate(() => !document.getElementById('dxJumpLatest').hidden), '… and “↓ Latest” appears');
  await page.click('#dxJumpLatest'); await wait(page, 200);
  await page.evaluate(() => otherSays('ad', 'Message 4 at the bottom')); await wait(page, 600);
  ok(await page.evaluate(() => { const l = document.getElementById('diMessagesEl'); return l.scrollHeight - l.scrollTop - l.clientHeight < 40; }), 'at the bottom: new messages scroll into view');
  await page.screenshot({ path: `${OUT}/after_1_chat_live.png` });
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  // ---------- RB Admin phone app ----------
  {
    const { browser, page, errors } = await boot(AFTER, '?app=admin');
    await page.fill('#authUsername', 'admin'); await page.fill('#authPassword', 'x'); await page.click('#authSubmitBtn'); await wait(page, 1200); await page.evaluate(() => { if(document.getElementById('rbaLock') && typeof RBL_ACT!=='undefined') RBL_ACT.skip(); }); await page.waitForTimeout(150);
    await page.click('.ra-nav button:nth-child(3)'); await page.click('[data-rba="chat"]'); await wait(page, 700);
    await watch(page);
    await page.evaluate(() => { window.__msgs = document.getElementById('rbaMsgs'); window.__first = document.querySelector('#rbaMsgs .ra-bub'); window.__top = document.querySelector('.ra-chat .ra-top'); });
    await page.fill('#rbaChatInput', 'typing a reply');
    await page.evaluate(() => otherSays('sup', 'Seats please')); await wait(page, 700);
    ok(/Seats please/.test(await page.textContent('#rbaMsgs')), 'RB Admin: the message appears');
    ok(await page.evaluate(() => document.getElementById('rbaMsgs') === window.__msgs && document.querySelector('#rbaMsgs .ra-bub') === window.__first && document.querySelector('.ra-chat .ra-top') === window.__top), 'RB Admin: the chat is updated in place — header and old bubbles are the same, nothing rebuilt');
    ok(await page.evaluate(() => document.body.contains(window.__marker)), 'RB Admin: the app frame is never rebuilt');
    ok(await page.inputValue('#rbaChatInput') === 'typing a reply', 'RB Admin: what you are typing stays');
    await page.click('[data-rba="sendChat"]'); await wait(page, 700);
    ok(/typing a reply/.test(await page.textContent('#rbaMsgs')) && await page.evaluate(() => document.getElementById('rbaMsgs') === window.__msgs), 'RB Admin: sending updates in place too');
    await page.evaluate(() => { const m = document.getElementById('rbaMsgs'); m.scrollTop = 0; m.dispatchEvent(new Event('scroll')); }); await wait(page, 100);
    await page.evaluate(() => otherSays('sup', 'Another one')); await wait(page, 600);
    ok(await page.evaluate(() => document.getElementById('rbaMsgs').scrollTop === 0), 'RB Admin: reading older messages is not interrupted');
    // the rest of RB Admin also updates in place (e.g. the 60-second refresh)
    await page.evaluate(() => window.rbBack()); await page.click('.ra-nav button:nth-child(1)'); await wait(page, 400);
    await page.evaluate(() => { window.__tile = document.querySelector('.ra-tile'); }); await page.evaluate(() => rbaLoad(true)); await wait(page, 700);
    ok(await page.evaluate(() => document.querySelector('.ra-tile') === window.__tile), 'RB Admin: background refresh updates the screen in place');
    await page.screenshot({ path: `${OUT}/after_2_rb_admin.png` });
    ok(errors.length === 0, 'RB Admin: no script errors: ' + errors.join(' | '));
    await browser.close();
  }
  console.log(`h45 no flicker: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
