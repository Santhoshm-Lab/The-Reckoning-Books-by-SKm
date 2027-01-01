// h177 — six more made-up companies with a whole financial year each: branches, foreign currency, production in stages, production with much
// payroll, many entries with tax, and several people who enter and approve. Together with verify_h172_years.js these are sixteen.
// The expected figures come from the calculator in year-books.js and the few lines below. Neither knows anything about the app.
const { c2, day, MON, wages, rent, LIST, start, check } = require('./year-books');
const L = (id, name, group, x) => ({ id, name, group, opening: 0, ...x }), E = a => a.map(([l, x]) => ({ ledgerId: l, dr: x > 0 ? x : 0, cr: x < 0 ? -x : 0 }));
// an entry with any number of lines; w = what the register shows
const post = (B, type, date, lines, x = {}) => { const M = lines.map(([l, a]) => [l, c2(a)]); M.forEach(([l, a]) => B.led(l, a)); const id = x.id || 'z' + (++B.n); const v = { id, type, date, narration: x.narr || type + ' ' + B.n, entries: E(M), createdAt: date + 'T08:00:00Z', ...(x.more || {}) }; if (!x.hold) B.ops.push({ k: 'v', v }); M.forEach(([l, a]) => { if (l === 'l_bank') B.bank.push({ id, date, a }); }); return v; };

