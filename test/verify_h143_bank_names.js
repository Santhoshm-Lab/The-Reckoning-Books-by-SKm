// h143 (RB-04): a bank line is matched without asking only when its name, or its reference, can mean one customer or supplier and one entry.
const { books, counter } = require('./voucher-books'); const FILE = process.env.RB_FILE || process.argv[2];
const { ok, end } = counter(), J = JSON.stringify;
const see = (page, f, a) => page.evaluate(f, a).catch(e => ({ error: e.message.split('\n')[0] }));
(async () => {
  const { browser, page, errors } = await books(FILE); let r;
  await page.evaluate(() => {
    // P = [id, name, side of the party]; E = [id, date, in/out, amount, party or ledger id, narration]
    window.co = async (P, E, o = {}) => { rbDataVersion++; await fresh({ co: { ledgers: [...LED(), ...P.map(([id, name, g]) => ({ id, name, group: g === 'out' ? 'sundcr' : 'sundeb', opening: 0, partyType: g === 'out' ? 'supplier' : 'customer' }))], vouchers: E.map(([id, date, side, amt, led, nar]) => ({ id, date, type: side === 'in' ? 'Receipt' : 'Payment', narration: nar || '', createdAt: '2026-12-01T00:00:00Z', entries: side === 'in' ? [{ ledgerId: 'l_bank', dr: amt, cr: 0 }, { ledgerId: led, dr: 0, cr: amt }] : [{ ledgerId: led, dr: amt, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: amt }] })), ...o } }); try { aiCache.m = {}; } catch (e) { } };
    window.line = (desc, side = 'in', amount = 5000, date = '2026-12-10', ref = '') => ({ date, desc, side, amount, ref, balance: null, ask: [], drcr: side === 'out' ? 'dr' : 'cr' });
    window.plan = (...L) => bankPlan('l_bank', L.map(l => typeof l === 'string' ? line(l) : l), 5).map(p => ({ k: p.k, b: p.b ? p.b.voucherId : '', why: p.why || '', conf: p.conf || 0, pick: p.pick || '', n: (p.cands || []).length }));
    window.ks = (...L) => plan(...L).map(p => p.k + (p.k === 'match' ? ':' + p.b : p.pick ? ':' + p.pick : '')).join();
  });
  // names that look alike: [the customer with the open entry, what the bank wrote]
  const PAIRS = [['Anand', 'Anandam'], ['Raj Kumar', 'Raj Kumaran'], ['ABC Traders', 'ABC Traders 2'], ['Kumar & Co', 'Kumaran & Co'], ['Customer A', 'Customer B'], ['Kaveri Stores', 'Kaveri Stores Madurai'], ['K. Ramesh', 'S. Ramesh'], ['Al Noor Trading', 'Al Noor Trading 3'], ['Müller', 'Müllers'], ['محمد علي', 'محمد عليان'], ['முருகன்', 'முருகன் சன்ஸ்'], ['Иванов', 'Иванова'], ['Sri Lakshmi Agencies', 'Sri Lakshmi Traders']];
  r = await see(page, async PAIRS => { const bad = []; for (const [a, b] of PAIRS) for (const [x, y] of [[a, b], [b, a]]) for (const both of [0, 1]) for (const side of ['in', 'out']) { await co([['p1', x, side], ...(both ? [['p2', y, side]] : [])], [['e1', '2026-12-10', side, 5000, 'p1', 'Entry']]); const k = plan(line('NEFT/' + y.toUpperCase() + '/412345678901', side))[0]; if (k.k === 'match') bad.push([x, y, both, side, k]); } return bad; }, PAIRS);
  ok(() => !r.length, '13 pairs of similar names, both ways round, in and out, with and without the other one in the books: never matched', r);
  r = await see(page, async PAIRS => { const bad = []; for (const [a, b] of PAIRS) for (const [x, y] of [[a, b], [b, a]]) { await co([['p2', y], ['p1', x]], [['e1', '2026-12-10', 'in', 5000, 'p1', 'Entry']]); const k = plan('NEFT-' + x.toUpperCase() + '-412345678901')[0]; if (k.k !== 'match' || k.b !== 'e1' || !/name/i.test(k.why)) bad.push([x, y, k]); } return bad; }, PAIRS);
  ok(() => !r.length, 'the same names written in full find their own entry, and the reason says so', r);
  r = await see(page, async PAIRS => { const bad = []; for (const [a, b] of PAIRS) { await co([['p1', a], ['p2', b]], [['e1', '2026-12-10', 'in', 5000, 'p1', ''], ['e2', '2026-12-10', 'in', 5000, 'p2', '']]); const k = ks('IMPS/' + b + '/x', 'IMPS/' + a + '/x'); if (k !== 'match:e2,match:e1') bad.push([a, b, k]); } return bad; }, PAIRS);
  ok(() => !r.length, 'both customers paid 5,000 on one day: each line finds its own entry', r);
  // partial names, order, additions
  r = await see(page, async () => { const o = {}; await co([['p1', 'Kaveri Stores Madurai']], [['e1', '2026-12-10', 'in', 5000, 'p1', '']]); o.short = plan('NEFT KAVERI STORES'); o.cut = plan('NEFT KAVERI STORES MADU'); o.one = plan('UPI/KAVERI/ok');
    await co([['p1', 'Raj Kumar']], [['e1', '2026-12-10', 'in', 5000, 'p1', '']]); o.turned = ks('NEFT KUMAR RAJ'); o.fused = ks('IMPS-RAJKUMAR-HDFC'); o.mr = ks('BY TRANSFER FROM MR RAJ KUMAR REF 99123456'); o.longer = ks('NEFT MOHAN RAJ KUMAR'); o.other = ks('NEFT RAJ TRADERS'); o.first = ks('NEFT SURESH KUMAR');
    await co([['p1', 'Demo Foods Private Limited']], [['e1', '2026-12-10', 'in', 5000, 'p1', '']]); o.ltd = ks('RTGS-DEMO FOODS PVT LTD-SBIN0001234'); o.noltd = ks('RTGS DEMO FOODS 10/12/2026'); return o; });
  ok(() => ['short', 'cut', 'one'].every(k => r[k][0].k === 'check' && r[k][0].n === 1 && /not the same|like/i.test(r[k][0].why)), 'a part of a name stays a suggestion, with the reason', r);
  ok(() => r.turned === 'match:e1' && r.fused === 'match:e1' && r.mr === 'match:e1', 'the whole name turned round, written together or with "Mr" is the same name', r);
  ok(() => /^check/.test(r.longer) && /^check/.test(r.other) && /^check/.test(r.first), 'a longer name, or one shared word, is not', r);
  ok(() => r.ltd === 'match:e1' && r.noltd === 'match:e1', '"Private Limited" and a date after the name make no difference', r);
  // several entries, references
  r = await see(page, async () => { const o = {}, P = [['p1', 'Anand'], ['p2', 'Bhavani Stores']], E = (id, d, p = 'p1', n = '') => [id, d, 'in', 5000, p, n];
    await co(P, [E('e1', '2026-12-10'), E('e2', '2026-12-10')]); o.two1 = plan('NEFT ANAND'); o.two2 = ks('NEFT ANAND', 'UPI ANAND'); o.none = plan('CASH DEP');
    await co(P, [E('e1', '2026-12-10'), E('e2', '2026-12-08')]); o.near = ks('NEFT ANAND'); o.none2 = ks('CASH DEP');
    await co(P, [E('e1', '2026-12-08'), E('e2', '2026-12-12')]); o.even = ks('NEFT ANAND');
    await co(P, [E('e1', '2026-12-10', 'p1', 'UTR 556677889900'), E('e2', '2026-12-10', 'p1', 'UTR 556677880011')]); o.ref = ks(line('NEFT ANAND', 'in', 5000, '2026-12-10', '556677880011'));
    await co(P, [E('e1', '2026-12-10', 'p1', 'Cheque 000712'), E('e2', '2026-12-10', 'p2', 'Cheque 000712')]); o.same = ks('CHQ 000712');
    await co(P, [E('e1', '2026-12-10', 'p1', 'Cheque 000712')]); o.clash = plan('BHAVANI STORES CHQ 000712'); o.inside = plan('CHQ DEP BHAVANI STORES 9900071299'); o.acct = ks('NEFT 000712 CHANDRA', 'NEFT 000712 DEEPA');
    await co(P, [E('e1', '2026-12-10', 'p1', '')]); o.single = plan('CASH DEP'); return o; });
  ok(() => r.two1[0].k === 'check' && r.two1[0].n === 2 && r.none[0].k === 'check', 'two equal entries and one line: a person chooses', r); ok(() => /^match:e[12],match:e[12]$/.test(r.two2) && new Set(r.two2.split(',')).size === 2, 'two equal entries and two lines: both are found', r);
  ok(() => r.near === 'match:e1' && r.none2 === 'match:e1' && /^check/.test(r.even), 'the entry of the same day wins; two that are equally near are asked', r);
  ok(() => r.ref === 'match:e2' && /^check/.test(r.same), 'a reference decides only when it is on one entry', r);
  ok(() => r.clash[0].k === 'check' && r.inside[0].k !== 'match' && !/match/.test(r.acct), 'a reference is not enough when the line names someone else, when it is only a part of a longer number, or when it is on several lines', r);
  ok(() => r.single[0].k === 'match' && r.single[0].conf === 90 && /amount/.test(r.single[0].why), 'no name on the line and only one entry it can be: matched at 90%, with the reason', r.single);
  // Reconcile, Smart Import and the AI tools follow the same rule
  r = await see(page, async () => { const o = {}; await co([['p1', 'Kaveri Stores'], ['p2', 'Kaveri Stores Madurai']], [['e1', '2026-12-10', 'in', 5000, 'p1', '']]);
    const L = () => [line('NEFT KAVERI STORES MADURAI')]; const a = reconStmtMatch('l_bank', L()); o.rec = [a.matched.length, a.check.length + a.unmatched.length]; const m = aiReconMatch('l_bank', L()); o.ai = [m.matched.filter(x => x.sel).length, m.fresh.map(f => [f.ledgerId, f.sel])];
    o.grp = importBuildGroups(L()).map(g => g.ledgerId); o.cls = [aiClassify('NEFT KAVERI STORES MADURAI', 'in', 'l_bank').ledgerId, aiClassify('NEFT KAVERI STORES', 'in', 'l_bank').ledgerId];
    await co([['p1', 'Kumaran & Co'], ['p2', 'Customer B'], ['p3', 'Raj Kumaran']], []); const g = d => { const x = importBuildGroups([line(d)])[0]; return x.ledgerId; }, c = d => { const x = aiClassify(d, 'in', 'l_bank'); return x.ledgerId && x.conf >= 85 ? x.ledgerId : ''; }; o.guess = ['NEFT KUMAR AND CO', 'NEFT CUSTOMER A', 'NEFT RAJ KUMAR'].map(d => [g(d), c(d)]);
    o.right = ['NEFT KUMARAN AND CO', 'NEFT CUSTOMER B', 'NEFT RAJ KUMARAN'].map(d => [g(d), c(d)]); o.exp = g('OFFICE RENT DECEMBER'); return o; });
  ok(() => J(r.rec) === '[0,1]' && r.ai[0] === 0 && !r.ai[1].some(x => x[0] === 'p1'), 'Reconcile and AI reconciliation do not tick the similar customer', r);
  ok(() => J(r.grp) === '["p2"]' && J(r.cls) === '["p2","p1"]', 'a new entry from the line goes to the customer it names', r);
  ok(() => J(r.guess) === '[["",""],["",""],["",""]]' && J(r.right) === '[["p1","p1"],["p2","p2"],["p3","p3"]]', 'a similar customer is not filled in for a new entry; the right one is', r);
  // AI reconciliation: combinations and nearly equal amounts
  r = await see(page, async () => { const o = {}; await co([['p1', 'Anand'], ['p2', 'Bhavani Stores']], [['e1', '2026-12-10', 'in', 2000, 'p1', ''], ['e2', '2026-12-10', 'in', 3000, 'p2', '']]); let m = aiReconMatch('l_bank', [line('NEFT ANAND')]); o.mixed = m.groups.map(g => g.sel);
    await co([['p1', 'Anand'], ['p2', 'Bhavani Stores']], [['e1', '2026-12-10', 'in', 2000, 'p1', ''], ['e2', '2026-12-10', 'in', 3000, 'p1', '']]); m = aiReconMatch('l_bank', [line('NEFT ANAND')]); o.own = m.groups.map(g => g.sel);
    await co([['p1', 'Anand'], ['p2', 'Bhavani Stores']], [['e1', '2026-12-10', 'in', 5020, 'p1', '']]); m = aiReconMatch('l_bank', [line('NEFT BHAVANI STORES')]); o.near = m.near.map(g => g.sel); m = aiReconMatch('l_bank', [line('NEFT ANAND')]); o.near2 = m.near.map(g => g.sel); return o; });
  ok(() => !r.mixed.includes(true) && J(r.own) === '[true]' && !r.near.includes(true) && J(r.near2) === '[true]', 'several entries together, or nearly the same amount, are chosen only when the name agrees', r);
  // the same file again, reversals, languages of the learned payees
  r = await see(page, async () => { const o = {}; await co([['p1', 'Anand']], [['e1', '2026-12-10', 'in', 5000, 'p1', ''], ['e2', '2026-12-10', 'out', 5000, 'p1', 'Reversed']]); const L = () => [line('NEFT ANAND'), line('NEFT ANAND RETURN', 'out')]; o.rev = ks(...L().slice(0, 1)); await reconStmtApply('l_bank', L().slice(0, 1)); o.once = state.bankClears.length; await reconStmtApply('l_bank', L().slice(0, 1)); o.twice = state.bankClears.length; o.why = state.bankClears[0].matchReason;
    o.keys = [aiPayeeKey('José') !== aiPayeeKey('Josö'), aiPayeeKey('محمد') !== '', aiPayeeKey('Raj Kumar') === 'rajkumar', aiPayeeKey('முருகன்') !== aiPayeeKey('முருகா')]; return o; });
  ok(() => r.rev === 'match:e1' && r.once === 1 && r.twice === 1 && /name/i.test(r.why), 'the same line twice is ticked once, and the reason is kept', r); ok(() => r.keys.every(Boolean), 'names in other languages are remembered apart', r.keys);
  await browser.close(); end(errors);
})();
