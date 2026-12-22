// h58 — AI command centre, anomaly watch, AI chat, module redesign; dashboard AI strip, voucher speed, polish.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out58'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
async function books(o){
  const h = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 }, ...(o||{}) });
  h.page.on('dialog', d => d.accept().catch(()=>{}));
  await h.page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c; delete __fsStore.companies.co_skdemo;
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    await loadFeatureFlags(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.c1))); tourStep=-1; modal=null; render(); });
  await h.page.waitForTimeout(400); return h;
}
(async () => {
  const { browser, page, errors } = await books();
  // ---- words
  ok(await page.evaluate(() => rbAmountWords(113800) === 'Rupees One Lakh Thirteen Thousand Eight Hundred Only'), 'amount in words (lakh): ' + await page.evaluate(() => rbAmountWords(113800)));
  ok(await page.evaluate(() => rbAmountWords(123456789.5) === 'Rupees Twelve Crore Thirty Four Lakh Fifty Six Thousand Seven Hundred Eighty Nine and Fifty Paise Only'), 'amount in words (crore + paise): ' + await page.evaluate(() => rbAmountWords(123456789.5)));
  // ---- dashboard AI strip
  ok(await page.evaluate(() => { view='dashboard'; render(); const s = document.querySelector('.ai-strip'); const t = document.querySelector('.today-head') || document.querySelector('.dash-section'); return !!s && !!t && (s.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING); }), 'Dashboard opens with the AI strip on top (above Today)');
  ok(await page.evaluate(() => /Books health/.test(document.querySelector('.ai-strip').innerText) && document.querySelectorAll('.ai-strip-list li').length >= 1), 'strip shows the health score and what needs you');
  await page.screenshot({ path: OUT + '/t_dashboard.png' });
  await page.evaluate(() => document.querySelector('[data-ai-strip="tab:home"]').click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => view==='ai' && aiTab==='home' && !!document.querySelector('.ai-hero')), '“Open AI Accountant” goes to the command centre');
  // ---- command centre
  const cc = await page.evaluate(() => { const h = aiHealth(); return { score:h.score, sum:h.parts.reduce((s,p)=>s+p.got,0), max:h.parts.reduce((s,p)=>s+p.max,0), inbox:document.querySelectorAll('.ai-inbox-list li').length, kpis:document.querySelectorAll('.ai-k').length, tabs:document.querySelectorAll('.ai-tabs2 [role="tab"]').length, tools:document.querySelectorAll('.ai-card').length, intro:!!document.querySelector('.ai-intro') }; });
  ok(cc.score === cc.sum && cc.max === 100 && cc.score >= 0 && cc.score <= 100, 'books health is a 0–100 score built from six parts: ' + JSON.stringify(cc));
  ok(cc.kpis === 4 && cc.inbox >= 1 && cc.tabs >= 11 && cc.tools >= 8 && cc.intro, 'hero KPIs, AI inbox, 11+ tool tabs, 8+ tool cards and the first-run guide');
  const first = await page.evaluate(() => aiInbox()[0].key);
  await page.evaluate(() => document.querySelector('[data-ai-snooze]').click()); await page.waitForTimeout(400);
  ok(await page.evaluate(k => !aiInbox().some(i => i.key===k) && !!__fsStore.companies.c1.aiBook.snooze[k], first), '“Later” hides an inbox item until tomorrow (saved)');
  await page.evaluate(() => document.getElementById('aiIntroDone').click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !document.querySelector('.ai-intro') && __fsStore.companies.c1.aiBook.introSeen===true), '“Got it” closes the first-run guide for good');
  await page.screenshot({ path: OUT + '/t_command.png' });
  // keys
  await page.keyboard.press('6'); await page.waitForTimeout(200);
  ok(await page.evaluate(() => aiTab==='watch'), 'key 6 opens Anomaly Watch');
  await page.keyboard.press('/'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => aiTab==='chat' && document.activeElement && document.activeElement.id==='aiChatText'), '/ opens the chat with the cursor in the box');
  // ---- anomaly watch with planted problems
  await page.evaluate(() => {
    const sup = state.ledgers.find(l => l.id==='sk_sundcr1'); sup.gstin = '33ABCDE1234F1Z5';
    const P = (id, date, type, entries, extra) => state.vouchers.push({ id, date, type, narration:'test', entries, createdAt:'2026-09-29T10:00:00Z', ...(extra||{}) });
    P('t_dup1', '2026-09-10', 'Payment', [{ ledgerId:'sk_iexp_prof', dr:45000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:45000 }]);
    P('t_dup2', '2026-09-14', 'Payment', [{ ledgerId:'sk_iexp_prof', dr:45000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:45000 }]);
    P('t_cash', '2026-09-12', 'Payment', [{ ledgerId:'sk_iexp_elec', dr:18000, cr:0 }, { ledgerId:'l_cash', dr:0, cr:18000 }]);
    P('t_nogst', '2026-09-15', 'Purchase', [{ ledgerId:'sk_purch', dr:50000, cr:0 }, { ledgerId:'sk_sundcr1', dr:0, cr:50000 }]);
    P('t_late', '2026-06-01', 'Journal', [{ ledgerId:'sk_iexp_tel', dr:30000, cr:0 }, { ledgerId:'sk_curl', dr:0, cr:30000 }]);
    currentCompany.approvalSettings = { enabled:true, threshold:100000, types:[] };
    P('t_sp1', '2026-09-20', 'Payment', [{ ledgerId:'sk_sundcr2', dr:60000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:60000 }]);
    P('t_sp2', '2026-09-20', 'Payment', [{ ledgerId:'sk_sundcr2', dr:55000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:55000 }]);
    aiCache.m = {}; aiTab='watch'; render(); });
  const w = await page.evaluate(() => aiWatch().map(x => x.kind + ':' + x.ids.join(',')));
  ok(w.some(x => x.startsWith('dup:') && x.includes('t_dup1') && x.includes('t_dup2')), 'finds the duplicate payment');
  ok(w.some(x => x.startsWith('cash40a:') && x.includes('t_cash')), 'finds cash over ₹10,000 (Sec 40A(3))');
  ok(await page.evaluate(() => aiWatch().filter(x => x.kind==='cash40a' && /Direct Wages/.test(x.title)).length === 1 && aiWatch().some(x => x.count >= 3)), 'a monthly habit (wages in cash) is one grouped warning, not one per month');
  ok(w.some(x => x.startsWith('gst:') && x.includes('t_nogst')), 'finds a bill with no GST from a GST-registered supplier');
  ok(w.some(x => x.startsWith('split:') && x.includes('t_sp1') && x.includes('t_sp2')), 'finds a payment split to dodge the approval limit');
  ok(w.some(x => x.startsWith('late:') && x.includes('t_late')), 'finds a back-dated entry');
  await page.screenshot({ path: OUT + '/t_watch.png' });
  const dupKey = await page.evaluate(() => aiWatch().find(x => x.kind==='dup' && x.ids.includes('t_dup1')).key);
  await page.evaluate(k => document.querySelector(`[data-ai-wok="${CSS.escape(k)}"]`).click(), dupKey); await page.waitForTimeout(400);
  ok(await page.evaluate(k => !aiWatch().some(x => x.key===k) && !!__fsStore.companies.c1.aiBook.okFlags[k], dupKey), '“Looks fine” hides it for good (saved for the company)');
  await page.evaluate(() => document.querySelector('[data-ai-openv]').click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => view==='voucher' && !!vform && !!vform.id), '“Open entry” opens the voucher for editing');
  await page.evaluate(() => { vform = null; currentCompany.approvalSettings = null; view='ai'; aiTab='chat'; render(); });
  // ---- chat
  const send = async (t) => { await page.evaluate(t => aiChatSend(t), t); await page.waitForTimeout(250); return page.evaluate(() => { const m = aiUi.chat.msgs[aiUi.chat.msgs.length-1]; return { text:m.text, list:m.list||[], actions:(m.actions||[]).map(a => a.act) }; }); };
  let r = await send('Who owes me the most?');
  ok(/owe you/.test(r.text) && r.list.length >= 1, 'chat: who owes me the most → list: ' + r.text);
  r = await send('Why did expenses change last month?');
  ok(/Expenses (rose|fell|stayed)/.test(r.text) && r.actions[0].startsWith('explain:'), 'chat: why did expenses change → explanation: ' + r.text.slice(0,90));
  r = await send('anything suspicious?');
  ok(/worth a look/.test(r.text) && r.list.length >= 1, 'chat: anything suspicious → warnings');
  r = await send('what is my books health score');
  ok(/\d+\/100/.test(r.text), 'chat: health score');
  const n0 = await page.evaluate(() => state.vouchers.length);
  r = await send('paid 2500 for electricity by bank');
  ok(/Payment/.test(r.text) && /2,500/.test(r.text) && r.actions[0].startsWith('post:'), 'chat: an entry shows a confirm card first: ' + r.text);
  ok(await page.evaluate(n => state.vouchers.length === n, n0), 'nothing is posted until you press the button');
  await page.screenshot({ path: OUT + '/t_chat.png' });
  await page.evaluate(() => [...document.querySelectorAll('[data-ai-chatact]')].find(b => b.dataset.aiChatact.startsWith('post:')).click()); await page.waitForTimeout(500);
  ok(await page.evaluate(n => state.vouchers.length===n+1 && state.vouchers[n].aiSource==='chat' && state.vouchers[n].entries.some(e => e.ledgerId==='sk_iexp_elec' && e.dr===2500) && state.vouchers[n].entries.some(e => e.ledgerId==='l_bank' && e.cr===2500), n0), 'Post records Dr Electricity / Cr Bank ₹2,500');
  r = await send('post the accruals for oct 2026');
  ok(r.actions.some(a => a==='accruals:2026-10'), 'chat: post accruals offers a Post button for Oct 2026: ' + r.text);
  r = await send('forecast next year');
  ok(/FY 2027-28 forecast/.test(r.text), 'chat: forecast next year');
  r = await send('what is the meaning of life');
  ok(r.text.length > 5, 'chat: unknown questions fall back politely (Ask Your Books / suggestions)');
  // ---- voucher speed
  await page.evaluate(() => { vform = null; view='voucher'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.querySelectorAll('.rb-qchip').length >= 3), 'Voucher: frequent-ledger chips shown');
  await page.evaluate(() => document.querySelector('.rb-qchip[data-rb-qside="dr"]').click()); await page.waitForTimeout(250);
  ok(await page.evaluate(() => !!vform.entries[0].ledgerId && vform.entries.find(e => e.side==='dr').ledgerId === vform.entries[0].ledgerId), 'a chip fills the next empty Debit line');
  await page.evaluate(() => { vform.entries[0].dr = 2500; vform.entries[1].cr = 2500; render(); });
  ok(await page.evaluate(() => /Rupees Two Thousand Five Hundred Only/.test((document.getElementById('rbWords')||{}).textContent||'')), 'amount in words under the voucher');
  await page.evaluate(() => document.body.focus());
  await page.keyboard.press('F6'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => vform.type==='Receipt'), 'F6 switches to Receipt (Tally key)');
  await page.keyboard.press('F9'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => vform.type==='Purchase'), 'F9 switches to Purchase');
  await page.keyboard.press('F4'); await page.waitForTimeout(250);
  ok(await page.evaluate(() => vform.type==='Contra'), 'F4 switches to Contra');
  await page.keyboard.press('F2'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.activeElement && document.activeElement.id==='vdate'), 'F2 goes to the date');
  ok(await page.evaluate(() => /F4/.test(document.querySelector('.v-keys').textContent)), 'key hints mention the Tally keys');
  await page.screenshot({ path: OUT + '/t_voucher.png' });
  // ---- polish
  ok(await page.evaluate(() => { const el = document.querySelector('.tab-msym'); return !el || getComputedStyle(el).fontSize==='0px' || document.documentElement.classList.contains('rb-msym-ok'); }), 'icon-font names are hidden until the icon font loads');
  ok(errors.length === 0, 'no errors ' + errors.join(' | '));
  await browser.close();
  // ---- Gemini fallback in chat
  { const { browser, page, errors } = await books({ initScript: () => { window.__rbAppCheckTest = true; } });
    await page.route(/firebasevertexai\.googleapis\.com/, route => route.fulfill({ status:200, contentType:'application/json', body: JSON.stringify({ candidates:[{ content:{ parts:[{ text:'Focus on collections first.' }] } }] }) }));
    await page.evaluate(() => { firebase.appCheck = () => ({ getToken: async () => ({ token:'t' }) }); aiBook().settings.gemini = true; view='ai'; aiTab='chat'; render(); });
    await page.evaluate(() => aiChatSend('what is the meaning of life')); await page.waitForTimeout(600);
    ok(await page.evaluate(() => aiUi.chat.msgs.some(m => m.gem && /collections/.test(m.text))), 'with Gemini on, questions the device cannot answer go to Gemini');
    ok(errors.length === 0, 'no errors (Gemini chat)');
    await browser.close(); }
  // ---- phone
  { const { browser, page } = await books({ viewport:{ width:390, height:844 }, ctx:{ isMobile:true, hasTouch:true } });
    for (const t of ['home','chat','watch']) {
      await page.evaluate(t => { view='ai'; aiTab=t; render(); window.scrollTo(0,0); }, t); await page.waitForTimeout(200);
      ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), `phone: AI ${t} fits the width`);
      await page.screenshot({ path: OUT + `/t_phone_${t}.png` });
    }
    await page.evaluate(() => { view='dashboard'; render(); }); await page.waitForTimeout(200);
    ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth <= 1), 'phone: dashboard with the AI strip fits');
    await page.screenshot({ path: OUT + '/t_phone_dashboard.png' });
    await page.evaluate(() => { vform = null; view='voucher'; render(); }); await page.waitForTimeout(200);
    ok(await page.evaluate(() => { const b = document.getElementById('saveVoucher'); return b && getComputedStyle(b.parentElement).position==='sticky' && parseFloat(getComputedStyle(document.getElementById('vnarr')).fontSize) >= 16; }), 'phone: Save stays reachable (sticky) and inputs are 16px (no iOS zoom)');
    await page.screenshot({ path: OUT + '/t_phone_voucher.png' });
    await browser.close(); }
  console.log(`h58 AI + UX: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
