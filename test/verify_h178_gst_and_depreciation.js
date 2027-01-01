// h178: GST on real vouchers (who buys, where, with which tax), GSTR-2B against the books, input credit, small suppliers,
// income-tax depreciation, deferred tax and moved or changed rules. All amounts were worked out by hand from the published rules.
// Usage: node test/verify_h178_gst_and_depreciation.js [path-to-index.html]
const { kit } = require('./h145-kit');
// the last character of a GSTIN by the published method (digits of base 36, factors 1 and 2)
const C = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', gstin = s => { let t = 0; for (let i = 0; i < 14; i++) { const n = C.indexOf(s[i]) * (i % 2 ? 2 : 1); t += Math.floor(n / 36) + n % 36; } return s + C[(36 - t % 36) % 36]; };
const ME = gstin('33AAACS1234A1Z'), TN = gstin('33AABCT7777B1Z'), KA = gstin('29AABCK8888C1Z'), SZ = gstin('33AABCZ9999D1Z'), SUP = gstin('33AABCP5555E1Z'), SUK = gstin('29AABCQ6666F1Z');
(async () => {
  const k = await kit(process.argv[2], { viewport: { width: 1280, height: 800 } }), { page: p, eq, done } = k;
  await p.evaluate(([ME, TN, KA, SZ, SUP, SUK]) => {
    const P = (id, name, x) => ({ id, name, group: /^s_/.test(id) ? 'sundcr' : 'sundeb', opening: 0, partyType: /^s_/.test(id) ? 'supplier' : 'customer', ...x });
    window.PT = [P('c_tn', 'Buyer TN', { gstin: TN, state: 'Tamil Nadu' }), P('c_ka', 'Buyer KA', { gstin: KA, state: 'Karnataka' }), P('c_pn', 'Person TN', { state: 'Tamil Nadu' }), P('c_pk', 'Person KA', { state: 'Karnataka' }), P('c_ex', 'Buyer abroad', { gstCategory: 'overseas' }), P('c_sz', 'Zone unit', { gstin: SZ, gstCategory: 'sez', state: 'Tamil Nadu' }), P('s_tn', 'Supplier TN', { gstin: SUP, state: 'Tamil Nadu' }), P('s_ka', 'Supplier KA', { gstin: SUK, state: 'Karnataka' }), P('s_un', 'Carrier', { state: 'Tamil Nadu' }), { id: 'x_car', name: 'Motor car', group: 'fa', opening: 0 }];
    const e = (l, a) => a >= 0 ? { ledgerId: l, dr: a, cr: 0 } : { ledgerId: l, dr: 0, cr: -a }; let n = 0;
    // one voucher from the side of the ledgers: t = [CGST, SGST, IGST]
    const V = (type, date, E, x) => ({ id: 'g' + (++n), type, date, narration: x && x.no ? 'Bill ' + x.no : type, entries: E.filter(z => z.dr || z.cr), createdAt: date + 'T08:00:00Z', ...x });
    const O = ['l_ocgst', 'l_osgst', 'l_oigst'], I = ['l_icgst', 'l_isgst', 'l_iigst'], s = a => a.reduce((x, y) => x + y, 0);
    window.SAL = (d, c, v, t, x) => V('Sales', d, [e(c, v + s(t)), e('l_sale', -v), ...t.map((a, i) => e(O[i], -a))], x); window.CRN = (d, c, v, t, x) => V('Credit Note', d, [e(c, -v - s(t)), e('l_sale', v), ...t.map((a, i) => e(O[i], a))], x); window.DBN = (d, c, v, t, x) => V('Debit Note', d, [e(c, v + s(t)), e('l_sale', -v), ...t.map((a, i) => e(O[i], -a))], x);
    window.PUR = (d, c, v, t, x) => V('Purchase', d, [e(x && x.h || 'l_purc', v), ...t.map((a, i) => e(I[i], a)), e(c, -v - s(t))], x); window.PRT = (d, c, v, t, x) => V('Debit Note', d, [e(c, v + s(t)), e('l_purc', -v), ...t.map((a, i) => e(I[i], -a))], x);
    window.RCM = (d, c, v, t, x) => V('Purchase', d, [e('l_purc', v), ...t.map((a, i) => e(I[i], a)), ...t.map((a, i) => e(O[i], -a)), e(c, -v)], x);
    window.G = async (v, co) => { await shop([], v, { led: PT, co: { state: 'Tamil Nadu', gstin: ME, constitution: 'Private Limited Company', ...co } }); gvMemo.k = ''; return gstReturnData({ from: '2026-11-01', to: '2026-11-30' }); };
    window.B = (d, k) => [d.sec[k].n, d.sec[k].txval, d.sec[k].tax]; window.H = a => [a.i, a.c, a.s].map(r2);
  }, [ME, TN, KA, SZ, SUP, SUK]);
  const D = '2026-11-10';
  // --- 1, 7, 8: inside the state and to another state
  await eq('a registered buyer in the same state: CGST 900, SGST 900, no IGST, B2B', [[1, 10000, 1800], [0, 900, 900], [0, 900, 900]], async D => { const d = await G([SAL(D, 'c_tn', 10000, [900, 900, 0])]); return [B(d, 'b2b'), [d.totals.i, d.totals.c, d.totals.s], H(d.g3b.cash)]; }, D);
  await eq('a registered buyer in another state: IGST 1,800, B2B', [[1, 10000, 1800], [1800, 0, 0]], async D => { const d = await G([SAL(D, 'c_ka', 10000, [0, 0, 1800])]); return [B(d, 'b2b'), [d.totals.i, d.totals.c, d.totals.s]]; }, D);
  await eq('the wrong kind of tax for the place is stopped before filing', [true, true, false], async D => { const q = async v => (await G([v])).issues.some(i => i.code === 'posTax'); return [await q(SAL(D, 'c_ka', 10000, [900, 900, 0])), await q(SAL(D, 'c_tn', 10000, [0, 0, 1800])), await q(SAL(D, 'c_tn', 10000, [900, 900, 0]))]; }, D);
  await eq('a person in the same state goes to the summary (B2CS)', [[0, 0, 0], [1, 5000, 900]], async D => { const d = await G([SAL(D, 'c_pn', 5000, [450, 450, 0])]); return [B(d, 'b2b'), B(d, 'b2cs')]; }, D);
  await eq('a person in another state: bill of exactly 1,00,000 in the summary, 1,00,001 alone (B2CL)', [[1, 0], [0, 1]], async D => { const q = async (v, t) => { const d = await G([SAL(D, 'c_pk', v, [0, 0, t])]); return [d.sec.b2cs.n, d.sec.b2cl.n]; }; return [await q(84745.76, 15254.24), await q(84746.61, 15254.39)]; }, D);
  // --- 9: reverse charge
  await eq('reverse charge: 250 + 250 is paid in cash although there is credit, and the credit is shown apart', [[10000, 250, 250], [0, 250, 250], [0, 250, 250]], async D => { const d = await G([PUR(D, 's_tn', 50000, [4500, 4500, 0]), RCM(D, 's_un', 10000, [250, 250, 0])]); return [[d.g3b.t31d.txval, d.g3b.t31d.c, d.g3b.t31d.s], H(d.g3b.itcRcm), H(d.g3b.cash)]; }, D);
  // --- 10 to 12: export and zone
  await eq('export without tax under a letter of undertaking', [[1, 200000, 0], ['WOPAY'], [200000, 0]], async D => { const d = await G([SAL(D, 'c_ex', 200000, [0, 0, 0])]); return [B(d, 'exp'), [...d.sections.exp.keys()], [d.g3b.t31b.txval, d.g3b.t31b.i]]; }, D);
  await eq('export with tax paid: 36,000', [[1, 200000, 36000], ['WPAY'], [200000, 36000]], async D => { const d = await G([SAL(D, 'c_ex', 200000, [0, 0, 36000])]); return [B(d, 'exp'), [...d.sections.exp.keys()], [d.g3b.t31b.txval, d.g3b.t31b.i]]; }, D);
  await eq('CGST and SGST on an export or a zone are stopped', [true, true], async D => { const q = async c => (await G([SAL(D, c, 1000, [90, 90, 0])])).issues.some(i => i.code === 'zeroRatedTax'); return [await q('c_ex'), await q('c_sz')]; }, D);
  await eq('a unit in a special economic zone is zero rated and keeps its number', [[1, 50000, 9000], [50000, 9000], 0], async D => { const d = await G([SAL(D, 'c_sz', 50000, [0, 0, 9000])]); return [B(d, 'b2b'), [d.g3b.t31b.txval, d.g3b.t31b.i], d.g3b.t31a.txval]; }, D);
  // --- 13 to 16: returns and notes
  await eq('goods come back from a registered buyer: 2,000 and 360 less, in the notes table', [[1, -2000, -360], 8000, 1440], async D => { const d = await G([SAL(D, 'c_tn', 10000, [900, 900, 0]), CRN('2026-11-20', 'c_tn', 2000, [180, 180, 0])]); return [B(d, 'cdnr'), d.totals.txval, d.totals.tax]; }, D);
  await eq('a debit note to a buyer adds 1,000 and 180', [[1, 1000, 180], 1980], async D => { const d = await G([SAL(D, 'c_tn', 10000, [900, 900, 0]), DBN('2026-11-20', 'c_tn', 1000, [90, 90, 0])]); return [B(d, 'cdnr'), d.totals.tax]; }, D);
  await eq('goods go back to a supplier: the credit falls from 1,800 to 1,440, sales stay', [[0, 720, 720], 0], async D => { const d = await G([PUR(D, 's_tn', 10000, [900, 900, 0]), PRT('2026-11-20', 's_tn', 2000, [180, 180, 0])]); return [H(d.g3b.itc), d.totals.txval]; }, D);
  await eq('a month before and after stay outside the return', [1, 10000], async D => { const d = await G([SAL('2026-10-31', 'c_tn', 7000, [630, 630, 0]), SAL(D, 'c_tn', 10000, [900, 900, 0]), SAL('2026-12-01', 'c_tn', 5000, [450, 450, 0])]); return [d.docs.length, d.totals.txval]; }, D);
  // --- the order of using credit: IGST first, CGST never against SGST (sections 49, 49A, 49B)
  await eq('credit: IGST 1,000 goes to IGST 400 and CGST 600; CGST credit never pays SGST', [0, 0, 700], async D => { const d = await G([SAL(D, 'c_ka', 400 / .18, [0, 0, 400]), SAL(D, 'c_tn', 7777.78, [700, 700, 0]), PUR(D, 's_ka', 5555.56, [0, 0, 1000]), PUR(D, 's_un', 1111, [300, 0, 0])]); return H(d.g3b.cash); }, D);
  // --- 17 to 21: GSTR-2B
  const inv = (no, dt, tx, t, x) => ({ inum: no, dt, val: tx + t * 2, itcavl: 'Y', rev: 'N', items: [{ rt: 18, txval: tx, cgst: t, sgst: t, igst: 0 }], ...x }), two = (list, x) => ({ data: { gstin: ME, rtnprd: '112026', docdata: { b2b: [{ ctin: SUP, trdnm: 'Supplier TN', inv: list }], ...x } } });
  const rec = (j, v) => p.evaluate(async ([j, n]) => { await G(eval(n)); const r = gst2bReconcile(gst2bParse(j)); return { st: r.rows.map(x => [x.status, x.reason || '', x.diff]), itc: r.itc2b, c: r.counts, am: (gst2bParse(j).amd || []).map(a => [a.was, a.num, a.tax]) }; }, [j, v]), one = `[PUR('${D}','s_tn',10000,[900,900,0],{no:'P-101'})]`;
  let r = await rec(two([inv('P-101', '10-11-2026', 10000, 900)]), one); await eq('GSTR-2B: the same bill matches, credit 1,800', [[['matched', '', 0]], 1800], [r.st, r.itc]);
  r = await rec(two([inv('P-101', '10-11-2026', 10000, 900), inv('P-102', '12-11-2026', 5000, 450)]), one); await eq('GSTR-2B: a bill that is not in the books', ['matched', 'only2b'], r.st.map(x => x[0]));
  r = await rec(two([]), one); await eq('GSTR-2B: a bill in the books that the supplier did not report', ['onlybooks'], r.st.map(x => x[0]));
  r = await rec(two([inv('P-101', '10-11-2026', 10000, 900), inv('P-101', '10-11-2026', 10000, 900)]), one); await eq('GSTR-2B: the same bill twice is not matched by itself', [true, 0], [r.st.filter(x => x[0] === 'only2b').every(x => /Duplicate/.test(x[1])) && r.st.length >= 2, r.c.matched]);
  r = await rec(two([inv('P-101', '10-11-2026', 11000, 990)]), one); await eq('GSTR-2B: books 1,800, supplier 1,980: 180 less in the books', [['mismatch', '', -180]], r.st);
  r = await rec(two([inv('P-101', '10-11-2026', 10000, 900, { itcavl: 'N' })]), one); await eq('GSTR-2B: a match is not yet a right to credit', [['matched'], 0], [r.st.map(x => x[0]), r.itc]);
  r = await rec(two([], { b2ba: [{ ctin: SUP, inv: [{ inum: 'P-101A', oinum: 'P-101', oidt: '10-11-2026', dt: '15-11-2026', val: 9440, items: [{ rt: 18, txval: 8000, cgst: 720, sgst: 720 }] }] }] }), one); await eq('GSTR-2B: a changed bill is listed with its old number and the new tax of 1,440', [['P-101', 'P-101A', 1440]], r.am);
  r = await rec({ data: { ...two([inv('P-101', '10-11-2026', 10000, 900)]).data, gstin: TN } }, one); await eq('GSTR-2B: the file of another registration matches nothing', [0, true], [r.c.matched, r.st.some(x => /GSTIN/.test(x[1]))]);
  // --- 22 to 24: input credit
  await p.evaluate(() => { window.__gstToday = '2026-12-23'; });
  await eq('credit on a bill that is not paid: 180 days nothing, 181 days 1,800, half paid 900', [0, 1800, 900], async () => { const q = async v => { await G(v); return gstccItcChecks().r37Total; }; return [await q([PUR('2026-06-26', 's_tn', 10000, [900, 900, 0])]), await q([PUR('2026-06-25', 's_tn', 10000, [900, 900, 0])]), await q([PUR('2026-06-25', 's_tn', 10000, [900, 900, 0]), PAY('2026-07-01', 's_tn', 'l_bank', 5900)])]; });
  await eq('after it is paid the credit can be taken again', 0, async () => { await G([PUR('2026-04-25', 's_tn', 10000, [900, 900, 0]), PAY('2026-12-20', 's_tn', 'l_bank', 11800)]); return gstccItcChecks().r37Total; });
  await eq('a motor car is shown as blocked credit to look at, goods are not', [[1, 90000], [0, 0]], async D => { const q = async h => { await G([PUR(D, 's_tn', 500000, [45000, 45000, 0], h)]); const c = gstccItcChecks(); return [c.blocked.length, c.blockedTotal]; }; return [await q({ h: 'x_car' }), await q()]; }, D);
  // --- 2 to 6: kinds of registration
  await p.evaluate(() => { window.ap = (L, keys, d = '2026-12-23') => { const S = lawS(); S.prof = L.map(([from, v], i) => ({ id: 'p' + i, from, v, at: 'a' + i })); rbDataVersion++; gvMemo.k = ''; const A = lawApply(d); return keys.map(q => A.find(a => a.k === q).st); }; });
  await eq('a maker of goods: the job-work statement may be needed', ['cond'], () => ap([['2020-01-01', { ent: 'private', gst: 'reg', svc: 'm' }]], ['gst.itc04']));
  await eq('composition: CMP-08 and GSTR-4, no GSTR-1, 3B, e-invoice', ['yes', 'yes', 'no', 'no', 'no'], () => ap([['2020-01-01', { ent: 'prop', gst: 'comp', svc: 'g' }]], ['gst.cmp', 'gst.r4', 'gst.r1', 'gst.r3b', 'gst.einv']));
  await eq('not registered: no returns, and registration is a question of turnover', ['no', 'no', 'no'], () => ap([['2020-01-01', { ent: 'prop', gst: 'no', svc: 'g' }]], ['gst.r1', 'gst.r3b', 'gst.cmp']));
  await eq('from composition to regular on 1 October: each period keeps its own returns', [['yes', 'no'], ['yes', 'no'], ['no', 'yes'], ['no', 'yes']], () => ['2026-04-01', '2026-09-30', '2026-10-01', '2026-12-23'].map(d => ap([['2020-01-01', { ent: 'prop', gst: 'comp', svc: 'g' }], ['2026-10-01', { gst: 'reg' }]], ['gst.cmp', 'gst.r1'], d)));
  // --- 32, 33: small suppliers
  const ms = o => p.evaluate(async o => { await G([PUR('2026-09-01', 's_tn', 100000, [0, 0, 0], { no: 'M-1' })]); const S = lawS(); S.sup.s_tn = { no: 'UDYAM-TN-02-0099999', cl: [{ from: '2026-04-01', c: o.c }], agr: o.agr || 'n', days: o.days, decl: '' }; const v = state.vouchers.find(x => x.type === 'Purchase'); if (o.dis) S.inv[v.id] = { dis: o.dis, disE: o.disE || '' }; rbDataVersion++; gvMemo.k = ''; const r = lawMsRows('2026-10-31'); return r.map(x => [x.due, x.over, x.int ? x.int.int : null]); }, o);
  // 16 September to 31 October = 46 days; Bank Rate 5.50 until 6 October, 5.75 from 7 October
  await eq('a micro supplier without an agreement: due after 15 days', [['2026-09-16', 45]], (await ms({ c: 'mi' })).map(x => x.slice(0, 2)));
  await eq('with 45 days agreed: due 16 October', [['2026-10-16', 15]], (await ms({ c: 'sm', agr: 'y', days: 45 })).map(x => x.slice(0, 2)));
  await eq('a medium supplier and a trader are outside', [0, 0], [(await ms({ c: 'me' })).length, (await ms({ c: 'tr' })).length]);
  await eq('a bill in dispute is not counted as late and gets no interest', [[0, null]], (await ms({ c: 'mi', dis: 'Wrong quality' })).map(x => x.slice(1)));
  // --- 37, 38: depreciation and deferred tax. Machines 15%: used 180 days or more in full, fewer days half
  const dep = a => p.evaluate(async a => { await G([]); state.fixedAssets = a.map(([d, c], i) => ({ id: 'a' + i, name: 'Machine ' + i, purchaseDate: d, cost: c, ledgerId: 'x_car', method: 'SLM', lifeYears: 10 })); rbDataVersion++; gvMemo.k = ''; return [inxItDep('2026-27').total]; }, a);
  const d1 = await dep([['2026-10-02', 100000]]), d2 = await dep([['2026-10-03', 100000]]), d3 = await dep([['2025-04-01', 100000]]);
  await eq('tax depreciation: bought 2 October, 181 days, full 15% = 15,000', { dep: 15000, close: 85000 }, d1[0]);
  await eq('bought 3 October: 180 days, still full', { dep: 15000, close: 85000 }, d2[0]);
  await eq('bought 4 October: 179 days, half = 7,500', { dep: 7500, close: 92500 }, (await dep([['2026-10-04', 100000]]))[0]);
  await eq('second year: 15% on the 85,000 that is left = 12,750', { dep: 12750, close: 72250 }, d3[0]);
  await eq('a computer at 40% and furniture at 10%: 24,000 and 5,000', [24000, 5000], async () => { await G([]); state.fixedAssets = [{ id: 'q1', name: 'Computer', purchaseDate: '2026-05-01', cost: 60000 }, { id: 'q2', name: 'Furniture', purchaseDate: '2026-05-01', cost: 50000 }]; const r = inxItDep('2026-27'); return [r.comp.dep, r.furn.dep]; });
  await eq('deferred tax: books 90,000, tax value 85,000, 22% with 10% and 4% = 25.168%', [90000, 85000, 5000, 1258.4], async () => { await shop([], [], { led: PT.map(l => l.id === 'x_car' ? { ...l, opening: 90000 } : l), co: { constitution: 'Private Limited Company' } }); state.fixedAssets = [{ id: 'q1', name: 'Press', ledgerId: 'x_car', purchaseDate: '2026-05-01', cost: 100000 }]; rbDataVersion++; gvMemo.k = ''; const r = inxDeferred('2026-27'); return [r.book, r.tax, r.diff, r.close]; });
  // --- 41, 42, 43: meeting, moved date, new year
  await eq('the yearly meeting: 30 September; the first one within nine months', ['2026-09-30', '2026-12-31'], async () => { const q = async inc => { await shop([], [JV('2025-08-01', 'l_rent', 'l_bank', 100)], { co: { constitution: 'Private Limited Company', incorporationDate: inc } }); gvMemo.k = ''; return (cosObligations().find(o => /Annual General Meeting/.test(o.title) && /31 March 2026|2025-26/.test(o.title)) || {}).due; }; return [await q('2015-06-01'), await q('2025-07-01')]; });
  // --- 50: the proof comes back with the backup
  await eq('proof, notices and supplier answers are in the backup of the company', [1, 1, 'mi'], async () => { await G([]); await lawPut(S => { S.ev.push({ id: 'e1', k: 'x', ref: 'AA-1', at: '2026-12-20' }); S.sup.s_tn = { cl: [{ from: '2026-04-01', c: 'mi' }] }; }, 'test', 'proof'); await lawNtSave('', { dep: 'GST', t: 'Letter', ref: 'N-1', date: '2026-12-01', got: '2026-12-02', due: '2026-12-28' }); const b = JSON.parse(JSON.stringify(await buildFullCompanyBackup())), f = o => { if (!o || typeof o !== 'object') return null; if (o.law && o.law.ev) return o.law; for (const v of Object.values(o)) { const r = f(v); if (r) return r; } return null; }, L = f(b) || {}; return [(L.ev || []).length, Object.values(L).filter(Array.isArray).filter(a => a.some(x => x && x.ref === 'N-1')).length, ((L.sup || {}).s_tn || { cl: [{}] }).cl[0].c]; });
  await done();
})();
