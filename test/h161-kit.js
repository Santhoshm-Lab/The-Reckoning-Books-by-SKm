// Builders for the verify_h161_*.js files: bank lines, bills, orders and what the control centre makes of them. Every expected figure in those files was worked out by hand.
const { kit } = require('./h145-kit');
async function acc(file, o) {
  const k = await kit(file, o);
  await k.page.evaluate(() => {
    window.P = (id, name, c = 1, x) => ({ id, name, group: c ? 'sundeb' : 'sundcr', opening: 0, partyType: c ? 'customer' : 'supplier', ...x });
    window.EXTRA = () => [P('c1', 'Kaveri Stores'), P('c2', 'Meera Textiles'), P('s1', 'Ganga Supplies', 0), P('s2', 'Yamuna Papers', 0), { id: 'l_fee', name: 'Bank Charges', group: 'iexp', opening: 0 }, { id: 'l_int', name: 'Interest Received', group: 'dinc', opening: 0 }, { id: 'l_bk2', name: 'Second Bank', group: 'bank', opening: 0 }];
    let seq = 0; window.shopNo = 0;
    // a company with these vouchers
    window.put = async (V, x = {}) => { rbDataVersion++; acxUi = {}; const { led, ...co } = x; await fresh({ co: { vouchers: V, ledgers: [...LED(), ...EXTRA(), ...(led || [])], ...co } }); };
    window.line = (date, desc, amt, x) => ({ date, desc, side: amt < 0 ? 'out' : 'in', amount: Math.abs(amt), ref: '', balance: null, ask: [], drcr: amt < 0 ? 'dr' : 'cr', ...x });
    window.INV = (date, who, a, x) => JV(date, who, 'l_sale', a, { type: 'Sales', narration: 'Invoice', ...x }); window.BILL = (date, who, a, x) => JV(date, 'l_purc', who, a, { type: 'Purchase', narration: 'Bill', ...x });
    // what the matching says about these lines: answer, entries, next step
    window.look = (L, bank = 'l_bank', o) => acxMatch(bank, L, o).map(r => [r.cls, r.bs.map(b => b.voucherId).sort().join('+'), r.act]);
    window.keep = async (L, bank = 'l_bank') => { acxKeep(bank, L, acxStmtCheck(L)); await acxSave(); };
    window.yes = async (i, bank = 'l_bank') => { const R = acxLive(bank), r = R[i]; const h = await acxClear(bank, r.ls.map(n => R[n].l), r.bs.map(b => b.voucherId), 'match', acxWhy(r)); return !!h; };
    window.ticks = (bank = 'l_bank') => state.bankClears.filter(c => c.ledgerId === bank).map(c => c.voucherId).sort().join();
    window.openOf = id => Object.fromEntries(arpParty(ledgerOf(id), arpIsC(ledgerOf(id)) ? 'c' : 's').open.map(i => [i.vid, i.amt])); window.balOf = id => Math.abs(r2(ledgerBalance(id)));
    window.booksOk = () => { let s = 0; state.vouchers.forEach(v => v.entries.forEach(e => { s += Math.round((+e.dr || 0) * 100) - Math.round((+e.cr || 0) * 100); })); return s === 0; };
  }); return k;
}
module.exports = { acc };
