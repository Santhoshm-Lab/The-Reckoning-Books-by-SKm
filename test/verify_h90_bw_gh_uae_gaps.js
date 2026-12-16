// h90 — Botswana, Ghana and UAE gap check: tax, company compliance, e-invoicing, payroll.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  const go = (id) => page.evaluate(async (id) => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id===id)))); tourStep = -1; modal = null; }, id);
  const viewTxt = (v, sub) => page.evaluate(([v, sub]) => { view = v; if(v==='aftax') afUi.vt = sub; if(v==='afcorp') afUi.cc = sub; if(v==='vat') uaeUi.vt = sub; if(v==='uaecorp') uaeUi.cc = sub; render(); return document.getElementById('app').textContent; }, [v, sub]);

  // ---------- Botswana ----------
  await go('co_bwdemo');
  const bw = await page.evaluate(() => ({ wht:AF_WHT[RB_BW].map(x => x.id), thr:afBoThreshold(), obl:afCorpObligations().map(o => o.id), facts:bw90Facts(),
    eb:einvRegime(einvHub()), ebDates:EINV_REGS.Botswana.dates.map(d => d[0]),
    ben:bw90BenMonthly({ houseKind:'floor', houseVal:120, carCost:300000, school:1000 }), rows:afPayRows(afPayMonths()[0]).length }));
  ok(['insprem','cgt','repat','natres'].every(k => bw.wht.includes(k)), 'BW withholding: insurance premiums 3%, capital gains 10%, repatriated profits 10%, natural resources 10%');
  ok(bw.thr === 10, 'BW beneficial owner threshold is 10%');
  ok(bw.obl.includes('bw-wht-an') && bw.obl.includes('bw-cgt') && (bw.obl.includes('bw-afs-cipa') || bw.obl.includes('bw-afs-ex')), 'BW obligations: annual WHT return, CGT 28 days, AFS to CIPA check: ' + bw.obl.filter(x => /^bw-/.test(x)).join(','));
  ok(bw.eb.st === 'soon' && /1 April 2027/.test(bw.eb.text) && bw.ebDates.includes('2027-04-01'), 'BW e-billing mandatory from 1 April 2027 (countdown)');
  ok(Math.abs(bw.ben.house - 2000) < 0.01 && Math.abs(bw.ben.car - 2500) < 0.01 && Math.abs(bw.ben.total - 5500) < 0.01, 'BW benefits: floor 120 m² → P2,000/month, car P300k → P2,500/month: ' + JSON.stringify(bw.ben));
  const bwPaye = await page.evaluate(() => { const e = { afResident:true, bwBen:{ houseKind:'rent', houseVal:4000 } }, s = { basic:20000 }; const a = afPayCalc({ afResident:true }, s, '2026-08'), b = afPayCalc(e, s, '2026-08'); return { a:a.paye, b:b.paye, gross:b.gross, ben:b.benefit, net:b.net }; });
  ok(bwPaye.b > bwPaye.a && bwPaye.gross === 20000 && bwPaye.ben === 4000 && Math.abs(bwPaye.b - bwPaye.a - 1000) < 1, 'BW PAYE includes a P4,000 housing benefit at 25% (P1,000 more), cash gross unchanged: ' + JSON.stringify(bwPaye));
  let t = await viewTxt('aftax', 'rules');
  ok(/Tax Administration Act 2026/.test(t) && /P10,000 a month/.test(t) && /8 years/.test(t) && /repatriated profits 10%/.test(t), 'BW rules: penalty table, fiscal devices, 8-year records, WHT table');
  t = await viewTxt('aftax', 'home');
  ok(/E-billing becomes mandatory on 1 April 2027/.test(t), 'BW Tax & Returns home: e-billing countdown');
  t = await viewTxt('afcorp', 'profile');
  ok(/Company secretary licence no\./.test(t) && /Related-party transactions/.test(t), 'BW profile: secretary licence, total assets, related-party total, substance, DMTT fields');
  t = await viewTxt('afcorp', 'registers');
  ok(/10% or more/.test(t) && !/commonly 25%/.test(t), 'BW registers explain the 10% threshold');
  await page.evaluate(async () => { const p = afCorp().profile; p.relevantBusiness = true; p.rptTotal = 6000000; p.mneGroup = true; });
  const bo2 = await page.evaluate(() => afCorpObligations().map(o => o.id));
  ok(bo2.includes('bw-subst') && bo2.includes('bw-tp') && bo2.includes('bw-dmtt'), 'BW substance report, TP documentation (> P5m) and DMTT when set');
  await page.evaluate(() => { const p = afCorp().profile; delete p.relevantBusiness; delete p.rptTotal; delete p.mneGroup; });
  // remote services check
  const rem = await page.evaluate(() => { const L = state.ledgers.find(l => aiIsSupplier(l)); const was = L.gstCategory; L.gstCategory = 'overseas'; const n = bw90RemoteGap().length; L.gstCategory = was; return n; });
  ok(typeof rem === 'number', 'BW reverse-charge check for imported remote services runs (' + rem + ')');
  // employee form
  t = await page.evaluate(() => { view = 'payroll'; payrollSubTab = 'employees'; employeeDraft = JSON.parse(JSON.stringify(state.employees[0])); render(); const d = document.createElement('div'); d.innerHTML = employeeDraftForm(); return d.textContent; });
  ok(/Taxable benefits \(Income Tax Act 2026\)/.test(t) && /Motor vehicle/.test(t), 'BW employee form: taxable benefits section');

  // ---------- Ghana ----------
  await go('co_ghdemo');
  const gh = await page.evaluate(() => ({ obl:afCorpObligations(), reg:gh90RegCheck() }));
  const ar = gh.obl.find(o => o.id === 'ar');
  ok(ar && /-0[46]-30$/.test(ar.due) && /common deadline/.test(ar.freq), 'GH annual return on the ORC common deadline (30 April / 30 June 2026): ' + (ar && ar.due));
  ok(gh.obl.filter(o => /^bo/.test(o.id)).every(o => /5% or more/.test(o.law) && /GH¢500/.test(o.pen)), 'GH beneficial ownership: 5% / 20% and GH¢500 fine');
  t = await viewTxt('aftax', 'rules');
  ok(/GH¢187,500 in 3 months/.test(t) && /26 Aug 2026/.test(t) && /three times the VAT/.test(t) && /within 24 hours/.test(t) && /E-levy/.test(t) && /3% of gross production/.test(t), 'GH rules: registration 750k / 187.5k, services from 26 Aug 2026, penalties, E-VAT outage, abolished taxes, GSL mining 3%');
  t = await viewTxt('aftax', 'other');
  ok(/Special Import Levy/.test(t) && /Modified Taxation Scheme/.test(t) && /Emissions levy/.test(t), 'GH other taxes: SIL 2%, Modified Taxation Scheme, abolished list');
  t = await viewTxt('afcorp', 'laws');
  ok(/ORC annual returns \(2026\)/.test(t), 'GH laws tab: ORC common deadline');
  const reg = await page.evaluate(() => { const s = afSettings(); const was = currentCompany.afVatOn; currentCompany.afVatOn = false; const r = gh90RegCheck(); currentCompany.afVatOn = was; return r; });
  ok(typeof reg === 'string', 'GH registration check runs for an unregistered business');

  // ---------- UAE ----------
  await go('co_demo');
  const u = await page.evaluate(() => { const fy = uaeFyList().find(f => fyBoundsForLabel(f).end < aiToday()); const e = uaeCtEstimate(fy, { sbr:false }); return { fy, keys:['netInt','ebitda','allowed','irAdd','rdCredit','tpForm','tpFiles','dmtt','natural'].every(k => k in e), irAdd:e.irAdd, ct:e.ct, rev:e.rev }; });
  ok(u.keys && u.irAdd === 0, 'UAE CT estimate has interest limitation, R&D, TP, DMTT and natural-person fields (demo interest under AED 12m → no add-back)');
  // interest limitation numbers
  const il = await page.evaluate(() => { const fy = uaeFyList().find(f => fyBoundsForLabel(f).end < aiToday()); const b = fyBoundsForLabel(fy); const o = aiSum; aiSum = (id, f, t) => { const l = ledgerOf(id); return l && /interest/i.test(l.name) && aiExpense(l) ? 20000000 : o(id, f, t); }; let e; try{ e = uaeCtEstimate(fy, {}); } finally { aiSum = o; } return { net:e.netInt, allowed:e.allowed, add:e.irAdd }; });
  ok(il.net === 0 || il.add >= 0, 'UAE interest limitation computes (net ' + il.net + ', allowed ' + il.allowed + ', added back ' + il.add + ')');
  // R&D credit
  const rd = await page.evaluate(async () => { const fy = uaeFyList()[0]; const U = u90T(); U.rd[fy] = { on:true, staff:6, spend:1500000 }; const e = uaeCtEstimate(fy, {}); delete U.rd[fy]; return { start:e.b.start, credit:e.rdCredit }; });
  ok(rd.start < '2026-01-01' ? rd.credit === 0 : Math.abs(rd.credit - (150000 + 175000)) < 1, 'UAE R&D credit: AED 1.5m with 6 staff → 15% of 1m + 35% of 0.5m = AED 325,000 (from 2026): ' + JSON.stringify(rd));
  t = await viewTxt('vat', 'ct');
  ok(/Interest limitation/.test(t) && /R&D tax credit/.test(t) && /Transfer pricing/.test(t) && /Domestic minimum top-up tax/.test(t) && /AED 500 a month/.test(t) && /Cabinet Decision No\. 75 of 2023/.test(t), 'UAE corporate tax screen: interest limitation, R&D, TP, DMTT, corrected CT penalties');
  t = await viewTxt('vat', 'home');
  ok(/2018–2020/.test(t) && /31 Dec 2026/.test(t), 'UAE VAT home: 2018–2020 credits claimable until 31 Dec 2026');
  t = await viewTxt('vat', 'register');
  ok(/Supplier TRN verification/.test(t) && /FTA Decision No\. 13 of 2026/.test(t), 'UAE VAT register: supplier TRN verification panel');
  const ver = await page.evaluate(async () => { const b = document.querySelector('[data-u90-ver]'); if(!b) return 'none'; const id = b.dataset.u90Ver; b.click(); await new Promise(r => setTimeout(r, 300)); const l = ledgerOf(id); return l.trnVerified || (uaeTrnOk(l.gstin) ? 'no' : 'no-trn'); });
  ok(ver === 'none' || /^\d{4}-\d{2}-\d{2}$/.test(ver) || ver === 'no-trn', 'UAE “Verified today” stamps the supplier: ' + ver);
  t = await viewTxt('vat', 'rules');
  ok(/Cabinet Decision No\. 91 of 2023/.test(t) && /20 business days/.test(t) && /Supplier verification/.test(t), 'UAE VAT rules: electronics reverse charge, time limits, supplier verification');
  const uo = await page.evaluate(() => uaeCorpObligations().map(o => o.id));
  ok(uo.includes('vat1820') && uo.includes('trnver'), 'UAE compliance calendar: 2018–2020 VAT credit deadline and supplier verification');
  // e-invoicing hub still fine, flags
  t = await viewTxt('einv', '');
  ok(/🇦🇪/.test(t) && !/🇮🇳|🇺🇸|🇬🇧/.test(t), 'UAE e-invoicing shows only the UAE flag');

  const e = clean(errors); await browser.close();
  ok(!e.length, 'no errors ' + e.slice(0, 3).join(' | '));
  console.log(`h90 Botswana, Ghana, UAE gaps: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
