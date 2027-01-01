// h46 — RB Admin 2: personal home, a WhatsApp-style Chats tab of its own, and a More tab for everything else.
const { open } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h45.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out46';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
function seed(){
  const now = Date.now(), iso = m => new Date(now - m*60000).toISOString();
  return {
    users: { ad:{id:'ad',name:'Santhosh Kumar',username:'admin',email:'admin@reckoningbooks.local',role:'admin',plan:'lifetime',diLastSeen:{}},
      sup:{id:'sup',name:'Meena Iyer',username:'meena',role:'support',plan:'paid',planExpiry:'2027-03-01',groupName:"Meena's team",groupUserLimit:5,mobile:'+91 9876500001',subscription:{source:'razorpay',status:'active',plan:'monthly'}},
      sup2:{id:'sup2',name:'Arun Prakash',username:'arun',role:'support',plan:'paid',planExpiry:new Date(now+3*86400000).toISOString().slice(0,10),groupName:'Arun & Co',subscription:{source:'razorpay',status:'active',plan:'monthly'}},
      sup3:{id:'sup3',name:'Fathima Rahman',username:'fathima',role:'support',plan:'paid',planExpiry:'2027-06-01',groupName:'FR Associates'},
      u1:{id:'u1',name:'Ravi Kumar',username:'ravi',role:'user',plan:'free',createdAt:iso(600)}, u2:{id:'u2',name:'Priya Sharma',username:'priya',role:'user',plan:'free',createdAt:iso(3000)} },
    usernames:{ admin:{email:'admin@reckoningbooks.local'} },
    supportTickets:{ t1:{id:'t1',type:'subscription_payment',userId:'u1',userName:'Ravi Kumar',paymentId:'pay_A1',status:'open',createdAt:iso(90)},
      t0:{id:'t0',type:'subscription_payment',userId:'sup',approved:true,status:'resolved',approvedAt:iso(800),amountReceived:299,planApplied:'monthly'},
      t3:{id:'t3',userId:'u2',userName:'Priya Sharma',subject:'GST report shows wrong total',message:'The GSTR-1 total does not match.',status:'open',createdAt:iso(300)} },
    interchangeThreads:{ admin_sup:{id:'admin_sup',type:'admin',groupOwnerId:'sup',supportName:'Meena Iyer',groupName:"Meena's team",lastSenderId:'sup',lastSenderName:'Meena Iyer',lastMessageText:'Can you add 3 more seats for my team?',updatedAt:iso(4)},
      admin_sup2:{id:'admin_sup2',type:'admin',groupOwnerId:'sup2',supportName:'Arun Prakash',groupName:'Arun & Co',lastSenderId:'ad',lastSenderName:'Santhosh Kumar',lastMessageText:'Done — renewed till March.',updatedAt:iso(60*24)} },
    interchangeMessages:{ m1:{threadId:'admin_sup',threadType:'admin',groupOwnerId:'sup',senderId:'sup',senderName:'Meena Iyer',text:'Good morning sir',createdAt:iso(30),attachments:[]},
      m2:{threadId:'admin_sup',threadType:'admin',groupOwnerId:'sup',senderId:'ad',senderName:'Santhosh Kumar',text:'Good morning Meena. How can I help?',createdAt:iso(25),attachments:[]},
      m3:{threadId:'admin_sup',threadType:'admin',groupOwnerId:'sup',senderId:'sup',senderName:'Meena Iyer',text:'Can you add 3 more seats for my team?',createdAt:iso(4),attachments:[]} },
    auditLog:{ a1:{action:'login',actorName:'Meena Iyer',targetName:'Meena Iyer',at:iso(10)}, a2:{action:'subscription_approved',actorName:'Santhosh Kumar',targetName:'Meena Iyer',detail:'Approved Pro Monthly — ₹299',at:iso(800)} },
    settings:{ subscription:{enabled:true,plans:{monthly:{amount:299,days:30},yearly:{amount:1999,days:365}},graceDays:1} },
  };
}
async function boot(file){
  const h = await open(file, { viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 }, query:'?app=admin', initScript:()=>{ window.__liveMock = true; } });
  await h.page.evaluate((s)=>{ Object.assign(__fsStore, JSON.parse(s));
    const auth = firebase.auth(); auth.signInWithEmailAndPassword = async (email)=>{ const u = { uid:'ad', email, async reauthenticateWithCredential(){} }; auth.currentUser = u; return { user:u }; }; }, JSON.stringify(seed()));
  await h.page.fill('#authUsername','admin'); await h.page.fill('#authPassword','x'); await h.page.click('#authSubmitBtn'); await h.page.waitForTimeout(1400); await h.page.evaluate(() => { if(document.getElementById('rbaLock') && typeof RBL_ACT!=='undefined') RBL_ACT.skip(); }); await h.page.waitForTimeout(150);
  await h.page.evaluate(()=>{ toastStack.splice(0); renderToastHost(); });
  return h;
}
const wait = (p, ms) => p.waitForTimeout(ms || 400);
const txt = (page, sel) => page.evaluate((s)=>(document.querySelector(s)||{}).textContent||'', sel);
const navLabels = page => page.$$eval('.ra-nav button', b=>b.map(x=>x.textContent.replace(/\d+/g,'').trim()));
const shot = async (page, n) => { await page.evaluate(()=>{ toastStack.splice(0); renderToastHost(); }); await wait(page, 250); await page.screenshot({ path:`${OUT}/${n}.png` }); };

