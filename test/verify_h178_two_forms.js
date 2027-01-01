// h178: two forms side by side. Neither side reads or writes what the other typed, and both store through the normal checks.
// Usage: node test/verify_h178_two_forms.js [path-to-index.html]
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2], { viewport: { width: 1440, height: 900 } }), { page: p, eq, done } = k;
  await p.evaluate(async () => {
    window.world = async co => { await shop([IT('a', { rate: 50, gstRate: 18, openingQty: 100, openingRate: 30 }), IT('b', { rate: 10 })], [PAY('2026-12-01', 'l_rent', 'l_bank', 700, { id: 'pay1' }), REC('2026-12-02', 'l_bank', 'l_cust', 900, { id: 'rec1' })], { led: [{ id: 'l_kav', name: 'Kaveri Stores', group: 'sundeb', opening: 0, gstin: '33AABCK1234M1Z5', state: 'Tamil Nadu' }, { id: 'l_mar', name: 'Maran Castings', group: 'sundcr', opening: 0, gstin: '33AABCM1234M1Z5', state: 'Tamil Nadu' }], co: { state: 'Tamil Nadu', gstin: '33AABCT1234M1Z5', ...co } }); goToTab('dashboard'); };
    window.nm = id => ledgerOf(id).name; window.count = () => state.vouchers.length; window.set = (i, o) => { Object.entries(o).forEach(([a, b]) => lwPSet(i, a, b)); lwPDraw(0); lwPDraw(1); };
    window.E = v => v.entries.map(e => [e.ledgerId, e.dr, e.cr]); window.open2 = (a, b) => { if (lwD) { lwD.P.forEach(x => { x.d = false; }); xpShut(true); } lwDuo(a, b); };
    window.wait = n => new Promise(r => setTimeout(r, n)); window.answer = async t => { await wait(120); const b = [...document.querySelectorAll('button')].filter(x => x.textContent.trim() === t).at(-1); if (b) b.click(); await wait(120); return !!b; };
    await world();
  });
  const [sale, purc, rent, bank] = await p.evaluate(() => ['l_sale', 'l_purc', 'l_rent', 'l_bank'].map(nm));
  await p.evaluate(() => open2(['v', { type: 'Purchase' }], ['v', { type: 'Sales' }]));
  // typed by hand in both, in turns
  await p.fill('#lwp0_party', 'Maran Castings'); await p.fill('#lwp1_party', 'Kaveri Stores'); await p.fill('#lwp0_ref', 'M-1'); await p.fill('#lwp1_ref', 'K-1');
  await p.fill('#lwp0_L0_ledger', purc); await p.fill('#lwp0_L0_dr', '1000'); await p.fill('#lwp1_L0_ledger', sale); await p.fill('#lwp1_L0_cr', '300.50'); await p.fill('#lwp0_L0_tax', '18'); await p.fill('#lwp1_L0_tax', '18'); await p.waitForTimeout(500);
  await eq('what is typed on one side never reaches the other', [['Purchase', 'Maran Castings', 'M-1', '1000'], ['Sales', 'Kaveri Stores', 'K-1', '300.50'], false], () => [...lwD.P.map(x => [x.f.type, x.f.party, x.f.ref, x.f.L[0].dr || x.f.L[0].cr]), lwD.P[0].f === lwD.P[1].f || lwD.P[0].f.L === lwD.P[1].f.L]);
  await eq('the two sides have their own number, so a repeated save is told apart', true, () => lwD.P[0].op !== lwD.P[1].op);
  await eq('the voucher screen was not touched', true, () => typeof voucherDraft === 'undefined' || JSON.stringify(voucherDraft).indexOf('Maran') < 0);
  const n0 = await p.evaluate(() => count());
  await eq('saving the left side stores one entry and leaves the right side as typed', [n0 + 1, [['l_purc', 1000, 0], ['l_icgst', 90, 0], ['l_isgst', 90, 0], ['l_mar', 0, 1180]], 'Kaveri Stores', '300.50'], async () => { await lwPSave(0); return [count(), E(state.vouchers.at(-1)), lwD.P[1].f.party, lwD.P[1].f.L[0].cr]; });
  await eq('the left side says so only after the save', true, () => lwD.P[0].say[0] === 'ok' && /1,180/.test(document.querySelector('#lwP0').innerText));
  await eq('two quick clicks store once', n0 + 2, async () => { const a = lwPSave(1), b = lwPSave(1); await Promise.all([a, b]); return count(); });
  await eq('300.50 with 18%: 27.05 and 27.05, together 354.60 is not 354.59', [['l_sale', 0, 300.5], ['l_ocgst', 0, 27.05], ['l_osgst', 0, 27.05], ['l_kav', 354.6, 0]], () => E(state.vouchers.at(-1)));
  await eq('the books agree', [0, 0], () => four().slice(2));
  // a failed save
  await eq('a save that is refused keeps what was typed, and the books', [n0 + 2, 'neg', '77'], async x => { set(0, { party: 'Maran Castings', L0_ledger: x, L0_dr: '77' }); __fsDeny = true; await lwPSave(0); __fsDeny = false; return [count(), lwD.P[0].say[0], lwD.P[0].f.L[0].dr]; }, purc);
  await eq('the next try stores it once', n0 + 3, async () => { await lwPSave(0); return count(); });
  // both in one write
  const fill = `open2(['v', { type: 'Payment' }], ['v', { type: 'Receipt' }]); set(0, { L0_ledger: nm('l_rent'), L0_dr: '40', L1_ledger: nm('l_bank'), L1_cr: '40' }); set(1, { L0_ledger: nm('l_bank'), L0_dr: '60', L1_ledger: nm('l_cust'), L1_cr: '60' });`;
  await eq('save both: two entries in one write', [2, 1], async f => { eval(f); const n = count(), w = __fsWrites.length; const T = new Set(); await lwBothSave(); __fsWrites.slice(w).forEach(x => { if (/voucher|companies/i.test(JSON.stringify(x).slice(0, 200))) T.add(1); }); return [count() - n, T.size]; }, fill);
  await eq('save both, refused: none of the two, both still typed', [0, '40', '60'], async f => { eval(f); const n = count(); __fsDeny = true; await lwBothSave(); __fsDeny = false; return [count() - n, lwD.P[0].f.L[0].dr, lwD.P[1].f.L[0].dr]; }, fill);
  await eq('save both is closed while one side is wrong', true, async f => { eval(f); set(1, { L1_cr: '61' }); return document.querySelector('[data-lwd="both"]').disabled; }, fill);
  // changing a stored entry
  await eq('a stored entry opens with its lines and is changed in place', [0, [['l_rent', 750, 0], ['l_bank', 0, 750]]], async () => { open2(['v', {}], ['acct', {}]); const n = count(); lwPOpen(0, 'pay1'); set(0, { L0_dr: '750', L1_cr: '750' }); await lwPSave(0); return [count() - n, E(state.vouchers.find(v => v.id === 'pay1'))]; });
  await eq('the change is in the history with before and after', true, () => (state.voucherAuditLog || []).some(a => a.voucherId === 'pay1' && a.action === 'update'));
  await eq('changed by somebody else in the meantime: it is not written over', [750, true, true], async () => { lwPOpen(0, 'pay1'); set(0, { L0_dr: '999', L1_cr: '999' }); const v = state.vouchers.find(x => x.id === 'pay1'); v.narration = 'changed elsewhere'; lwPDraw(0); const c = document.querySelector('#lwP0 [role=alert]'), dis = document.querySelector('#lwP0 [data-lwd="save"]').disabled; await lwPSave(0); return [v.entries[0].dr, !!c, dis]; });
  await eq('... and mine can be kept as a new entry', [1, 999], async () => { const n = count(); LWD.asnew('0'); await lwPSave(0); return [count() - n, state.vouchers.at(-1).entries[0].dr]; });
  await eq('deleted in the meantime: nothing comes back by itself', 'gone', () => { lwPOpen(0, 'rec1'); const k = state.vouchers; state.vouchers = k.filter(v => v.id !== 'rec1'); const r = lwPClash(lwD.P[0]); state.vouchers = k; return r; });
  await eq('one entry cannot be open on both sides', '', () => { open2(['v', {}], ['v', {}]); lwPOpen(0, 'pay1'); lwPOpen(1, 'pay1'); return lwD.P[1].id; });
  await eq('an entry in locked books does not open', '', () => { open2(['v', {}], ['v', {}]); currentCompany.lockDate = '2026-12-15'; lwPOpen(0, 'pay1'); currentCompany.lockDate = ''; return lwD.P[0].id; });
  // items
  await eq('a sale with items: 3 × 50 with 18%, stock goes from 100 to 97', [[['l_sale', 0, 150], ['l_ocgst', 0, 13.5], ['l_osgst', 0, 13.5], ['l_kav', 177, 0]], [{ itemId: 'a', qty: 3, rate: 50 }], 97], async () => { open2(['v', { type: 'Sales' }], ['acct', { fol: 1 }]); set(0, { party: 'Kaveri Stores', goods: true, gl: nm('l_sale'), I0_itemId: 'a', I0_qty: '3' }); await lwPSave(0); const v = state.vouchers.at(-1); return [E(v), v.items, stockValuation(state.items[0]).closing]; });
  // account beside
  await eq('the account beside follows the supplier and shows the balance with the entry', [true, true], x => { open2(['v', { type: 'Purchase' }], ['acct', { fol: 1 }]); set(0, { party: 'Maran Castings', L0_ledger: x, L0_dr: '100' }); const t = document.querySelector('#lwP1').innerText; return [/Maran Castings/.test(t) && /1,257\.00/.test(t), /1,357\.00/.test(t)]; }, purc);
  // bank
  await eq('bank: matches are saved, and the difference goes to an entry beside', [1, 'Receipt', '50', true], async () => { open2(['bank', {}], ['v', { type: 'Journal' }]); lwD.P[0].f.b = 'l_bank'; lwPDraw(0); const c = document.querySelector('#lwP0 input[data-a="pay1"]'); const n = state.bankClears.length; c.click(); await LWD.ticks('0'); await LWD.fix('0|50'); const r = lwD.P[1].f; return [state.bankClears.length - n, r.type, r.L[1].dr, state.bankClears.some(x => x.voucherId === 'pay1')]; });
  // item and request
  await eq('item and purchase request: each is stored on its own', [7, 12, true], async () => { open2(['item', { id: 'a' }], ['req', {}]); set(0, { v_reorderLevel: '7' }); set(1, { L0_itemId: 'a', L0_q: '12' }); await LWD.item('0'); await LWD.req('1'); const q = spendData().requisitions.at(-1); return [state.items[0].reorderLevel, +(q.lines || q.items || [])[0].qty, stockValuation(state.items[0]).closing === 97]; });
  // kept
  await eq('what was not saved is there again after closing', ['Kaveri Stores', '5'], async x => { open2(['v', { type: 'Sales' }], ['acct', {}]); set(0, { party: 'Kaveri Stores', L0_ledger: x, L0_cr: '5' }); xpShut(true); await wait(150); lwDuo(); return [lwD.P[0].f.party, lwD.P[0].f.L[0].cr]; }, sale);
  await eq('another company does not see it', true, async () => { const k = lwDKey(); xpShut(true); const c = currentCompany.id; currentCompany.id = 'co_other'; const o = lwDKey(); currentCompany.id = c; return k !== o; });
  // approval
  await eq('above the limit a user hands it in, the books do not change', [0, 1], async x => { await world({ approvalSettings: { enabled: true, threshold: 1000, types: [] } }); localStorage.clear(); lwDuo(['v', { type: 'Purchase' }], ['acct', {}]); set(0, { party: 'Maran Castings', L0_ledger: x, L0_dr: '5000' }); const n = count(); await lwPSave(0); return [count() - n, state.pendingVouchers.length]; }, purc);
  await p.setViewportSize({ width: 390, height: 844 });
  await eq('on a phone the two forms do not open', null, () => { xpShut(true); lwD = null; lwDuo(); return lwD; });
  await done();
})();
