// h61 — the company's country decides the tax system: India → GST + ROC, UAE → VAT & Tax + Company Compliance.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out61'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  const { browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 } });
  page.on('dialog', d => d.accept().catch(()=>{}));
  await page.evaluate(async () => {
    __fsStore.users = { u1:{ id:'u1', name:'Santhosh Kumar', username:'santhosh', role:'user', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany();
    const c = JSON.parse(JSON.stringify(__fsStore.companies.co_skdemo)); c.id='c1'; c.name='Sri Lakshmi Traders'; c.ownerId='u1'; c.groupId=null; __fsStore.companies.c1 = c;
    try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    await loadFeatureFlags(); await loadCompanies(); });
  const tabs = () => page.evaluate(() => [...document.querySelectorAll('#appSidebar .navtab')].map(b => b.dataset.tab));

  // ---- the shared UAE demo company
  const shared = await page.evaluate(() => ({ ids:companies.map(c => c.id), uae: !!__fsStore.companies.co_demo, n:(__fsStore.companies.co_demo||{}).vouchers.length, owner:(__fsStore.companies.co_demo||{}).ownerId, country:(__fsStore.companies.co_demo||{}).country }));
  ok(shared.uae && shared.ids.includes('co_demo') && shared.owner===null && shared.country==='United Arab Emirates' && shared.n > 400, 'a shared UAE demo company is created and shows for every user: ' + JSON.stringify({ ...shared, ids:shared.ids.length }));
  ok(await page.evaluate(() => /companyId == 'co_demo'/.test(RECOMMENDED_FIRESTORE_RULES)), 'Firestore rules let every signed-in user read it (and only an admin change it) — h62: it lives under co_demo, already in the published rules');

  // ---- India company: GST + ROC only
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='c1')))); tourStep=-1; modal=null; view='dashboard'; render(); });
  await page.waitForTimeout(400);
  let t = await tabs();
  ok(t.includes('gst') && t.includes('roc') && !t.includes('vat') && !t.includes('uaecorp'), 'India company: sidebar shows GST and ROC Filings, not the UAE modules');
  await page.evaluate(() => goToTab('vat')); await page.waitForTimeout(200);
  ok(await page.evaluate(() => view==='gst'), 'India company: asking for VAT opens GST');
  ok(await page.evaluate(() => fmt(1234567.5)==='12,34,567.50' && !/\bAED\b/.test(document.getElementById('app').textContent)), 'India company keeps ₹ and lakh grouping');

  // ---- UAE demo: VAT + Company Compliance only, AED, read-only for non-admins
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_demo')))); tourStep=-1; modal=null; view='dashboard'; render(); });
  await page.waitForTimeout(500);
  t = await tabs();
  ok(t.includes('vat') && t.includes('uaecorp') && !t.includes('gst') && !t.includes('roc'), 'UAE company: sidebar shows VAT & Tax and Company Compliance instead of GST and ROC: ' + t.join(','));
  ok(await page.evaluate(() => isReadOnlyMode()), 'the shared UAE demo is view-only for a normal user');
  ok(await page.evaluate(() => fmt(1234567.5)==='1,234,567.50' && !/₹/.test(document.getElementById('app').textContent) && /AED/.test(document.getElementById('app').textContent)), 'UAE company shows AED with international grouping — no ₹ anywhere on screen');
  await page.evaluate(() => goToTab('gst')); await page.waitForTimeout(300);
  ok(await page.evaluate(() => view==='vat' && /VAT & Tax — UAE/.test(document.querySelector('.masthead h1').textContent)), 'asking for GST in a UAE company opens UAE VAT');
  await page.screenshot({ path: OUT + '/t_vat_home.png' });
  await page.evaluate(() => { view='dashboard'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => cosObligations().some(o => /Salaries through WPS|Renew the trade licence/.test(o.title)) && !rbTodo().some(x => /GSTR/.test(x.t)) && !/GSTR-3B/.test(document.getElementById('app').textContent)), 'the to-do list uses the UAE dates, not GSTR-3B');
  await page.evaluate(() => goToTab('vat')); await page.waitForTimeout(200);
  await page.evaluate(() => goToTab('roc')); await page.waitForTimeout(300);
  ok(await page.evaluate(() => view==='uaecorp' && document.querySelectorAll('.uae-obl > li').length >= 5), 'asking for ROC opens UAE Company Compliance with its calendar');
  await page.screenshot({ path: OUT + '/t_corp_home.png' });

  // ---- VAT 201 maths on the demo
  const v201 = await page.evaluate(() => {
    const per = uaeVatPeriods(12).find(p => p.key==='2026-07'), r = uaeVat201(per), m = uaeVatLedgerMoves(per);
    const settle = state.vouchers.find(v => v.uaeVatSettle==='2026-07'), sAmt = settle.entries.find(e => e.ledgerId==='l_vat_fta').cr;
    const boxes = ['1a','1b','1c','1d'].map(k => r.B[k].vat);
    return { net:r.net, moves:m.net, sAmt, b8:r.b8.vat, sum: Math.round(['1a','1b','1c','1d','1e','1f','1g','2','3','4','5','6','7'].reduce((s, k) => s + r.B[k].vat, 0)*100)/100, b4:r.B['4'].amt, b5:r.B['5'].amt, b3:r.B['3'].vat, b6:r.B['6'].vat, b10:r.B['10'].vat, boxes, filed:!!r.filed, label:per.label, due:per.due };
  });
  ok(v201.b8===v201.sum && Math.abs(v201.net - v201.moves) < 0.01 && Math.abs(v201.net - v201.sAmt) < 0.01, 'VAT 201: box 8 adds up, box 14 equals the VAT ledgers and the settlement posted: ' + JSON.stringify({ net:v201.net, moves:v201.moves, s:v201.sAmt }));
  ok(v201.boxes.every(x => x > 0), 'standard-rated sales are split by emirate (1a Abu Dhabi, 1b Dubai, 1c Sharjah, 1d Ajman): ' + v201.boxes.join(', '));
  ok(v201.b4 > 0 && v201.b5 > 0 && v201.b3 > 0 && v201.b6 > 0 && Math.abs(v201.b10 - (v201.b3 + v201.b6)) < 0.01, 'zero-rated (4), exempt (5), reverse charge (3), imports (6) and recoverable reverse charge (10) are all filled');
  ok(v201.filed && v201.label==='Jul – Sept 2026' && v201.due==='2026-10-28', 'quarterly periods with the due date 28 days after the quarter: ' + v201.label + ' ' + v201.due);
  await page.evaluate(() => { view='vat'; uaeUi.vt='return'; uaeUi.per='2026-07'; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.querySelectorAll('.uae-201 tbody tr').length >= 19 && /Standard rated supplies in Dubai/.test(document.querySelector('.uae-201').textContent)), 'the return screen shows every VAT 201 box');
  await page.evaluate(() => document.querySelector('[data-uae-box="1b"]').click()); await page.waitForTimeout(250);
  ok(await page.evaluate(() => document.querySelectorAll('.uae-drill tr').length > 3), 'clicking a box lists the entries behind it');
  await page.screenshot({ path: OUT + '/t_vat_return.png', fullPage:false });
  const ct = await page.evaluate(() => { const e = uaeCtEstimate('2025-26', { sbr:true }); return { ct:e.ct, booked:e.booked, due:e.due, sbrOk:e.sbrOk, taxable:e.taxable }; });
  ok(ct.ct > 0 && Math.abs(ct.ct - ct.booked) < 1 && ct.due==='2026-09-30' && !ct.sbrOk && Math.abs(ct.ct - Math.round((ct.taxable - 375000)*0.09*100)/100) < 0.02, 'corporate tax: 9% above AED 375,000, due 9 months after the year, matches what is booked: ' + JSON.stringify(ct));
  const ob = await page.evaluate(() => uaeCorpObligations().map(o => o.id + ':' + o.status));
  ok((ob.includes('licence:later') || ob.includes('licence:soon')) && ob.includes('agm:done') && ob.includes('afs:done') && ob.includes('ctret:done') && ob.some(x => x.startsWith('wps:')) && ob.some(x => x.startsWith('esr:')), 'compliance calendar: licence renewal, AGM, audited accounts, CT return, WPS, ESR status: ' + ob.join(' '));
  const inv = await page.evaluate(() => { const v = state.vouchers.find(x => x.type==='Sales' && x.vat && x.entries.some(e => e.ledgerId==='ae_c2')); return { h:uaeTaxInvoiceHtml(v), x:uaeInvoiceXml(v) }; });
  ok(/TAX INVOICE/.test(inv.h) && /فاتورة ضريبية/.test(inv.h) && /100987654300003/.test(inv.h) && /100234567800003/.test(inv.h), 'bilingual tax invoice with both TRNs');
  ok(/<Invoice /.test(inv.x) && /<cbc:CompanyID>100987654300003<\/cbc:CompanyID>/.test(inv.x) && /pint:billing-1@ae-1/.test(inv.x) && /<cbc:Percent>5<\/cbc:Percent>/.test(inv.x), 'e-invoice XML in the PINT AE structure');
  const ai = await page.evaluate(() => { const g = aiGstCheck('2026-08'); aiUi.chat.msgs = []; return { uae:g.uae, label:g.per.label, html: aiTaxView().slice(0, 4000), chat: aiChatAnswer('what is my vat return').text }; });
  ok(ai.uae && /VAT return check/.test(ai.html) && /Corporate tax/.test(ai.html) && /VAT return/.test(ai.chat) && !/GSTR|TDS/.test(ai.html), 'AI Accountant talks UAE VAT and corporate tax (no GST/TDS) for a UAE company');
  ok(await page.evaluate(() => gstccReturns().length===0), 'Indian GST return reminders are switched off for a UAE company');
  // admin can edit the shared UAE demo
  ok(await page.evaluate(() => { const u = currentUser; currentUser = { ...u, role:'admin', isAdmin:true }; const r = !isReadOnlyMode(); currentUser = u; return r; }), 'only the Administrator can edit the UAE demo');

  // ---- Create a new UAE company with the wizard
  await page.evaluate(() => { screen='gateway'; currentCompany=null; companyCreateModalOpen = true; coformStep = 1; coform = coBlankForm(); renderGateway(); });
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-co-country="United Arab Emirates"]').click()); await page.waitForTimeout(200);
  const w1 = await page.evaluate(() => ({ c:coform.country, cur:coform.currencyFormalName, sym:coform.currencySymbol, fy:coform.fyStart, forms:[...document.querySelectorAll('#coConstitution option')].map(o => o.textContent).includes('Limited Liability Company (LLC)') }));
  ok(w1.c==='United Arab Emirates' && w1.cur==='AED' && w1.sym==='AED' && /-01-01$/.test(w1.fy) && w1.forms, 'choosing UAE sets AED, a calendar year and UAE legal forms: ' + JSON.stringify(w1));
  await page.screenshot({ path: OUT + '/t_wizard_country.png' });
  await page.evaluate(() => { Object.assign(coform, { name:'Desert Rose Trading LLC', constitution:'Limited Liability Company (LLC)', industry:'Supermarket & Grocery', address:'Shop 4, Al Barsha 1', city:'Dubai', state:'Dubai', email:'accounts@desertrose.example', mobile:'+971 50 765 4321' }); coformStep = 4; renderGateway(); });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => !!document.getElementById('coTrn') && !document.getElementById('coGSTIN') && !document.getElementById('coPAN') && !!document.getElementById('coAuth')), 'step 4 asks for TRN, VAT period, corporate tax TRN and licence — not GSTIN/PAN');
  await page.fill('#coTrn', '12345'); await page.evaluate(() => document.getElementById('coNextBtn').click()); await page.waitForTimeout(200);
  ok(await page.evaluate(() => coformStep===4), 'a short TRN is refused');
  await page.fill('#coTrn', '100555666700003'); await page.fill('#coCtTrn', '100555666700013'); await page.selectOption('#coAuth', 'dmcc'); await page.fill('#coLicNo', 'DMCC-123456'); await page.fill('#coLicExp', '2027-02-20');
  await page.screenshot({ path: OUT + '/t_wizard_tax.png' });
  await page.evaluate(() => document.getElementById('coNextBtn').click()); await page.waitForTimeout(200);
  await page.evaluate(() => { coformStep = 6; renderGateway(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => /TRN/.test(document.querySelector('.cw-letter-ids').textContent) && /Tax & licence/.test(document.getElementById('cwBody').textContent)), 'review shows the TRN and licence');
  await page.evaluate(() => document.getElementById('createCoBtn').click()); await page.waitForTimeout(900); await page.evaluate(() => { tourStep=-1; render(); });
  const nc = await page.evaluate(() => ({ id:currentCompany && currentCompany.id, c:currentCompany && currentCompany.country, trn:currentCompany && currentCompany.trn, led:state.ledgers.map(l => l.id), auth: state.uaeCorp && state.uaeCorp.profile && state.uaeCorp.profile.authority, exp: state.uaeCorp && state.uaeCorp.profile && state.uaeCorp.profile.licenceExpiry }));
  ok(nc.c==='United Arab Emirates' && nc.trn==='100555666700003' && nc.led.includes('l_vat_out') && nc.led.includes('l_vat_rcm_in') && !nc.led.includes('l_ocgst') && nc.auth==='dmcc' && nc.exp==='2027-02-20', 'the new UAE company has VAT ledgers (no GST ledgers), TRN and licence: ' + JSON.stringify({ ...nc, led:nc.led.length }));
  t = await tabs();
  ok(t.includes('vat') && !t.includes('gst'), 'and opens with the UAE modules');

  // ---- VAT calculator on a sale, a reverse-charge purchase and a zero-rated export
  await page.evaluate(async () => {
    state.ledgers.push({ id:'n_c1', name:'Marina Cafe LLC', group:'sundeb', partyType:'customer', state:'Dubai', gstin:'100111000200003', opening:0 }, { id:'n_s1', name:'London Design Studio', group:'sundcr', partyType:'supplier', gstCategory:'overseas', opening:0 },
      { id:'n_sales', name:'Sales', group:'sales', opening:0 }, { id:'n_fees', name:'Design Fees', group:'iexp', opening:0 }, { id:'n_c2', name:'Riyadh Foods (KSA)', group:'sundeb', partyType:'customer', gstCategory:'overseas', opening:0 });
    await saveLedgers(); view='voucher'; vform=null; render(); switchVoucherType('Sales'); render(); });
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => !!document.querySelector('.uae-calc') && !document.getElementById('gstRate')), 'Sales voucher shows the UAE VAT calculator instead of the GST calculator');
  await page.selectOption('#uaeCParty', 'n_c1'); await page.waitForTimeout(150);
  await page.selectOption('#uaeCLedger', 'n_sales'); await page.waitForTimeout(150);
  await page.fill('[data-uae-ld="0"]', 'Catering equipment'); await page.fill('[data-uae-lq="0"]', '2'); await page.dispatchEvent('[data-uae-lq="0"]', 'change'); await page.waitForTimeout(150);
  await page.fill('[data-uae-lr="0"]', '5000'); await page.dispatchEvent('[data-uae-lr="0"]', 'change'); await page.waitForTimeout(150);
  await page.screenshot({ path: OUT + '/t_voucher_calc.png' });
  await page.evaluate(() => document.getElementById('uaeCApply').click()); await page.waitForTimeout(300);
  const en = await page.evaluate(() => vform.entries.map(e => e.ledgerId + ':' + (e.dr||0) + '/' + (e.cr||0)));
  ok(en.includes('n_c1:10500/0') && en.includes('n_sales:0/10000') && en.includes('l_vat_out:0/500'), 'sale of AED 10,000: customer 10,500, sales 10,000, output VAT 500: ' + en.join(' '));
  await page.evaluate(() => { vform.date = aiToday(); }); await page.evaluate(() => document.getElementById('saveVoucher').click()); await page.waitForTimeout(900);
  const sv = await page.evaluate(() => { const v = state.vouchers.find(x => x.type==='Sales'); return v && { vat:v.vat, row:uaeVatRow(v) && { t:uaeVatRow(v).t, box:uaeVatRow(v).em.box } }; });
  ok(sv && sv.vat && sv.vat.t==='std' && sv.vat.em==='Dubai' && sv.row.box==='1b', 'the saved voucher keeps its VAT type and emirate (box 1b): ' + JSON.stringify(sv));
  // reverse charge purchase
  await page.evaluate(() => { view='voucher'; vform=null; render(); switchVoucherType('Purchase'); render(); }); await page.waitForTimeout(200);
  await page.selectOption('#uaeCParty', 'n_s1'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => vform.vatc.t==='rcm_svc'), 'an overseas supplier switches the VAT type to reverse charge');
  await page.selectOption('#uaeCLedger', 'n_fees'); await page.waitForTimeout(150);
  await page.evaluate(() => { vform.vatc.lines = [{ itemId:'', desc:'Logo design', qty:1, rate:4000 }]; render(); }); await page.waitForTimeout(150);
  await page.evaluate(() => document.getElementById('uaeCApply').click()); await page.waitForTimeout(300);
  const rc = await page.evaluate(() => vform.entries.map(e => e.ledgerId + ':' + (e.dr||0) + '/' + (e.cr||0)));
  ok(rc.includes('n_fees:4000/0') && rc.includes('n_s1:0/4000') && rc.includes('l_vat_rcm_in:200/0') && rc.includes('l_vat_rcm_out:0/200'), 'reverse charge: supplier paid 4,000; VAT 200 both payable and recoverable: ' + rc.join(' '));
  await page.evaluate(() => { vform.date = aiToday(); }); await page.evaluate(() => document.getElementById('saveVoucher').click()); await page.waitForTimeout(900);
  // checks: an untagged sale without VAT
  await page.evaluate(async () => { state.vouchers.push({ id:'n_v3', date:aiToday(), type:'Sales', narration:'export without tag', entries:[{ ledgerId:'n_c1', dr:3000, cr:0 }, { ledgerId:'n_sales', dr:0, cr:3000 }], createdAt:new Date().toISOString() }); await saveVouchers(); });
  const ck = await page.evaluate(() => { const per = uaeVatPeriodFor(aiToday()); return uaeVatChecks(uaeVat201(per)).map(c => c.key); });
  ok(ck.includes('uncl'), 'a sale with no VAT and no VAT type is flagged before filing');
  const r1 = await page.evaluate(() => { const per = uaeVatPeriodFor(aiToday()), r = uaeVat201(per); return { b1b:r.B['1b'].vat, b3:r.B['3'].vat, b10:r.B['10'].vat, net:r.net }; });
  ok(r1.b1b===500 && r1.b3===200 && r1.b10===200 && r1.net===500, 'the current return shows the sale in 1b and the reverse charge in 3 and 10 — net 500: ' + JSON.stringify(r1));
  // settings, register tagging
  await page.evaluate(() => { view='vat'; uaeUi.vt='register'; render(); }); await page.waitForTimeout(250);
  await page.selectOption('[data-uae-tag="n_sales"]', 'zero').catch(()=>{}); await page.waitForTimeout(400);
  ok(await page.evaluate(() => { const l = ledgerOf('n_sales'); return l.vatT==='zero' && uaeVatRow(state.vouchers.find(v => v.id==='n_v3')).t==='zero'; }), 'tagging the income ledger as zero-rated fixes it (sales with VAT stay standard-rated)');
  await page.evaluate(() => { uaeUi.vt='settings'; render(); }); await page.waitForTimeout(200);
  await page.selectOption('#uaeSFreq', 'M'); await page.evaluate(() => document.getElementById('uaeSSave').click()); await page.waitForTimeout(400);
  ok(await page.evaluate(() => currentCompany.vatPeriod==='M' && uaeVatPeriodFor('2026-11-10').label==='Nov 2026' && uaeVatPeriodFor('2026-11-10').due==='2026-12-28'), 'monthly filers get monthly periods (Nov 2026 due 28 Dec)');
  await page.evaluate(() => { uaeUi.vt='return'; uaeUi.per=''; render(); }); await page.waitForTimeout(200);
  await page.fill('#uaeFiledRef', '230099887766'); await page.evaluate(() => document.getElementById('uaeFile').click()); await page.waitForTimeout(400);
  ok(await page.evaluate(() => { const k = uaeUi.per; return !!(uaeTax().filed[k] && uaeTax().filed[k].ref==='230099887766' && __fsStore.companies[currentCompany.id].uaeTax.filed[k]); }), 'a return can be marked filed with its EmaraTax reference (saved)');
  // settlement for a closed period
  await page.evaluate(async () => { await uaeSaveCompanyFields({ vatPeriod:'Q' }); state.vouchers.push({ id:'n_v4', date:'2026-08-10', type:'Sales', narration:'August sale', entries:[{ ledgerId:'n_c1', dr:2100, cr:0 }, { ledgerId:'n_sales', dr:0, cr:2000 }, { ledgerId:'l_vat_out', dr:0, cr:100 }], createdAt:new Date().toISOString(), vat:{ t:'std', em:'Dubai' } }); await saveVouchers(); await uaePostSettlement(uaeVatPeriodFor('2026-08-10')); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => { const s = state.vouchers.find(v => v.uaeVatSettle==='2026-07'); const out = ledgerBalanceAsOf('l_vat_out', '2026-09-30'); return !!s && Math.abs(out) < 0.01 && Math.abs(ledgerBalanceAsOf('l_vat_fta', '2026-09-30') + 100) < 0.01; }), 'settlement moves the quarter\'s VAT to “VAT Payable to FTA”');
  // compliance: licence renewal and UBO change
  await page.evaluate(() => { view='uaecorp'; uaeUi.cc='home'; uaeUi.ccFilter='open'; render(); }); await page.waitForTimeout(250);
  const lic = await page.evaluate(() => uaeCorpObligations().find(o => o.id==='licence'));
  ok(lic && lic.due==='2027-02-20' && /DMCC/.test(lic.title), 'the licence from the wizard is tracked for renewal');
  await page.evaluate(k => document.querySelector(`[data-uae-ccdone="${k}"]`).click(), lic.key); await page.waitForTimeout(200);
  await page.fill('#uaeCcExp', '2028-02-20'); await page.fill('#uaeCcRef', 'RENEW-77'); await page.evaluate(() => document.getElementById('uaeCcSave').click()); await page.waitForTimeout(400);
  ok(await page.evaluate(() => uaeCorp().profile.licenceExpiry==='2028-02-20' && uaeCorp().log.some(l => l.ref==='RENEW-77')), 'marking the renewal done moves the expiry a year on and logs it');
  await page.evaluate(() => { uaeUi.cc='registers'; render(); }); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector('[data-uae-radd="ubos"]').click()); await page.waitForTimeout(300);
  ok(await page.evaluate(() => { const o = uaeCorpObligations().find(x => x.id==='ubo'); return o && o.due===addDays(aiToday(), 15); }), 'changing the UBO register sets a 15-day filing deadline');
  // forms
  await page.evaluate(() => { view='ledgers'; alterLedgerId='n_c1'; modal='alterLedger'; render(); }); await page.waitForTimeout(300);
  const lf = await page.evaluate(() => { const h = document.getElementById('app').innerHTML; return { trn:/TRN \(15 digits/.test(h), em:!!document.querySelector('#alterLedgerState option[value="Abu Dhabi Emirate"]'), pan:!!document.getElementById('alterLedgerPAN'), gst:/GST category/.test(h) }; });
  ok(lf.trn && lf.em && !lf.pan && !lf.gst, 'the ledger form asks for TRN and emirate (no PAN / GST category) for a UAE party: ' + JSON.stringify(lf));
  await page.evaluate(() => { modal=null; render(); });
  // phone
  await page.setViewportSize({ width:390, height:844 });
  const wide = [];
  for(const [v, k] of [['vat','home'],['vat','return'],['vat','ct'],['uaecorp','home'],['uaecorp','registers']]){ await page.evaluate(([v, k]) => { view=v; if(v==='vat') uaeUi.vt=k; else uaeUi.cc=k; render(); }, [v, k]); await page.waitForTimeout(200); const w = await page.evaluate(() => document.documentElement.scrollWidth); if(w > 392) wide.push(v+'/'+k+':'+w); await page.screenshot({ path:`${OUT}/p_${v}_${k}.png` }); }
  ok(!wide.length, 'phone width: no sideways scroll ' + wide.join(' '));
  ok(!errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e)).length, 'no page errors: ' + errors.slice(0, 3).join(' | '));
  console.log(`h61 UAE: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