const COMPANIES = {
  // ---------- three branches: every sale and cost belongs to one; money, costs and goods move between them ----------
  'Company with branches': { plan: B => {
    B.item('a'); B.whs = [{ id: 'w1', name: 'Chennai store', active: true, branch: 'Chennai' }, { id: 'w2', name: 'Madurai store', active: true, branch: 'Madurai' }];
    B.co = { costCategories: [{ id: 'cat', name: 'Branch' }], costCenters: [['cA', 'Chennai'], ['cB', 'Madurai'], ['cC', 'Salem']].map(([id, name]) => ({ id, name, categoryId: 'cat' })) };
    B.br = { cA: [0, 0], cB: [0, 0], cC: [0, 0] }; B.due = {}; B.goods = 0; const tag = (c, i, a) => { B.ops[B.ops.length - 1].v.costCenterId = c; B.br[c][i] += a; }, owes = (a, b, x) => { const k = a < b ? a + b : b + a; B.due[k] = c2((B.due[k] || 0) + (a < b ? x : -x)); };
    MON.forEach((m, i) => {
      B.buy(day(m, 2), 's1', 'a', 200, 50 + i, { warehouseId: 'w1' }); tag('cA', 1, 200 * (50 + i));
      // 60 go from Chennai to Madurai at cost: no entry, no profit
      const c = B.S.a.v / B.S.a.q; B.ops.push({ k: 'goods', d: day(m, 5), q: 60 }); B.goods = c2(B.goods + c2(60 * c)); owes('cA', 'cB', c2(60 * c));
      B.sell(day(m, 12), 'c1', 'a', 110, 90, { warehouseId: 'w1' }); tag('cA', 0, 9900); B.sell(day(m, 14), 'c2', 'a', 55, 95, { warehouseId: 'w2' }); tag('cB', 0, 5225); B.serve(day(m, 15), 'c1', 3000); tag('cC', 0, 3000);
      const mon = 5000 + i * 100; B.ops.push({ k: 'ib', d: day(m, 17), a: 'cA', b: 'cB', amt: mon, parts: i % 3 ? [mon] : [2000, mon - 2000] }); B.led('l_bk2', -mon); B.led('l_cash', mon); owes('cA', 'cB', mon);
      if (i % 2) { B.ops.push({ k: 'ib', d: day(m, 19), a: 'cB', b: 'cC', amt: 700, parts: [700] }); B.led('l_bk2', -700); B.led('l_cash', 700); owes('cB', 'cC', 700); }
      B.exp(day(m, 20), 'l_soft', 'l_bank', 1200); tag('cA', 1, 1200); B.ops.push({ k: 'ib', share: 1, d: day(m, 21), a: 'cA', b: 'cC', amt: 400, parts: [400] }); B.br.cA[1] -= 400; B.br.cC[1] += 400; owes('cA', 'cC', 400);
      B.v('Contra', day(m, 22), 'l_bk2', 'l_bank', 6000); B.rec(day(m, 25), 'c1', 9000); B.pay(day(m, 26), 's1', 8000); });
    B.more = ['l_bk2']; },
    more: async (B, { eq }) => {
      await eq('each branch: income and costs as worked out', [], w => ibFig({ from: '2026-04-01', to: '2027-03-31' }).filter(r => r.b.id).map(r => [r.b.id, r.inc, r.exp]).filter(([b, i, x]) => near(i, w[b][0]) !== 'right' || near(x, w[b][1]) !== 'right'), B.br);
      await eq('the branches together are the company', true, () => { const F = ibFig({ from: '2026-04-01', to: '2027-03-31' }), t = k => r2(F.reduce((s, r) => s + r[k], 0)); return near(t('inc') - t('exp') + four()[1], four()[0]) === 'right'; });
      await eq('what the branches owe each other: money, costs and goods', [], w => Object.entries(w).filter(([k, x]) => { const r = ibPairs().find(p => p.a + p.b === k); return near(r ? r.net : 0, x, .3) !== 'right'; }).map(([k, x]) => [k, x, ibPairs().find(p => p.a + p.b === k)]), B.due);
      await eq('receivable of one is payable of the other; nothing is on the way; no open difference', [0, 0, 0], () => [r2(ibBals().reduce((s, r) => s + r.net, 0)), r2(balo((state.ledgers.find(l => l.name === 'Inter-branch Transfers') || {}).id)), ibCheck().filter(c => c.sev === 'high' || c.s === 'high').length]);
      await eq('goods that moved: at cost', 'right', w => near(ibGoods().reduce((s, g) => s + g.got, 0), w, .3), B.goods); } },

  // ---------- invoices in dollars, paid in the next month at another rate, sometimes in parts and with charges ----------
  'Company with foreign currency': { plan: B => {
    B.leds = [L('x_us', 'Harbor Foods Inc', 'sundeb', { currency: 'usd' }), L('x_sp', 'Lakeside Parts LLC', 'sundcr', { currency: 'usd' })]; B.more = ['x_us', 'x_sp', 'l_bk2', 'l_fee']; B.gain = 0; B.openF = 0;
    const R = [83, 83.4, 84.1, 83.75, 84.5, 85, 84.2, 84.9, 85.3, 86, 85.5, 86.25]; let last = null, lb = null;
    MON.forEach((m, i) => { const usd = 1000 + i * 50, r = R[i], a = c2(usd * r);
      if (last) { // half on the 5th, the rest on the 15th; each half leaves the customer at the rate of the invoice
        const h = last.usd / 2; for (const [d, ch] of [[5, 0], [15, 250]]) { const got = c2(h * r), was = c2(h * last.r), g = c2(got - was); B.ops.push({ k: 'fx', d: day(m, d), l: 'x_us', fa: h, base: c2(got - ch), ch, dir: 'in' }); B.led('l_bk2', got - ch); B.led('x_us', -was); if (ch) { B.led('l_fee', ch); B.cost += ch; } B.gain = c2(B.gain + g); B.cost -= g; } }
      if (lb) { const got = c2(lb.usd * r), was = c2(lb.usd * lb.r); B.ops.push({ k: 'fx', d: day(m, 18), l: 'x_sp', fa: lb.usd, base: got, ch: 0, dir: 'out' }); B.led('l_bk2', -got); B.led('x_sp', was); B.gain = c2(B.gain - (got - was)); B.cost += got - was; }
      B.sales += a; post(B, 'Sales', day(m, 20), [['x_us', a], ['l_sale', -a]], { more: { currency: 'usd', fxRate: r, foreignAmount: usd, invNo: 'US-' + i } }); last = { usd, r };
      const bu = 300 + i * 10, b = c2(bu * r); B.cost += b; post(B, 'Journal', day(m, 21), [['l_soft', b], ['x_sp', -b]], { more: { type: 'Purchase', currency: 'usd', fxRate: r, foreignAmount: bu, invNo: 'LP-' + i } }); B.regP = c2((B.regP || 0) + b); lb = { usd: bu, r }; if (i === 11) { B.openF = usd; B.openS = bu; }
      B.serve(day(m, 22), 'c1', 9000); B.rec(day(m, 27), 'c1', 8000); });
    rent(B, 3000); wages(B, 12000); B.reg = [B.sales, 0, B.regP, 0]; },
    more: async (B, { eq }) => {
      await eq('exchange gain and loss of the year', 'right', w => near(-balo(state.ledgers.find(l => l.name === 'Foreign Exchange Gain/Loss (Realized)').id), w), B.gain);
      await eq('open in dollars: only the last invoice and the last bill', [[B.openF], [B.openS]], () => ['x_us', 'x_sp'].map(l => fxOpen().filter(o => o.l === l || o.led === l || (o.p && o.p.id === l) || state.vouchers.find(v => v.id === (o.vid || o.id) && v.entries.some(e => e.ledgerId === l))).map(o => o.fa)));
      await eq('the exchange report of the app has nothing left to book', 0, () => realizedForexGainLossReport().rows.length); } },

  // ---------- three stages; in some months part of the order stays behind in a stage ----------
  'Manufacturer with stages': { plan: B => {
    B.item('raw', { itype: 'raw' }).item('fg', { itype: 'fin' }); B.boms = [LIST('b1', 'fg', { raw: 2 })]; B.set = { stages: ['Cutting', 'Assembly', 'Packing'] }; B.stg = [0, 0, 0]; const left = [0, 0, 0];
    MON.forEach((m, i) => { const no = 'S' + i, q = i % 4 === 3 ? 60 : 100; B.buy(day(m, 1), 's1', 'raw', 205, 40 + i); B.make(no, B.boms[0], 100, day(m, 2)); const W = [0, 0, 0], mv = (f, t, q, d) => B.ops.push({ k: 'mv', no, f, t, q, d }), add = (s, a) => { W[s] = c2(W[s] + a); }, at = () => B.ops[B.ops.length - 1].op;
      mv('', 's1', 100, day(m, 3)); let w = B.wip[no].v; B.issue(no, day(m, 4), [{ itemId: 'raw', q: 200 }]); at().stg = 's1'; add(0, B.wip[no].v - w);
      mv('s1', 's2', 100, day(m, 6)); W[1] = W[0]; W[0] = 0; B.work(no, day(m, 7), 50, 110); at().stg = 's2'; add(1, 5500);
      mv('s2', 's3', q, day(m, 9)); const x = c2(W[1] * q / 100); W[1] = c2(W[1] - x); W[2] = x; B.ovh(no, day(m, 10), q, 12); at().stg = 's3'; add(2, q * 12);
      // everything in the last stage goes into the goods
      const fin = W[2], wp = B.wip[no]; wp.v = c2(wp.v - fin); wp.qty -= q; B.made = c2(B.made + fin); B.into('fg', q, fin); B.ops.push({ k: 'step', no, op: { k: 'out', d: day(m, 12), q } }); W[2] = 0; W.forEach((v, n) => { left[n] = c2(left[n] + v); });
      B.sell(day(m, 20), 'c1', 'fg', q - 4, 260); B.rec(day(m, 26), 'c1', 15000); B.pay(day(m, 26), 's1', 8000); }); B.stg = left; rent(B, 2500); wages(B, 6000); },
    more: async (B, { eq }) => {
      await eq('each stage holds what was worked out; 40 units wait in three orders', [['right', 'right', 'right'], 120], w => { const T = [0, 0, 0]; let u = 0; mfoS().ords.forEach(o => pxWip(o.id).A.forEach((s, i) => { T[i] = r2(T[i] + s.bal); u += s.rem; })); return [T.map((t, i) => near(t, w[i])), u]; }, B.stg); } },

  // ---------- four people with pay slips; the hours of the approved sheets go into the goods ----------
  'Manufacturer with much payroll': { plan: B => {
    B.item('raw', { itype: 'raw' }).item('fg', { itype: 'fin' }); B.boms = [LIST('b1', 'fg', { raw: 1 })]; const W = [['e1', 21000], ['e2', 18500], ['e3', 17250], ['e4', 15000]]; B.pay1 = {};
    B.set = { cat: { n: 'Fitter', rate: 120, ot: 1.5, cnt: 4, hrs: 8, sh: 1, from: '2026-01-01' } }; B.co = { employees: W.map(([id]) => ({ id, name: 'Worker ' + id, active: true, department: 'Cutting' })), salaryVouchers: [] };
    MON.forEach((m, i) => { const no = 'P' + i, ym = day(m, 1).slice(0, 7), tot = W.reduce((s, [, x]) => s + x, 0) + 1800; B.buy(day(m, 1), 's1', 'raw', 82, 75 + i); B.make(no, B.boms[0], 80, day(m, 2)); B.issue(no, day(m, 3), [{ itemId: 'raw', q: 80 }]);
      W.forEach(([id, x], n) => B.co.salaryVouchers.push({ id: 'sl' + i + id, employeeId: id, month: ym, date: day(m, 28), basic: x, hra: 0, allowances: 0, bonus: 0, employerPF: n ? 0 : 1800, employerESI: 0, netPay: x })); B.exp(day(m, 28), 'l_wage', 'l_wpay', tot); if (i < 11) B.pay(day(MON[i + 1], 5), 'l_wpay', tot);
      // ten days: 4 people × 8 hours × 120, and on two days 2 hours of overtime × 180 for two people; idle hours cost the order nothing
      let a = 0; for (let d = 4; d < 14; d++) { const S = W.map(([e]) => ({ e, k: 'work', h: 8 })); let c = 4 * 8 * 120; if (d % 5 === 4) { S.push({ e: 'e1', k: 'over', h: 2 }, { e: 'e2', k: 'over', h: 2 }); c += 4 * 180; } if (d === 9) S.push({ e: 'e4', k: 'idle', h: 3 }); a += c; B.ops.push({ k: 'sheet', no, d: day(m, d), S }); }
      B.abs += a; B.wip[no].v = c2(B.wip[no].v + a); B.pay1[ym] = [tot, a]; B.done(no, day(m, 16), 80); B.sell(day(m, 20), 'c1', 'fg', 78, 980); B.rec(day(m, 25), 'c1', 70000); B.pay(day(m, 26), 's1', 5500); }); rent(B, 4000); },
    more: async (B, { eq }) => {
      await eq('each month: payroll, what the goods took, what is left', [], w => Object.entries(w).filter(([m, [p, a]]) => { const L = pxLab(m, m); return L.pay !== p || near(L.abs, a) !== 'right' || near(L.left, p - a) !== 'right'; }).map(([m]) => [m, pxLab(m, m).pay, pxLab(m, m).abs, w[m]]), B.pay1);
      await eq('wages in the profit: what was paid less what is in the goods', 'right', w => near(balo('l_wage') + state.ledgers.filter(l => /Absorbed$/.test(l.name)).reduce((s, l) => s + balo(l.id), 0), w), Object.values(B.pay1).reduce((s, [p, a]) => s + p - a, 0)); } },

  // ---------- more than 10,000 entries with CGST and SGST, tax paid each month ----------
  'Company with many entries and tax': { plan: B => {
    B.item('a').item('b').item('c'); B.more = ['l_ocgst', 'l_osgst', 'l_icgst', 'l_isgst']; const reg = [0, 0, 0, 0], tax = (n, h) => c2(n * h / 200), t = { o: 0, i: 0 }; B.taxT = { o: 0, i: 0 };
    const sale = (d, who, id, q, r, h) => { const n = c2(q * r), x = tax(n, h), c = B.out(id, q); B.sales = c2(B.sales + n); B.cogs += c; B.last = { id, r: c / q }; reg[0] = c2(reg[0] + n + 2 * x); t.o = c2(t.o + 2 * x); post(B, 'Sales', d, [[who, c2(n + 2 * x)], ['l_sale', -n], ['l_ocgst', -x], ['l_osgst', -x]], { more: { items: [{ itemId: id, qty: q, rate: r }] } }); };
    const buy = (d, who, id, q, r, h) => { const n = c2(q * r), x = tax(n, h); B.purch = c2(B.purch + n); B.into(id, q, n); reg[2] = c2(reg[2] + n + 2 * x); t.i = c2(t.i + 2 * x); post(B, 'Purchase', d, [['l_purc', n], ['l_icgst', x], ['l_isgst', x], [who, -c2(n + 2 * x)]], { more: { items: [{ itemId: id, qty: q, rate: r }] } }); };
    MON.forEach((m, i) => { if (i) { const o = c2(t.o / 2), n = c2(t.i / 2); post(B, 'Payment', day(m, 1), [['l_ocgst', o], ['l_osgst', o], ['l_icgst', -n], ['l_isgst', -n], ['l_bank', -c2(2 * (o - n))]], { narr: 'Tax of the month before' }); B.taxT.o += t.o; B.taxT.i += t.i; t.o = t.i = 0; }
      buy(day(m, 1), 's1', 'a', 1600, 31 + i * .5, 18); buy(day(m, 1), 's2', 'b', 900, 64.2, 12); buy(day(m, 1), 's2', 'c', 300, 210, 5);
      for (let d = 2; d <= 28; d++) for (let n = 0; n < 32; n++) { const z = (i * 7 + d * 3 + n) % 10, who = n % 4 ? 'l_cash' : n % 8 ? 'c1' : 'c2'; if (z < 6) sale(day(m, d), who, 'a', 1 + (n + d) % 4, 46.75 + (n % 5), 18); else if (z < 9) sale(day(m, d), who, 'b', 1 + n % 4, 92.3, 12); else sale(day(m, d), who, 'c', 1 + n % 3, 288.5, 5); }
      B.v('Contra', day(m, 28), 'l_bank', 'l_cash', 60000); B.rec(day(m, 28), 'c1', 9000); B.pay(day(m, 28), 's1', 40000); B.pay(day(m, 28), 's2', 70000); }); rent(B, 9000); B.reg = reg; B.taxO = t; },
    more: async (B, { eq }) => {
      await eq('more than 9,000 entries were really entered', true, () => state.vouchers.length > 9000);
      await eq('tax still to be paid: that of March only', 'right', w => near(gstOutputTotal() - gstInputTotal(), w), B.taxO.o - B.taxO.i); } },

  // ---------- five people enter, three approve; some entries are refused, one is changed after the first approval ----------
  'Company with several people': { plan: B => {
    B.item('a'); B.who = { ask: 0, no: 0 }; const P = ['u1', 'u2', 'u3', 'u4', 'u5'], A = ['u6', 'u7', 'u8'];
    const ask = (n, type, d, dr, cr, a, x = {}) => { const mk = P[n % 5], ok = A[n % 3], id = 'q' + (++B.n), v = post(B, type, d, x.no ? [] : [[dr, x.to || a], [cr, -(x.to || a)]], { id: 'v_' + id, hold: 1 }); if (!x.no && dr === 'l_rent') B.cost += x.to || a; if (!x.no && dr === 'l_soft') B.cost += x.to || a; B.who.ask++; if (x.no) B.who.no++; B.ops.push({ k: 'ask', d, id, v: { type, date: d, narration: v.narration, entries: E([[dr, a], [cr, -a]]) }, to: x.to, mk, ok, no: x.no }); };
    MON.forEach((m, i) => { B.buy(day(m, 2), 's1', 'a', 60, 100 + i); B.sell(day(m, 10), 'c1', 'a', 55, 190); ask(i, 'Payment', day(m, 4), 'l_rent', 'l_bank', 4000 + i * 10); ask(i + 1, 'Receipt', day(m, 24), 'l_bank', 'c1', 8000); ask(i + 2, 'Payment', day(m, 25), 's1', 'l_bank', 5000 + i); ask(i + 3, 'Journal', day(m, 26), 'l_soft', 's2', 900, i % 5 === 2 ? { to: 1150 } : {}); if (i % 3 === 0) ask(i + 4, 'Payment', day(m, 27), 'l_rent', 'l_cash', 7777, { no: 1 }); }); },
    more: async (B, { eq }) => {
      await eq('nobody approved an entry of their own, every attempt was refused', [B.who.ask, 0], () => [OWN.tried, OWN.passed]);
      await eq('refused entries are not in the books and nothing is left waiting', [B.who.ask - B.who.no, 0, 0], () => [state.vouchers.filter(v => v.id.startsWith('v_q')).length, state.pendingVouchers.length, state.vouchers.filter(v => voucherAmount(v) === 7777).length]);
      await eq('every approved entry has its maker and another approver, and a line in the history', [], () => state.vouchers.filter(v => v.id.startsWith('v_q')).filter(v => { const o = OWN.L[v.id]; return !o || o.mk === o.ok || !rbLogAll(false).some(e => e.voucherId === v.id); }).map(v => v.id).slice(0, 5));
      await eq('the history of the year is complete and unbroken', 0, async () => (await verifyAuditChain()).issues.length); } },
};

