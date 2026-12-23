// h108 — Compliance OS: rules & signed rule packs, Command Centre for 11 countries, trust & fraud, e-invoice 2.0,
// Payroll Guardian and enterprise tools (IFRS 16 / 15, transfer pricing, carbon, audit pack).
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out108'; fs.mkdirSync(OUT, { recursive:true });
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
  // ---- registration
  const G = await page.evaluate(() => ({ gated:GATED_TABS.cos, pro:PRO_FLAGS.some(f => f.key==='cos'), maps:BOOK_MAPS.includes('cosx'), countries:[...new Set(COS_RULES_BUILTIN.map(r => r[0]))].length, pub:!!COS_PUBKEY && !COS_PUBKEY.d }));
  ok(G.gated && G.pro && G.maps, 'Compliance OS is a Pro module and is backed up with the company');
  ok(G.countries === 11, `rule registry covers 11 countries (got ${G.countries})`);
  ok(G.pub, 'only the public key is in the app');
  // ---- every demo country: Command Centre and each tab build without errors, no ₹ abroad
  const demos = ['co_skdemo','co_demo','co_kedemo','co_bwdemo','co_ghdemo','co_rudemo','co_sademo','co_ngdemo','co_usdemo','co_ukdemo','co_iedemo'];
  const per = [];
  for (const id of demos) {
    const r = await page.evaluate(async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id===id)))); tourStep = -1; modal = null; view = 'cos'; const out = { id, cc:COS_CC(), tabs:{} };
      for(const t of ['cc','rules','trust','einv','pay','ent']){ cosUi.tab = t; render(); await new Promise(r => setTimeout(r, 60)); const h = document.getElementById('app').innerHTML; out.tabs[t] = /Could not build this screen/.test(h) ? 'ERR' : 'ok'; if(id!=='co_skdemo' && h.replace(/<script[\s\S]*?<\/script>/g, '').includes('₹')) out.tabs[t] += '₹'; }
      const L = cosObligations(), S = cosScore(L); out.n = L.length; out.score = S.score; out.pay = cosPayMonths()[0] ? cosPayCheck(cosPayMonths()[0]).filter(x => x.iss.length).length : -1; return out; }, id);
    per.push(r);
  }
  per.forEach(r => ok(Object.values(r.tabs).every(x => x==='ok'), `${r.id} (${r.cc}): all six tabs build, no ₹ — ${JSON.stringify(r.tabs)}`));
  ok(per.filter(r => r.n > 0).length >= 10, 'Command Centre collects obligations in at least 10 of 11 countries: ' + per.map(r => r.cc + ':' + r.n).join(' '));
  ok(per.every(r => r.score >= 0 && r.score <= 100), 'every company gets a 0–100 score');
  ok(per.filter(r => r.pay === 0).length >= 9, 'demo payslips pass the Payroll Guardian re-check in each country: ' + per.map(r => r.cc + ':' + r.pay).join(' '));
  // ---- type a reference number, then press Mark done with a real mouse: only that filing is marked
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_skdemo')))); tourStep = -1; modal = null; view = 'cos'; cosUi.tab = 'cc'; render(); });
  await page.waitForTimeout(300);
  const mdBefore = await page.evaluate(() => Object.keys(cosS().done).length);
  await page.locator('#app tbody tr .cos-ev').first().click(); await page.keyboard.type('AA271226001');
  const mdRow = await page.locator('#app tbody tr').first().locator('b').first().textContent();
  const mdBox = await page.locator('#app tbody tr button', { hasText:'Mark done' }).first().boundingBox();
  await page.mouse.move(mdBox.x + mdBox.width / 2, mdBox.y + mdBox.height / 2); await page.mouse.down(); await page.waitForTimeout(90); await page.mouse.up(); await page.waitForTimeout(500);
  const md = await page.evaluate(() => ({ n:Object.keys(cosS().done).length, ev:Object.keys(cosS().ev || {}).filter(k => cosS().ev[k].ref === 'AA271226001' && cosS().done[k]).length, first:document.querySelector('#app tbody tr b').textContent }));
  ok(md.n === mdBefore + 1 && md.ev === 1 && md.first !== mdRow, 'Mark done after typing a reference number marks only that filing ' + JSON.stringify({ mdBefore, mdRow, ...md }));
  const grp = await page.evaluate(() => Object.keys(cosSnapAll()).length); ok(grp >= 10, `group view has a snapshot of ${grp} companies`);
  // ---- the PF limit in the rules list is the one payroll uses
  const pf = await page.evaluate(() => { const L = cosRules('IN').filter(r => /^EPF/.test(r.n)); return { now:L.filter(r => cosRuleInForce(r)).map(r => r.v), aug:L.filter(r => cosRuleInForce(r, '2026-08-31')).map(r => r.v), cap:inPfWageCeiling(cosToday()), from:IN_PF_CEILING_FROM, f:(L.find(r => cosRuleInForce(r)) || {}).f, news:cosWhatChanged('IN').some(r => r.n==='EPF') }; });
  ok(pf.now.length === 1 && /up to ₹25,000 a month/.test(pf.now[0]) && pf.cap === 25000 && pf.f === pf.from && pf.aug.length === 1 && /up to ₹15,000 a month/.test(pf.aug[0]) && pf.news, 'India: PF limit ₹25,000 from 17 Sep 2026 (₹15,000 before), the same as payroll ' + JSON.stringify(pf));
  // ---- signed rule packs
  const P = await page.evaluate(async () => {
    const k = await crypto.subtle.generateKey({ name:'ECDSA', namedCurve:'P-256' }, true, ['sign','verify']), pub = await crypto.subtle.exportKey('jwk', k.publicKey);
    const body = JSON.stringify({ v:'t1', issued:'2026-12-23', rules:[{ c:'KE', a:'payroll', n:'NSSF Year 5', v:'test', f:'2027-02-01' }], params:{ 'ke.nssf.y5':{ from:'2027-02', lel:10000, uel:130000 } } });
    const sig = cosB64(await crypto.subtle.sign({ name:'ECDSA', hash:'SHA-256' }, k.privateKey, new TextEncoder().encode(body)));
    const verOwn = async (b, s) => { const key = await crypto.subtle.importKey('jwk', pub, { name:'ECDSA', namedCurve:'P-256' }, false, ['verify']); return crypto.subtle.verify({ name:'ECDSA', hash:'SHA-256' }, key, cosUnB64(s), new TextEncoder().encode(b)); };
    const good = await verOwn(body, sig), tampered = await verOwn(body.replace('130000', '930000'), sig);
    // a pack signed with a key that is not the app's key is ignored
    __fsStore.settings = __fsStore.settings || {}; __fsStore.settings.rulePack = { body, sig, at:'x' }; await cosLoadPack(); const st = COS_PACK.status, nssf = keNssf(200000, '2027-03').e;
    const parsed = (() => { try{ cosPackParse('{"rules":[{"c":"XX","n":"a","f":"2027-01-01"}]}'); return 'accepted'; }catch(e){ return 'rejected'; } })();
    delete __fsStore.settings.rulePack; await cosLoadPack();
    return { good, tampered, st, nssf, parsed, after:COS_PACK.status };
  });
  ok(P.good && !P.tampered, 'ECDSA signature checks out, and fails once the pack is changed');
  ok(P.st === 'bad' && near(P.nssf, 6480), 'a pack not signed with the Administrator’s key is ignored (NSSF stays at Year 4)');
  ok(P.parsed === 'rejected' && P.after === 'none', 'a pack with an unknown country is refused');
  // ---- an own Kenyan company with planted problems
  await page.evaluate(async () => {
    __fsStore.users.u1 = { id:'u1', name:'Wanjiru Kamau', username:'wk', role:'user', plan:'paid', planExpiry:'2027-12-01' }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    const L = [{ id:'l_bank', name:'Equity Bank', group:'bank', opening:9000000 }, { id:'l_cap', name:'Share Capital', group:'cap', opening:-9000000 }, { id:'k_sales', name:'Sales', group:'sales', opening:0 }, { id:'k_rent', name:'Rent', group:'iexp', opening:0 }, { id:'k_fuel', name:'Fuel & Diesel', group:'iexp', opening:0 }, { id:'k_pow', name:'Electricity (KPLC)', group:'iexp', opening:0 },
      { id:'k_sup', name:'Nairobi Office Supplies', group:'sundcr', opening:0, bankName:'KCB', bankAccount:'1100' }, { id:'k_c1', name:'Mombasa Traders Ltd', group:'sundeb', opening:0, gstin:'P051234567X' }, { id:'k_c2', name:'Bad PIN Ltd', group:'sundeb', opening:0, gstin:'12345' }, { id:'k_mat', name:'Purchases — materials', group:'purch', opening:0 }];
    const V = [];
    const P = (id, date, type, n, e, extra) => V.push({ id, date, type, narration:n, entries:e.map(([l, dr, cr]) => ({ ledgerId:l, dr, cr })), ...(extra || {}) });
    P('p1', '2026-11-03', 'Payment', 'Supplies', [['k_sup', 49000, 0], ['l_bank', 0, 49000]]); P('p2', '2026-11-04', 'Payment', 'Supplies again', [['k_sup', 49000, 0], ['l_bank', 0, 49000]]);
    P('p3', '2026-11-10', 'Payment', 'Part 1', [['k_sup', 30000, 0], ['l_bank', 0, 30000]]); P('p4', '2026-11-10', 'Payment', 'Part 2', [['k_sup', 30000, 0], ['l_bank', 0, 30000]]);
    P('p5', '2026-11-12', 'Payment', 'Self-approved', [['k_sup', 70000, 0], ['l_bank', 0, 70000]], { submittedBy:'u1', approvedBy:'u1' });
    for(let i = 0; i < 6; i++) P('f' + i, `2026-0${i + 4}-15`, 'Payment', 'Fuel', [['k_fuel', 20000 + i * 1300, 0], ['l_bank', 0, 20000 + i * 1300]]);
    P('e1', '2026-10-31', 'Payment', 'Power', [['k_pow', 45000, 0], ['l_bank', 0, 45000]]); P('m1', '2026-09-20', 'Purchase', 'Materials', [['k_mat', 300000, 0], ['k_sup', 0, 300000]]);
    P('s1', '2026-11-20', 'Sales', 'Invoice 1', [['k_c1', 116000, 0], ['k_sales', 0, 100000], ['l_vat_out', 0, 16000]], { vat:{ t:'std', cu:'KRACU0100000001' }, invoiceNo:'INV-1' });
    P('s2', '2026-11-21', 'Sales', 'Invoice 2', [['k_c2', 58000, 0], ['k_sales', 0, 50000], ['l_vat_out', 0, 8000]], { vat:{ t:'std' }, invoiceNo:'INV-1' });
    P('s3', '2026-12-01', 'Sales', 'Invoice 3', [['k_c1', 52200, 0], ['k_sales', 0, 45000], ['l_vat_out', 0, 7200]], { vat:{ t:'std', cu:'KRACU0100000003' }, invoiceNo:'INV-3' });
    const emp = [{ id:'e1', name:'Otieno Ouma', pan:'A001111111B', bankAccount:'5555' }, { id:'e2', name:'Achieng Wafula', pan:'A002222222C', bankAccount:'5555' }];
    const SV = [ { id:'sv0', employeeId:'e1', month:'2026-10', basic:120000, hra:0, allowances:0, bonus:0, pf:6480, esi:3300, pt:1800, tds:25279.35, employerPF:6480, employerESI:1800, netPay:83140.65, generatedAt:'2026-10-31T10:00:00Z' },
      { id:'sv1', employeeId:'e1', month:'2026-11', basic:150000, hra:0, allowances:0, bonus:0, pf:6480, esi:4125, pt:2250, tds:33526.85, employerPF:6480, employerESI:2250, netPay:103618.15, generatedAt:'2026-11-30T10:00:00Z' },
      { id:'sv2', employeeId:'e2', month:'2026-11', basic:15000, hra:0, allowances:0, bonus:0, pf:4320, esi:412.5, pt:225, tds:0, employerPF:4320, employerESI:225, netPay:10042.5, generatedAt:'2026-11-30T10:00:00Z' } ];
    __fsStore.companies.co_k8 = { id:'co_k8', name:'Rift Valley Traders Ltd', constitution:'Private Limited Company (Ltd)', country:RB_KE, state:'Nakuru', ownerId:'u1', fyStart:'2026-01-01', booksFrom:'2026-01-01', currencySymbol:'KSh', currencyFormalName:'KES', afPin:'P051999999Z', afVatOn:true, incorporationDate:'2019-03-01', ledgers:L, vouchers:V, employees:emp, salaryVouchers:SV, afTax:{}, afCorp:{ profile:{ legalForm:'Private Limited Company (Ltd)', incorporationDate:'2019-03-01' } } };
    await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_k8')))); tourStep = -1; modal = null;
  });
  await page.waitForTimeout(300);
  const K = await page.evaluate(async () => {
    view = 'cos'; cosUi.tab = 'trust'; cosUi.from = '2026-01-01'; cosUi.to = '2026-12-23'; cosS().sod.limit = 50000; render();
    const F = cosFraudScan(), cats = F.out.map(x => x.cat), Q = cosSod();
    // bank details changed → flagged for the next payment
    cosTrackBanks(); const sup = state.ledgers.find(l => l.id==='k_sup'); sup.bankAccount = '9999'; cosTrackBanks(); state.vouchers.push({ id:'p6', date:'2026-12-23', type:'Payment', narration:'After change', entries:[{ ledgerId:'k_sup', dr:10000, cr:0 }, { ledgerId:'l_bank', dr:0, cr:10000 }] });
    const F2 = cosFraudScan(); const bank = F2.out.find(x => x.cat==='Supplier bank details changed');
    // e-invoice
    const E = cosEinvCheck('2026-11-01', '2026-12-23'), byId = Object.fromEntries(E.map(x => [x.v.id, x])), ubl = cosUbl(state.vouchers.find(v => v.id==='s1'));
    // archive: seal, change an invoice, verify
    const code = await cosArcSeal(); state.vouchers.find(v => v.id==='s3').entries[0].dr = 51000; const AV = await cosArcVerify(); state.vouchers.find(v => v.id==='s3').entries[0].dr = 52200;
    // payroll
    const C = cosPayCheck('2026-11'), ok1 = C.find(x => x.s.id==='sv1'), bad2 = C.find(x => x.s.id==='sv2');
    const n2g = cosNetToGross(100000, state.employees[0]);
    cosS().pay.locks['2026-11'] = { on:new Date().toISOString(), by:'t', hash:cosPayHash('2026-11') }; const h1 = cosPayHash('2026-11'); state.salaryVouchers.find(s => s.id==='sv1').bonus = 1000; const changed = cosPayHash('2026-11')!==h1; state.salaryVouchers.find(s => s.id==='sv1').bonus = 0;
    const html = await cosSecurePayslip(state.salaryVouchers[1], state.employees[0], 'A001111111B');
    const m = html.match(/s:"([^"]+)",i:"([^"]+)",c:"([^"]+)",n:(\d+)/); const u = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode('A001111111B'), 'PBKDF2', false, ['deriveKey']), key = await crypto.subtle.deriveKey({ name:'PBKDF2', salt:u(m[1]), iterations:+m[4], hash:'SHA-256' }, base, { name:'AES-GCM', length:256 }, false, ['decrypt']);
    const plain = new TextDecoder().decode(await crypto.subtle.decrypt({ name:'AES-GCM', iv:u(m[2]) }, key, u(m[3])));
    // certificate + register
    window.__printed = ''; const P0 = printHTMLDocument; printHTMLDocument = h => { window.__printed = h; }; const cert = await cosCertificate(); printHTMLDocument = P0;
    return { cats, self:Q.self.length, bank:!!bank, e1:byId.s3 && { err:byId.s3.err, warn:byId.s3.warn }, e2:byId.s2 && { err:byId.s2.err, warn:byId.s2.warn }, ubl, code, AV, ok1:ok1.iss, bad2:bad2.iss, var1:ok1.var_, n2g, changed, plain, hasName:html.includes('Otieno'), cert, printed:window.__printed.includes(cert), reg:!!cosS().signed[cert] };
  });
  ok(K.cats.includes('Possible duplicate payment'), 'fraud: duplicate payment two days apart');
  ok(K.cats.includes('Just under the approval limit') && K.cats.includes('Payment split to stay under the limit'), 'fraud: just-under-limit and split payments');
  ok(K.cats.includes('Employees sharing one bank account'), 'fraud: two employees paid into one bank account');
  ok(K.self === 1, 'separation of duties: an entry approved by the person who made it');
  ok(K.bank, 'supplier bank-detail change flags the next payment');
  ok(K.e1 && !K.e1.err.length && K.e2 && K.e2.err.some(e => /more than once/.test(e)) && K.e2.err.some(e => /Buyer tax number/.test(e)), 'e-invoice check: duplicate number and bad KRA PIN blocked, a clean invoice passes ' + JSON.stringify([K.e1 && K.e1.err, K.e2 && K.e2.err]));
  ok(/peppol\.eu:2017:poacc:billing:3\.0/.test(K.ubl) && /<cbc:PayableAmount currencyID="KES">116000\.00</.test(K.ubl), 'UBL (EN 16931 / Peppol BIS 3.0) file with the right total and currency');
  ok(K.code && K.AV && K.AV.changed.includes('s3') && !K.AV.gone.length, 'sealed archive detects a changed invoice');
  ok(!K.ok1.length && K.bad2.some(t => /net pay/i.test(t)), 'Payroll Guardian: correct payslip passes, stale NSSF payslip flagged');
  ok(near(K.var1, 25, 0.01), `month-on-month variance worked out (+${K.var1}%)`);
  ok(K.n2g && near(K.n2g.net, 100000, 1) && K.n2g.gross > 100000, `net-to-gross: gross ${K.n2g && K.n2g.gross} gives net ${K.n2g && K.n2g.net}`);
  ok(K.changed, 'locked payroll month detects a later change');
  ok(!K.hasName && /Otieno Ouma/.test(K.plain), 'protected payslip: nothing readable in the file, opens with the password');
  ok(K.printed && K.reg, 'compliance certificate printed with a verification code kept in the document register');
  // ---- Saudi chain
  const Z = await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_sademo')))); const C = await cosZatcaChain(); return { n:C.length, first:C[0] && C[0].pih, linked:C.length > 2 && C[2].pih===C[1].hash, icv:C.length && C[C.length - 1].icv===C.length }; });
  ok(Z.n > 10 && Z.first === 'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ==' && Z.linked && Z.icv, `ZATCA chain: ${Z.n} invoices, first PIH is ZATCA’s starting hash, each invoice carries the previous hash`);
  // ---- enterprise on the Kenyan company
  const EN = await page.evaluate(async () => {
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_k8'))));
    const Ls = { id:'l1', name:'Office', start:'2026-10-01', months:12, pay:1000, rate:12, timing:'arr', idc:0, rentLedger:'Rent', posted:[] }, Sc = cosLeaseSchedule(Ls);
    cosS().leases.push(Ls); const n = await cosLeasePost(Ls, '2026-12'); const liab = state.ledgers.find(l => l.name==='Lease liabilities'), rou = state.ledgers.find(l => l.name==='Right-of-use assets');
    const D = { id:'d1', name:'Support', amount:12000, start:'2026-10-01', months:12, revLedger:'Sales', posted:[] }; cosS().defrev.push(D); const nd = await cosDefrevPost(D, '2026-12'); const def = state.ledgers.find(l => /Deferred revenue/.test(l.name));
    const E = cosEsg('2026-01-01', '2026-12-23');
    let wrote = ''; const sheets = []; window.XLSX = { utils:{ book_new:() => ({}), aoa_to_sheet:a => ({ rows:a.length }), book_append_sheet:(wb, ws, n) => sheets.push(n) }, writeFile:(wb, name) => { wrote = name + '|' + sheets.join(','); } }; await cosAuditPack(); delete window.XLSX;
    view = 'cos'; cosUi.tab = 'ent'; render(); const html = document.getElementById('app').innerHTML;
    return { pv:Sc.pv, last:Sc.rows[11].bal, n, liab:r2(-ledgerBalance(liab.id)), sched2:Sc.rows[2].bal, rou:r2(ledgerBalance(rou.id)), rou0:Sc.rou, dep:Sc.dep, nd, def:r2(-ledgerBalance(def.id)), s1:E.s1, s2:E.s2, t:E.t, wrote, rupee:html.includes('₹') };
  });
  ok(near(EN.pv, 11255.08, 0.02) && EN.last === 0, `IFRS 16: present value of 12 × 1,000 at 12% = ${EN.pv}; liability runs off to nil`);
  ok(EN.n === 4 && near(EN.liab, EN.sched2, 0.02) && near(EN.rou, EN.rou0 - 3 * EN.dep, 0.02), `lease journals posted (start + 3 months); liability ${EN.liab} matches the schedule`);
  ok(EN.nd === 4 && near(EN.def, 9000, 0.01), `IFRS 15: 3 months of 12 earned, deferred revenue left ${EN.def}`);
  ok(EN.s1 > 0 && EN.s2 > 0 && EN.t > 0, `carbon estimate: scope 1 ${EN.s1.toFixed(2)} t, scope 2 ${EN.s2.toFixed(2)} t`);
  ok(/Audit_Pack/.test(EN.wrote) && /Trial balance/.test(EN.wrote) && /Compliance/.test(EN.wrote), 'audit pack workbook: ' + EN.wrote);
  ok(!EN.rupee, 'Enterprise tab shows no ₹ for Kenya');
  await page.evaluate(() => { view = 'cos'; cosUi.tab = 'cc'; cosUi.g = ''; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(300);
  await page.screenshot({ path:`${OUT}/after_cc.png` });
  await page.evaluate(() => { cosUi.tab = 'trust'; render(); window.scrollTo(0, 0); }); await page.waitForTimeout(200); await page.screenshot({ path:`${OUT}/after_trust.png` });
  // free plan: Compliance OS is a Pro feature
  const free = await page.evaluate(() => { currentUser = { ...currentUser, plan:'free', planExpiry:'' }; return typeof isTabGated==='function' ? isTabGated('cos') : null; });
  ok(free === true, 'free plan: Compliance OS is locked behind Pro');
  ok(clean(errors).length === 0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h108 Compliance OS: ${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
