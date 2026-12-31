// Sample data for the pages about other currencies and branches. Runs in the page after h172-seed.
module.exports = async () => {
  const D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, led = state.ledgers.filter(l => aiIsMoney(l) && !l.currency).map(l => l.id);
  state.ledgers.push({ id: 'x_us', name: 'Harbor Foods Inc', group: 'sundeb', opening: 0, currency: 'usd' }, { id: 'x_bk', name: 'Dollar Account', group: 'bank', opening: 0, currency: 'usd' }); await saveLedgers();
  state.costCategories.push({ id: 'cat', name: 'Branch' }); state.costCenters.push({ id: 'cA', name: 'Chennai', categoryId: 'cat' }, { id: 'cB', name: 'Madurai', categoryId: 'cat' }); await rbSaveList(['costCategories', 'costCenters']);
  const inv = (d, no, usd, rate) => JV(d, 'x_us', 'l_sale', usd * rate, { type: 'Sales', id: 'i' + no, invNo: no, currency: 'usd', fxRate: rate, foreignAmount: usd, narration: 'Invoice ' + no });
  state.vouchers.push(inv(D(10, 1), 'US-1', 1000, 83), inv(D(10, 20), 'US-2', 700, 83.5)); await saveVouchers();
  await fxRateAdd({ cur: 'usd', r: 84, d: D(12, 20), src: 'cb' }); await fxSettle({ bank: 'x_bk', l: 'x_us', fa: 400, rate: 84, dir: 'in', date: D(12, 20) });
  acxS().open.x_bk = { at: '1', L: [[D(12, 20), 'WIRE HARBOR FOODS INC', 400, 400], [D(12, 21), 'HARBOR FOODS INC INV US-2', 700, 1100]].map(q => acxPack({ date: q[0], desc: q[1], side: 'in', amount: q[2], ref: '', balance: q[3] })) };
  const go = v => ibNew({ k: 'money', a: 'cA', b: 'cB', d: D(12, 10), amt: 50000, la: led[0], lb: led[1] || led[0], ...v }), a = await go({ doc: 'BT-1' }); await ibGot(a.id, { amt: 50000, d: D(12, 11) });
  const b = await go({ amt: 20000, doc: 'BT-2', d: D(12, 15) }); await ibGot(b.id, { amt: 19900, d: D(12, 16), last: 1 }); await go({ amt: 7000, doc: 'BT-3', a: 'cB', b: 'cA' }); await gvSave(); gvMemo.k = '';
};