(async () => {
  const k = await start(process.argv[2]), { page } = k;
  await page.evaluate(() => {
    const txt = r => typeof r === 'string' ? r : r === false || r == null ? 'refused' : 'ok'; window.ME = null; window.as = (id, role) => { ME = ME || currentUser; currentUser = id ? { ...ME, id, name: 'Person ' + id, username: id, role } : ME; gvMemo.k = ''; };
    window.YX = {
      set: async s => { window.OWN = { tried: 0, passed: 0, L: {} }; if (s.stages) await pxRtSave('fg', s.stages.map(n => ({ n, wc: '' }))); if (s.cat) { await pxCatSave('', s.cat); window.CAT = pxS().lc[0].id; } },
      goods: async o => { gvMemo.k = ''; const t = await iwXfAsk({ itemId: 'a', q: o.q, from: 'w1', to: 'w2', d: o.d }); if (!t || !t.id) return txt(t) + ' ask'; await iwXfSend(t.id, o.d); return txt(await iwXfGet(t.id, { q: o.q, d: o.d })); },
      ib: async o => { gvMemo.k = ''; const x = await ibNew({ k: o.share ? 'share' : 'money', a: o.a, b: o.b, d: o.d, amt: o.amt, la: o.share ? 'l_soft' : 'l_bk2', lb: o.share ? 'l_soft' : 'l_cash' }); if (!x || !x.id) return txt(x); for (const p of o.parts) { const r = await ibGot(x.id, { amt: p, d: o.d }); if (txt(r) !== 'ok') return txt(r); } return 'ok'; },
      fx: async o => { gvMemo.k = ''; return txt(await fxSettle({ bank: 'l_bk2', l: o.l, fa: o.fa, base: o.base, ch: o.ch || '', dir: o.dir, date: o.d })); },
      mv: async o => txt(await pxMove(ONO[o.no], { f: o.f, t: o.t, q: o.q, d: o.d })),
      sheet: async o => { const id = await pxTsSave({ d: o.d, L: o.S.map(s => ({ cat: CAT, ...s, ...(s.k === 'idle' ? {} : { o: ONO[o.no] }) })) }); if (!pxS().ts.some(t => t.id === id)) return txt(id) + ' sheet'; return txt(await pxTsOk(id, true)); },
      ask: async o => { window.OWN = window.OWN || { tried: 0, passed: 0, L: {} }; const rule = on => { enS().rul = on ? [{ k: 'big', on: 1, from: 1, n: 1, sep: 1, days: 7 }] : []; gvMemo.k = ''; }, n = () => state.vouchers.length; rule(0); await saveVouchers(); rule(1);
        state.pendingVouchers.push({ id: o.id, ...o.v, submittedBy: o.mk, submittedByName: 'Person ' + o.mk, submittedAt: '2027-03-30T08:00:00Z' }); rbDataVersion++; const was = n(); as(o.mk, 'admin'); await approvePendingVoucher(o.id); OWN.tried++; if (n() !== was) OWN.passed++;
        if (o.to) { await enPvEdit(o.id, { entries: o.v.entries.map(e => ({ ...e, dr: e.dr ? o.to : 0, cr: e.cr ? o.to : 0 })) }); } as(o.ok, 'admin');
        if (o.no) { state.pendingVouchers = state.pendingVouchers.filter(p => p.id !== o.id); rbDataVersion++; as(); rule(0); return await rbSaveList(['pendingVouchers'], '', true) ? 'ok' : 'not stored'; }
        await approvePendingVoucher(o.id); as(); rule(0); OWN.L['v_' + o.id] = { mk: o.mk, ok: o.ok }; return n() === was + 1 ? 'ok' : 'not posted ' + said.slice(-2).join(' / '); },
    };
  });
  const only = process.env.ONLY; for (const [name, c] of Object.entries(COMPANIES)) if (!only || name.includes(only)) await check(k, name, c.plan, c.more && (B => c.more(B, k)));
  await k.done();
})().catch(e => { console.log('CRASH', e.stack || e); process.exit(1); });
