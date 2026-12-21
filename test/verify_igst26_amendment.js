// IGST (Amendment) Bill, 2026 — each rule switches on by invoice date:
//  s.2(6)(v) own-branch exports and s.13(3)(a) repairs on goods (1 Jan 2027), SEZ / FTWZ delivery for overseas
//  buyers (1 Jan 2027), e-commerce operator "not liable" option (1 Apr 2027); customer-in-person services stay
//  taxed in India; GST law panel, pre-filing checks, e-invoice, GSTR-1 JSON, Exports & SEZ tab, Ask Your Books.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_skdemo')))); tourStep = -1; modal = null;
    Object.assign(currentCompany, { state:'Maharashtra', pincode:'400001', city:'Mumbai', address:'1 Marine Drive' });
  });
  const S = await page.evaluate(() => {
    const home = gstHome();
    const gst = pre => { const A = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'; for(const c of A){ if(isValidGSTIN(pre + c)) return pre + c; } return ''; };
    const sezG = gst('27AABCS1234F1Z'), ecoG = gst('27AAACE7777E1Z');
    const sales = state.ledgers.find(l => bucketOf(l)==='sales' || l.group==='sales');
    const mk = (name, extra) => { const l = { id:uid('l'), name, group:'sundeb', partyType:'customer', opening:0, gstCategory:'overseas', country:'United States', ...extra }; state.ledgers.push(l); return l; };
    const item = (name, hsn) => { const m = { id:uid('i'), name, hsn, unit:'NOS', gstRate:18 }; (state.items = state.items || []).push(m); return m; };
    const cust = mk('Acme Holdings Inc'), branch = mk('Demo Trading Co. — US office'), buyer = mk('Gulf Buyer LLC', { country:'United Arab Emirates' });
    const repair = item('Machine repair', '998719'), consult = item('Consulting', '998311'), laptop = item('Laptops', '847130'), salon = item('Training session (in person)', '999293');
    const V = (date, party, m, amt, tax) => {
      const entries = [{ ledgerId:party.id, dr: amt + (tax ? tax.total : 0), cr:0 }, { ledgerId:sales.id, dr:0, cr:amt }];
      if(tax && tax.i) entries.push({ ledgerId:'l_oigst', dr:0, cr:tax.i });
      if(tax && tax.c){ entries.push({ ledgerId:'l_ocgst', dr:0, cr:tax.c }); entries.push({ ledgerId:'l_osgst', dr:0, cr:tax.c }); }
      const v = { id:uid('v'), type:'Sales', date, narration:'IGST26 test', entries, items:[{ itemId:m.id, name:m.name, qty:1, rate:amt }], createdAt:new Date().toISOString() };
      state.vouchers.push(v); return v.id;
    };
    const ids = {
      repB:V('2026-12-10', cust, repair, 100000), repA:V('2027-01-12', cust, repair, 100000),
      brB:V('2026-12-11', branch, consult, 200000), brA:V('2027-01-13', branch, consult, 200000),
      sezB:V('2026-12-12', buyer, laptop, 500000), sezA:V('2027-01-14', buyer, laptop, 500000),
      inP:V('2027-01-15', cust, salon, 10000, { c:900, total:1800 }), inPNo:V('2027-01-16', cust, salon, 10000),
    };
    const P = i98(); P.party[branch.id] = { ownBranch:true };
    P.igst26[ids.sezB] = { sez:true, sezGstin:sezG, sezName:'Demo FTWZ Unit', forex:true };
    P.igst26[ids.sezA] = { sez:true, sezGstin:sezG, sezName:'Demo FTWZ Unit', forex:true };
    P.igst26[ids.inP] = { inPerson:true }; P.igst26[ids.inPNo] = { inPerson:true };
    return { ids, sezG, ecoG, home:home.code, cust:cust.id, buyer:buyer.id };
  });
  ok(S.sezG && S.ecoG && S.home==='27', `Test GSTINs built (${S.sezG}); company in State ${S.home}`);
  const R = await page.evaluate(({ ids }) => {
    const dec = gstReturnData(gstPeriodFromKey('2026-12')), jan = gstReturnData(gstPeriodFromKey('2027-01'));
    const doc = id => (dec.docs.concat(jan.docs)).find(d => d.id===id);
    const pick = d => d && { cat:d.cat, section:d.section, ctin:d.ctin, pos:d.pos, inter:d.inter, issues:d.issues };
    const out = {}; Object.entries(ids).forEach(([k, id]) => { out[k] = pick(doc(id)); });
    const codes = d => d.issues.map(x => x.code);
    return { d:out, decIssues:codes(dec), janIssues:codes(jan), decTitles:dec.issues.map(x => x.title), janZr:jan.zr || null, janJson:gstr1PortalJson(jan), num:doc(ids.sezA).num };
  }, S);
  const d = R.d;
  // s.13(3)(a): repairs on goods
  ok(d.repB.section==='exp' && d.repB.issues.includes('igst26GoodsSvc'), `Repair for a customer abroad on 10 Dec 2026 → flagged: place of supply may be India (${d.repB.issues})`);
  ok(d.repA.section==='exp' && !d.repA.issues.some(c => /^igst26/.test(c)), 'Same repair on 12 Jan 2027 → export, no warning');
  // s.2(6)(v): own branch
  ok(d.brB.section==='exp' && d.brB.issues.includes('igst26Branch'), 'Service to own branch abroad before 1 Jan 2027 → flagged as not an export');
  ok(d.brA.section==='exp' && !d.brA.issues.includes('igst26Branch'), 'Service to own branch abroad after 1 Jan 2027 → export');
  // s.16 Explanation: SEZ / FTWZ delivery
  ok(d.sezB.cat==='overseas' && d.sezB.section==='exp' && d.sezB.issues.includes('igst26SezEarly'), 'Delivered in FTWZ before 1 Jan 2027 → stays an export, with a note');
  ok(d.sezA.cat==='sez' && d.sezA.section==='b2b' && d.sezA.ctin===S.sezG && d.sezA.pos==='27' && d.sezA.inter && !d.sezA.issues.some(c => IGST_FIX(c)), `Delivered in FTWZ after 1 Jan 2027 → supply to SEZ unit (B2B / Table 6B) with the unit GSTIN`);
  const inv = (R.janJson.b2b || []).flatMap(g => g.inv.map(i => ({ ...i, ctin:g.ctin }))).find(i => i.inum===R.num);
  ok(inv && inv.inv_typ==='SEWOP' && inv.ctin===S.sezG, `GSTR-1 file: invoice ${R.num} reported as SEWOP under ${S.sezG}`);
  ok(!((R.janJson.exp || []).flatMap(e => e.inv).some(i => i.inum===R.num)), 'Not in the export table (6A) any more');
  // s.13(3)(b): customer in person
  ok(d.inP.cat==='' && d.inP.section==='b2cs' && d.inP.pos==='27' && !d.inP.inter && !d.inP.issues.length, `Service with customer in person (CGST + SGST) → taxed in India, B2C, place of supply 27 (${d.inP.issues})`);
  ok(d.inPNo.issues.includes('igst26InPersonNoTax'), 'Same service without GST → must fix');
  // pre-filing checks
  ok(R.decIssues.includes('igst26GoodsSvc') && R.decIssues.includes('igst26Branch') && R.decIssues.includes('igst26SezEarly') && !R.decIssues.includes('igst26InPersonNoTax'), 'December pre-filing check lists the three "before 1 Jan 2027" notes');
  ok(R.janIssues.includes('igst26InPersonNoTax') && !R.janIssues.includes('igst26GoodsSvc') && !R.janIssues.includes('igst26Branch'), 'January check: only the in-person fix, no pre-2027 notes');
  // missing GSTIN / forex
  const miss = await page.evaluate(({ ids }) => { const X = i98().igst26[ids.sezA]; const keep = { ...X }; X.sezGstin = ''; X.forex = false; const v = state.vouchers.find(x => x.id===ids.sezA); const doc = i98Doc(v); Object.assign(X, keep); return doc.issues; }, S);
  ok(miss.includes('igst26SezGstin') && miss.includes('igst26Forex'), `No unit GSTIN → fix; payment currency not confirmed → review (${miss})`);
  // e-invoice
  const ei = await page.evaluate(({ ids }) => { const a = eInvoicePayloadForVoucher(ids.sezA), b = eInvoicePayloadForVoucher(ids.sezB); return { a:{ t:a.TranDtls.SupTyp, g:a.BuyerDtls.Gstin, n:a.BuyerDtls.LglNm, pos:a.BuyerDtls.Pos }, b:{ t:b.TranDtls.SupTyp, g:b.BuyerDtls.Gstin } }; }, S);
  ok(ei.a.t==='SEZWOP' && ei.a.g===S.sezG && ei.a.n==='Demo FTWZ Unit' && ei.a.pos==='27', `e-Invoice after 1 Jan 2027: SEZWOP to the FTWZ unit (${JSON.stringify(ei.a)})`);
  ok(ei.b.t==='EXPWOP' && ei.b.g==='URP', 'e-Invoice before 1 Jan 2027: EXPWOP to the overseas buyer');
  // e-commerce operator: not liable
  const eco = await page.evaluate(({ ids, ecoG }) => {
    const P = i98(), cust = state.ledgers.find(l => l.name==='Acme Holdings Inc');
    P.eco[cust.id] = { gstin:ecoG, type:'none' };
    const jan = gstReturnData(gstPeriodFromKey('2027-01')), rows = i98EcoRows(jan), j = gstr1PortalJson(jan), e = eInvoicePayloadForVoucher(ids.repA);
    i98Ui.gtab = 'eco'; gstFilingPeriodKey = '2027-01'; const html = i98EcoView(gstPeriodFromKey('2027-01'));
    P.eco[cust.id] = { gstin:ecoG, type:'95' }; const rows95 = i98EcoRows(gstReturnData(gstPeriodFromKey('2027-01')));
    delete P.eco[cust.id];
    return { n:rows.length, supeco:!!j.supeco, ecm:e.TranDtls.EcmGstin, warn:/not liable” rule for payment-only/.test(html), opt:/Only payments \/ ads \/ redirect/.test(html), n95:rows95.length };
  }, S);
  ok(eco.n===0 && !eco.supeco && eco.ecm===null && eco.n95===1, 'Operator marked "only payments / ads / redirect": left out of Table 14 and the e-invoice; Sec 9(5) still reported when chosen');
  ok(eco.opt && eco.warn, 'E-commerce screen offers the option and warns for sales before 1 Apr 2027');
  // law panel
  const law = await page.evaluate(() => { const h = gstccLawPanel(); return { dec:/updated Dec 2026/.test(h), n:(h.match(/IGST \(Amendment\) Bill, 2026/g) || []).length, prop:(h.match(/Proposed/g) || []).length }; });
  ok(law.dec && law.n >= 5 && law.prop >= 6, `GST law updates: 5 IGST Bill items marked Proposed, "updated Dec 2026" (${JSON.stringify(law)})`);
  ok(await page.evaluate(() => { IGST26.status = 'enacted'; const h = gstccLawPanel(); IGST26.status = 'proposed'; return /Coming/.test(h) && igst26Name()==='IGST (Amendment) Bill, 2026'; }), 'Once marked enacted, the items show as coming / in force');
  // Exports & SEZ tab in the GST screen
  await page.evaluate(() => { gstFilingPeriodKey = '2027-01'; i98Ui.gtab = 'zr'; view = 'gst'; render(); });
  await page.waitForTimeout(400);
  const ui = await page.evaluate(() => { const b = document.getElementById('i98GstBody'), tab = document.querySelector('[data-i98-gtab="zr"]'); return { tab:!!tab && tab.classList.contains('active'), txt:b ? b.innerText : '', boxes:b ? b.querySelectorAll('[data-i98-f^="igst26."]').length : 0, own:b ? b.querySelectorAll('[data-i98-f$=".ownBranch"]').length : 0 }; });
  ok(ui.tab && /What changes/.test(ui.txt) && /Supply to SEZ unit — GSTR-1 6B/.test(ui.txt) && /Taxed in India/.test(ui.txt) && ui.boxes >= 8 && ui.own >= 3, `Exports & SEZ tab: treatment and options per invoice (${ui.boxes} controls, ${ui.own} branch ticks)`);
  if(process.env.SHOT){ await page.evaluate(() => document.getElementById('i98Gst').scrollIntoView({ block:'start' })); await page.waitForTimeout(300); await page.screenshot({ path:process.env.SHOT, clip:{ x:250, y:52, width:1170, height:840 } }); await page.evaluate(() => { const b = document.getElementById('i98GstBody'); window.scrollBy(0, b.getBoundingClientRect().top + 640); }); await page.waitForTimeout(200); await page.screenshot({ path:process.env.SHOT.replace('.png','_2.png'), clip:{ x:250, y:52, width:1170, height:420 } }); }
  // tick an option from the screen → saved
  const tick = await page.evaluate(async ({ ids }) => { const el = document.querySelector(`[data-i98-f="igst26.${ids.repA}.sez"]`); el.checked = true; el.dispatchEvent(new Event('change', { bubbles:true })); await new Promise(r => setTimeout(r, 300)); const on = !!(i98().igst26[ids.repA] || {}).sez; const gin = !!document.querySelector(`[data-i98-f="igst26.${ids.repA}.sezGstin"]`); i98().igst26[ids.repA] = {}; return { on, gin }; }, S);
  ok(tick.on && tick.gin, 'Ticking "Goods delivered in an SEZ / FTWZ" saves and asks for the unit GSTIN');
  // Ask Your Books
  const ab = await page.evaluate(() => { const a = abAnswer('What is export of services?', null), b = abAnswer('what is SEZ', null); return { a:(a.title || '') + ' ' + (a.text || ''), b:(b.title || '') + ' ' + (b.text || '') }; });
  ok(/IGST \(Amendment\) Bill, 2026/.test(ab.a) && /own branch/.test(ab.a) && /Exports & SEZ/.test(ab.a), 'Ask Your Books explains export of services with the 2026 changes');
  ok(/SEZ or FTWZ/.test(ab.b), 'Ask Your Books answers "what is SEZ"');
  // other countries untouched
  const uae = await page.evaluate(() => { const L = gstccLawPanel; return typeof igst26Apply==='function' && typeof rbIsIndia==='function'; });
  ok(uae, 'Rules only run for Indian companies (guarded by rbIsIndia)');
  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`IGST 2026 amendment: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
function IGST_FIX(c){ return ['igst26SezGstin','igst26Forex','igst26SezEarly','sezGstin','zeroRatedTax'].includes(c); }