(async()=>{
  // ---------- before ----------
  { const { browser, page } = await boot(BEFORE);
    const labels = await navLabels(page);
    ok(!labels.includes('Chats') && labels.includes('Support'), `before: chats were hidden inside the Support tab (${labels.join(', ')})`);
    await page.screenshot({ path:`${OUT}/before_home.png` }); await browser.close(); }
  const { browser, page, errors } = await boot(AFTER);
  // ---------- tabs + home ----------
  ok(JSON.stringify(await navLabels(page))===JSON.stringify(['Home','Money','Chats','Users','More']), 'five tabs: Home · Money · Chats · Users · More');
  ok(/Good (morning|afternoon|evening), Administrator/.test(await txt(page, '.ra-hero')), 'home greets the Administrator');
  const needs = await page.$$eval('.ra-need b', els=>els.map(e=>e.textContent));
  ok(needs.length===4 && /1 Pro payment to approve/.test(needs[0]) && /1 unread chat/.test(needs[1]) && /1 open ticket/.test(needs[2]) && /1 Pro plan ending this week/.test(needs[3]), `“needs you” list, most urgent first (${needs.join(' | ')})`);
  ok(/From Ravi Kumar/.test(await txt(page, '.ra-needs')) && /Meena Iyer/.test(await txt(page, '.ra-needs')), '… with who it is from');
  await shot(page, 'after_1_home');
  await page.click('.ra-need:nth-child(1)'); await wait(page);
  ok(await page.evaluate(()=>rbaTab==='pay'), 'tap payment → Payments');
  await page.click('.ra-nav button:nth-child(1)'); await page.click('.ra-need:nth-child(3)'); await wait(page);
  ok(await page.evaluate(()=>rbaTab==='more' && rbaSub==='tickets') && /GST report shows wrong total/.test(await txt(page,'.ra-main')), 'tap ticket → Support tickets');
  ok(await page.evaluate(()=>window.rbBack()) && await page.evaluate(()=>rbaTab==='more' && !rbaSub), 'Android back returns to More');
  await page.click('.ra-nav button:nth-child(1)'); await page.click('.ra-quick [data-rba="findUser"]'); await wait(page);
  ok(await page.evaluate(()=>rbaTab==='users' && document.activeElement && document.activeElement.id==='rbaUserQ'), 'quick action “Find user” opens Users with the search box ready');
  // ---------- chats ----------
  await page.click('.ra-nav button:nth-child(3)'); await wait(page);
  const rows = await page.$$eval('.ra-chatrow b', els=>els.map(e=>e.textContent));
  ok(rows[0]==='Meena Iyer' && rows[1]==='Arun Prakash', 'Chats: newest conversation first');
  ok(/1/.test(await txt(page, '.ra-chatrow:nth-child(1) .ra-count')) && /Yesterday/.test(await txt(page, '.ra-chatrow:nth-child(2) time')), 'unread count and WhatsApp-style times (“Yesterday”)');
  ok(!!await page.$('.ra-chatrow:nth-child(2) .ra-tick'), 'my last message shows a tick in the list');
  await page.fill('#rbaChatQ', 'arun'); await wait(page, 200);
  ok((await page.$$('.ra-chatrow')).length===1 && await page.inputValue('#rbaChatQ')==='arun', 'search chats');
  await page.fill('#rbaChatQ', ''); await wait(page, 200);
  await shot(page, 'after_2_chats');
  await page.click('.ra-chatrow:nth-child(1)'); await wait(page, 700);
  ok(/Good morning sir/.test(await txt(page, '#rbaMsgs')) && /Today/.test(await txt(page, '#rbaMsgs')), 'chat opens with day header');
  ok(await page.evaluate(()=>Object.values(__fsStore.interchangeReceipts||{}).some(r=>r.cursor && r.uid==='ad' && r.threadId==='admin_sup')), 'opening the chat tells Meena her messages were seen (✓✓ on her side)');
  ok(await page.evaluate(()=>!rbaThreadUnread(diAdminThreads.find(t=>t.id==='admin_sup'))), 'and clears the unread count');
  await page.fill('#rbaChatInput', 'Done — 3 seats added'); await page.click('[data-rba="sendChat"]'); await wait(page, 700);
  ok(/Done — 3 seats added/.test(await txt(page, '#rbaMsgs')) && !!await page.evaluate(()=>{ const b = [...document.querySelectorAll('.ra-bub.me')].pop(); return b && b.querySelector('.rb-tick.is-sent'); }), 'my message shows a single tick (sent)');  /* h50: ticks are .rb-tick is-sent / is-dlv / is-read */
  await page.evaluate(async ()=>{ const mine = Object.values(__fsStore.interchangeMessages).filter(m=>m.senderId==='ad' && m.threadId==='admin_sup').sort((a,b)=>a.createdAt.localeCompare(b.createdAt)).pop();
    await db.collection('interchangeReceipts').add({ cursor:true, threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', topic:'general', upTo:mine.createdAt, uid:'sup', name:'Meena Iyer', seenAt:new Date().toISOString() }); });
  await wait(page, 600);
  ok(await page.evaluate(()=>{ const b = [...document.querySelectorAll('.ra-bub.me')].pop(); return !!b.querySelector('.rb-tick.is-read'); }), 'turns into blue ✓✓ the moment Meena reads it');
  // a message that fails can be sent again with one tap
  await page.evaluate(()=>{ const add = db.collection('interchangeMessages').add; window.__failOnce = true; const C = db.collection.bind(db); db.collection = (p)=>{ const c = C(p); if(p==='interchangeMessages' && window.__failOnce){ c.add = async ()=>{ window.__failOnce = false; throw Object.assign(new Error('offline'), { code:'unavailable' }); }; } return c; }; });
  await page.fill('#rbaChatInput', 'Sent while offline'); await page.click('[data-rba="sendChat"]'); await wait(page, 600);
  ok(/tap the message to try again/.test(await txt(page, '#rbaMsgs')), 'a failed message says “Not sent — tap to try again”');
  await page.click('.ra-bub[data-rba="retry"]'); await wait(page, 800);
  ok(await page.evaluate(()=>Object.values(__fsStore.interchangeMessages).some(m=>m.text==='Sent while offline')) && !/try again/.test(await txt(page, '#rbaMsgs')), '… and one tap sends it');
  await shot(page, 'after_3_chat');
  await page.click('.ra-chat-who'); await wait(page);
  ok(/Meena Iyer/.test(await txt(page, '.ra-sheet h2')), 'tapping the name opens their account');
  await page.evaluate(()=>window.rbBack()); await page.evaluate(()=>window.rbBack()); await wait(page);
  // new chat with someone who has never written
  await page.click('.ra-fab'); await wait(page);
  // h103: “New chat” lists everyone; the Support filter shows every Support admin
  await page.evaluate(()=>RBA_ACT.dlFilter('support')); await wait(page, 200);
  ok((await page.$$('.ra-sheet .ra-chatrow')).length===3, 'new chat (+) lists every Support admin');
  await page.click('.ra-sheet [data-v="sup3"]'); await wait(page, 500);
  await page.fill('#rbaChatInput', 'Hello Fathima, welcome to Pro!'); await page.click('[data-rba="sendChat"]'); await wait(page, 800);
  ok(await page.evaluate(()=>!!__fsStore.interchangeThreads.admin_sup3 && __fsStore.interchangeThreads.admin_sup3.lastSenderId==='ad'), 'starting a new chat works (first message sent)');
  await page.evaluate(()=>window.rbBack()); await wait(page, 500);
  ok(/Fathima Rahman/.test(await txt(page, '.ra-chatrow:nth-child(1)')), '… and it moves to the top of the list');
  // ---------- More ----------
  await page.click('.ra-nav button:nth-child(5)'); await wait(page);
  const more = await txt(page, '.ra-main');
  ok(['Support tickets','Companies','Newsletter','Analytics','Settings & switches','Audit log','Full Admin Panel',(more.includes('Dark mode') ? 'Dark mode' : 'Appearance'),'Sign out'].every(x=>more.includes(x)), 'More: every Admin Panel area in one place');
  await shot(page, 'after_4_more');
  await page.click('[data-rba="sub"][data-v="audit"]'); await wait(page);
  await page.fill('#rbaAuditQ', 'approved'); await wait(page, 200);
  ok(/Pro approved/.test(await txt(page, '.ra-main')) && !/Signed in/.test(await txt(page, '.ra-main .ra-card')), 'Audit log search');
  await page.click('[data-rba="subBack"]'); await wait(page);
  await page.click('.ra-main [data-rba="sub"][data-v="companies"]'); await wait(page, 1200);   // h179: a phone screen of its own, no longer the desktop panel
  ok(await page.evaluate(()=>modal!=='adminPanel' && rbaSub==='companies' && !!document.getElementById('a24CoQ')), 'Companies opens its own phone screen');
  await page.evaluate(()=>window.rbBack()); await wait(page, 500);
  await page.click((await page.$('[data-rba-theme]')) ? '[data-rba-theme]' : '[data-rba89-ap="dark"]'); await wait(page, 300);
  ok(await page.evaluate(()=>document.documentElement.getAttribute('data-theme')==='dark' && localStorage.getItem('rb_darkMode')==='1'), 'dark mode switch (remembered)');
  await page.click('.ra-nav button:nth-child(1)'); await shot(page, 'after_5_home_dark');
  await page.click('.ra-nav button:nth-child(3)'); await page.click('.ra-chatrow:nth-child(2)'); await wait(page, 600); await shot(page, 'after_6_chat_dark');
  const errs = errors.filter(e=>!/send failed: Error: offline/.test(e));
  ok(errs.length===0, 'no script errors (apart from the deliberate offline send): ' + errs.join(' | '));
  await browser.close();
  console.log(`h46 RB Admin 2: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e=>{ console.error(e); process.exit(1); });
