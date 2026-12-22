// h109 — AI CFO (board pack, forecast & runway, health & valuation, budget alerts, Ask the CFO) and Firm Mode
// (clients, task board with country checklists, document requests, review notes, fees & time) in every country.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out109'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const near = (a, b, t) => Math.abs(a - b) <= (t == null ? 0.011 : t);
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 }, secure:true });
  await page.clock.setFixedTime(new Date('2026-12-23T09:00:00Z'));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.evaluate(async () => { __fsStore.users = { a1:{ id:'a1', name:'Administrator', username:'admin', role:'admin', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.a1, isAdmin:true };
    await ensureSkDemoCompany(); try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){} await loadFeatureFlags(); await loadCompanies(); });
  const G = await page.evaluate(() => ({ g:!!(GATED_TABS.cfo && GATED_TABS.firm), maps:BOOK_MAPS.includes('firmx'), pro:PRO_FLAGS.length }));
  ok(G.g && G.maps && G.pro === 11, `AI CFO and Firm Mode are Pro modules backed up with the company (${G.pro} Pro switches)`);
  const demos = ['co_skdemo','co_demo','co_kedemo','co_bwdemo','co_ghdemo','co_rudemo','co_sademo','co_ngdemo','co_usdemo','co_ukdemo','co_iedemo'];
  for (const id of demos) {
    const r = await page.evaluate(async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id===id)))); tourStep = -1; modal = null; const out = {};
      for(const [v, tabs, ui] of [['cfo', ['pack','fc','health','budget','ask'], cfoUi], ['firm', ['clients','tasks','docs','review','bill'], firmUi]]){ view = v; for(const t of tabs){ ui.tab = t; render(); await new Promise(r => setTimeout(r, 40)); const h = document.getElementById('app').innerHTML; out[v + ':' + t] = /Could not build this screen/.test(h) ? 'ERR' : (id!=='co_skdemo' && h.replace(/<script[\s\S]*?<\/script>/g, '').includes('₹')) ? '₹' : 'ok'; } }
      const P = cfoPnl(cfoLastMonth()); return { out, rev:P.rev, rows:cfoForecast('exp').rows.length }; }, id);
    const bad = Object.entries(r.out).filter(([, v]) => v!=='ok');
    ok(!bad.length && r.rows === 12, `${id}: AI CFO and Firm Mode tabs build, 12-month forecast, no ₹ abroad${bad.length ? ' — ' + JSON.stringify(bad) : ''}`);
  }
  // ---- own companies: a Kenyan trader with two years of figures, and a second client
  await page.evaluate(async () => {
    __fsStore.users.u1 = { id:'u1', name:'Grace Wanjiku', username:'gw', role:'user', plan:'paid', planExpiry:'2027-12-01' }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    const L = [{ id:'l_bank', name:'Equity Bank', group:'bank', opening:500000 }, { id:'l_cap', name:'Share Capital', group:'cap', opening:-500000 }, { id:'k_sales', name:'Sales', group:'sales', opening:0 }, { id:'k_purch', name:'Purchases', group:'purch', opening:0 }, { id:'k_rent', name:'Rent', group:'iexp', opening:0 }, { id:'k_sal', name:'Salaries', group:'iexp', opening:0 }, { id:'k_dep', name:'Depreciation', group:'iexp', opening:0 }, { id:'k_loan', name:'Bank loan', group:'secloan', opening:-200000 }, { id:'k_fa', name:'Equipment', group:'fa', opening:200000 }, { id:'k_c1', name:'Naivas Ltd', group:'sundeb', opening:0 }];
    const V = []; let n = 0; const P = (date, type, e) => V.push({ id:'v' + (n++), date, type, narration:type, entries:e.map(([l, dr, cr]) => ({ ledgerId:l, dr, cr })) });
    for(let k = 0; k < 24; k++){ const d = new Date(Date.UTC(2025, k, 15)).toISOString().slice(0, 10), mk = d.slice(0, 7), s = 100000 + k * 2000, c = Math.round(s * 0.6);
      if(mk > '2026-11') break; P(d, 'Sales', [['k_c1', s, 0], ['k_sales', 0, s]]); P(d, 'Receipt', [['l_bank', s, 0], ['k_c1', 0, s]]); P(d, 'Payment', [['k_purch', c, 0], ['l_bank', 0, c]]); P(d, 'Payment', [['k_rent', 10000, 0], ['l_bank', 0, 10000]]); P(d, 'Payment', [['k_sal', 15000, 0], ['l_bank', 0, 15000]]); P(d, 'Journal', [['k_dep', 1000, 0], ['k_fa', 0, 1000]]); }
    const SV = [{ id:'s1', employeeId:'e1', month:'2026-11', basic:15000, hra:0, allowances:0, bonus:0, pf:900, esi:412.5, pt:225, tds:0, employerPF:900, employerESI:225, netPay:13462.5, generatedAt:'2026-11-30T10:00:00Z' }];
    const mk = (id, name) => ({ id, name, constitution:'Private Limited Company (Ltd)', country:RB_KE, state:'Nairobi', ownerId:'u1', fyStart:'2026-01-01', booksFrom:'2025-01-01', currencySymbol:'KSh', currencyFormalName:'KES', afPin:'P051999999Z', afVatOn:true, incorporationDate:'2019-03-01', ledgers:JSON.parse(JSON.stringify(L)), vouchers:id==='co_g1' ? V : [], employees:[{ id:'e1', name:'Otieno' }], salaryVouchers:id==='co_g1' ? SV : [], budgets:[], afTax:{}, afCorp:{ profile:{} } });
    __fsStore.companies.co_g1 = mk('co_g1', 'Kilimani Traders Ltd'); __fsStore.companies.co_g2 = mk('co_g2', 'Lavington Clinic Ltd'); __fsStore.companies.co_x = { ...mk('co_x', 'Someone Else Ltd'), ownerId:'zz' };
    await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_g1')))); tourStep = -1; modal = null;
  });
  await page.waitForTimeout(300);
  const A = await page.evaluate(async () => {
    const P = cfoPnl('2026-11'), St = cfoStory('2026-11'), F = cfoForecast('exp'), W = cfoForecast('worst'), H = cfoHealth(), V = cfoValuation();
    const nb = await cfoMakeBudgets(25), fy = fyLabelForDate(aiToday()); const B0 = cfoBudget();
    const rentB = state.budgets.find(b => b.ledgerId==='k_rent' && b.fy===fy); rentB.amount = 60000; const B1 = cfoBudget();
    const w = cfoWhatIf({ hires:2, salary:60000, price:0, vol:0, cost:0, oneoff:0 }), w2 = cfoWhatIf({ hires:0, salary:0, price:0, vol:0, cost:0, oneoff:99999999 });
    const chat = [aiChatAnswer('can I afford to hire 2 people at 60,000').text, aiChatAnswer('what if prices go up 5%').text, aiChatAnswer('what is my runway').text, aiChatAnswer('valuation of my business').text];
    let printed = ''; const P0 = printHTMLDocument; printHTMLDocument = h => { printed += h; }; cfoUi.mk = '2026-11'; cfoPrint(false); const doc = printed; printed = ''; cfoPrint(true); const sl = printed; printHTMLDocument = P0;
    view = 'cfo'; cfoUi.tab = 'pack'; render();
    return { P, story:St.S.join(' '), D:St.D.map(x => x.l.name), rows:F.rows.length, f1:F.rows[0].rev, run:F.runOut, wrun:W.runOut, H:{ overall:H.overall, cr:H.cr, de:H.de, ebitda:H.ebitda, debt:H.B.debt, cash:H.B.cash }, V:V.V.map(x => x[1]), mult:V.mult, nb, alerts0:B0.alerts.length, alerts1:B1.alerts.map(x => x.ledger.name), w, w2:w2.verdict, chat, doc:doc.includes('board pack') && doc.includes('Kilimani'), sl:(sl.match(/class="sl/g) || []).length };
  });
  ok(near(A.P.rev, 144000) && near(A.P.cogs, 86400) && near(A.P.opex, 25000) && near(A.P.dep, 1000) && near(A.P.np, 31600), `P&L for Nov 2026: revenue ${A.P.rev}, cost of sales ${A.P.cogs}, net ${A.P.np}`);
  ok(/up 1\.4%/.test(A.story) && /same month last year/.test(A.story), 'what changed: month-on-month and year-on-year explained — ' + A.story.slice(0, 160));
  ok(A.rows === 12 && A.f1 > 140000 && !A.run, `forecast: 12 months, growing revenue (${A.f1}), cash positive`);
  ok(A.H.debt === 200000 && A.H.overall >= 50, `health: debt ${A.H.debt}, score ${A.H.overall}`);
  ok(near(A.V[0], A.H.ebitda * A.mult - A.H.debt + A.H.cash, 1) && A.V.filter(v => v > 0).length >= 3, 'valuation: EBITDA multiple less debt plus cash, and three more methods');
  ok(A.nb >= 4 && A.alerts0 === 0, `budgets created from last year (${A.nb} lines), nothing flagged at +25%`);
  ok(A.alerts1.includes('Rent'), 'budget alert: rent overspent against a lower budget');
  ok(near(A.w.hire, 2 * 60000 * (1 + 1125 / 15000), 1) && A.w.newNp < A.w.base, `Ask the CFO: 2 hires at 60,000 cost ${A.w.hire} a month with employer costs`);
  ok(/^No — the one-off/.test(A.w2), 'a one-off spend bigger than the bank balance is refused');
  ok(/costs about/.test(A.chat[0]) && /Prices up 5%/.test(A.chat[1]) && /12 months/.test(A.chat[2]) && /Indicative value/.test(A.chat[3]), 'AI chat answers hiring, price, runway and valuation questions');
  ok(A.doc && A.sl >= 7, `board pack prints as a document and as ${A.sl} slides`);
  await page.screenshot({ path:`${OUT}/after_cfo.png` });
  // ---- Firm Mode
  const Fm = await page.evaluate(async () => {
    view = 'firm'; firmUi.tab = 'clients'; render();
    const C = firmClients().map(c => c.id), canX = firmCanEdit(companies.find(c => c.id==='co_x'));
    document.querySelector('[data-firm="tplall"]').click(); await new Promise(r => setTimeout(r, 400));
    const g1 = firmOf(companies.find(c => c.id==='co_g1')).tasks.length, g2 = (__fsStore.companies.co_g2.firmx || { tasks:[] }).tasks.length, gx = ((__fsStore.companies.co_x.firmx || {}).tasks || []).length;
    firmUi.tab = 'tasks'; render(); const t0 = firmOf(companies.find(c => c.id==='co_g2')).tasks[0]; document.querySelector(`[data-firm="tmove"][data-id="${t0.id}"][data-s="review"]`).click(); await new Promise(r => setTimeout(r, 300));
    const moved = __fsStore.companies.co_g2.firmx.tasks.find(x => x.id===t0.id).status;
    firmUi.tab = 'docs'; firmUi.cl = 'co_g1'; render(); document.getElementById('firmDp').value = 'November 2026'; document.querySelector('[data-firm="dadd"]').click(); await new Promise(r => setTimeout(r, 300));
    const f1 = firmOf(companies.find(c => c.id==='co_g1')), msg = firmDocMsg(companies.find(c => c.id==='co_g1'), f1.docs);
    firmUi.tab = 'review'; render(); document.getElementById('firmRt').value = 'Rent should be split by branch'; document.querySelector('[data-firm="nadd"]').click(); await new Promise(r => setTimeout(r, 300));
    const nid = firmOf(companies.find(c => c.id==='co_g1')).notes[0].id; render(); document.querySelector(`[data-firm="nfix"][data-id="${nid}"]`).click(); await new Promise(r => setTimeout(r, 200)); render(); document.querySelector(`[data-firm="nsign"][data-id="${nid}"]`).click(); await new Promise(r => setTimeout(r, 200));
    const note = state.firmx.notes[0];
    firmUi.tab = 'bill'; render(); document.getElementById('firmHh').value = '3.5'; document.getElementById('firmHw').value = 'Priya'; document.querySelector('[data-firm="hadd"]').click(); await new Promise(r => setTimeout(r, 200)); render(); document.getElementById('firmBa').value = '15000'; document.querySelector('[data-firm="badd"]').click(); await new Promise(r => setTimeout(r, 200));
    const st = firmStats(companies.find(c => c.id==='co_g1'));
    firmUi.tab = 'clients'; render(); const html = document.getElementById('app').innerHTML;
    const chat = aiChatAnswer('show my clients in firm mode').text;
    return { C, canX, g1, g2, gx, moved, msg, note:note.status + '|' + note.signBy, hrs:st.hrs, unpaid:st.unpaid, saved:!!__fsStore.companies.co_g1.firmx && __fsStore.companies.co_g1.firmx.bills.length===1, rupee:html.includes('₹'), chat };
  });
  ok(Fm.C.includes('co_g1') && Fm.C.includes('co_g2') && !Fm.C.some(id => /demo/.test(id)), 'client list: own companies, sample companies left out');
  ok(Fm.g1 >= 5 && Fm.g2 >= 5 && Fm.gx === 0 && Fm.canX === false, `Kenya monthly checklist added to each own client (${Fm.g1}, ${Fm.g2}); another owner’s company is not changed`);
  ok(Fm.moved === 'review', 'task moved to “For review” and saved on that client');
  ok(/Bank statements/.test(Fm.msg) && /November 2026/.test(Fm.msg), 'document request message for WhatsApp / email');
  ok(Fm.note === 'signed|Grace Wanjiku', 'review note: added, fixed, signed off');
  ok(near(Fm.hrs, 3.5) && near(Fm.unpaid, 15000) && Fm.saved, 'time and fee invoice recorded and saved');
  ok(!Fm.rupee && /client companies/.test(Fm.chat), 'Firm Mode: no ₹ for Kenya; AI chat summarises the clients');
  await page.screenshot({ path:`${OUT}/after_firm.png` });
  await page.evaluate(() => { firmUi.tab = 'tasks'; firmUi.cl = ''; render(); }); await page.waitForTimeout(200); await page.screenshot({ path:`${OUT}/after_tasks.png` });
  const free = await page.evaluate(() => { currentUser = { ...currentUser, plan:'free', planExpiry:'' }; return [isTabGated('cfo'), isTabGated('firm')]; });
  ok(free[0] === true && free[1] === true, 'free plan: AI CFO and Firm Mode are Pro');
  ok(clean(errors).length === 0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h109 AI CFO & Firm Mode: ${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
