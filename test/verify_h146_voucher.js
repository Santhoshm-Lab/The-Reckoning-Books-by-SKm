// Voucher entry: three decimals, rounding of tax, a voucher of 0.00, approval of changed vouchers, the suggested amount, the cursor after a new ledger.
const { kit } = require('./h145-kit');
(async () => {
  const { page, eq, done } = await kit(process.argv[2]);
  await page.evaluate(() => {
    window.t_set = (s, v) => { const e = document.querySelector(s); if (!e) throw new Error('no ' + s); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); };
    window.t_bill = (type, party, rows, rate, sup) => { vform = null; view = 'voucher'; modal = null; render(); document.querySelector(`#mainContent button[data-vtype="${type}"]`).click(); vform.gst.items = rows.map(([q, r]) => ({ itemId: '', name: 'Service', qty: q, rate: r, disc: 0 })); vform.gst.party = party; render(); t_set('#gstRate', String(rate)); if (sup) t_set('#gstSupply', sup); };
    window.t_ask = () => { const a = [...document.querySelectorAll('.rb-ask')].pop(); return a ? a.innerText.replace(/\s+/g, ' ').trim() : ''; };
    window.t_press = async () => { const f = () => JSON.stringify([state.vouchers, state.pendingVouchers]).length, n = f(), t0 = performance.now(); document.getElementById('saveVoucher').click(); while (performance.now() - t0 < 1000 && !t_ask() && f() === n) await wait(30); await wait(120); return t_ask(); };
    window.t_of = v => v.entries.map(e => [(ledgerOf(e.ledgerId) || {}).name, (e.dr || 0) - (e.cr || 0)]);
    window.J = (id, amt, x) => JV('2026-12-10', 'l_rent', 'l_bank', amt, { id, ...x });
    window.t_open = id => { openVoucherForEditing(id); render(); };
    window.t_amt = a => { vform.entries[0].dr = a; vform.entries[1].cr = a; renderTotalsOnly ? render() : render(); };
  });

  console.log('Currencies with three decimals');
  const off = (dp, a, b) => page.evaluate(async ([dp, a, b]) => { await fresh({ co: { decimalPlaces: dp, currencySymbol: dp === 3 ? 'KD' : '₹' } }); fill('Journal', a, { entries: [{ ledgerId: 'l_rent', dr: a, cr: 0, side: 'dr' }, { ledgerId: 'l_bank', dr: 0, cr: b, side: 'cr' }] }); const shown = voucherBlockingIssues().some(x => x.field === 'balance'); state.vouchers.push(J('x1', 1, { entries: [{ ledgerId: 'l_rent', dr: a, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: b }] })); let held = false; try { await saveVouchers(); } catch (e) { held = !!(e && e.rbSave); } return [shown, held || !(await db1()).vouchers.some(v => v.id === 'x1')]; }, [dp, a, b]);
  await eq('100.001 against 100.000 is refused in the form and before writing', [true, true], await off(3, 100.001, 100));
  await eq('100.001 against 100.001 is stored', [false, false], await off(3, 100.001, 100.001));
  await eq('two decimals: 100.001 against 100.000 is the same amount', [false, false], await off(2, 100.001, 100));
  await eq('two decimals: 100.01 against 100.00 is refused', [true, true], await off(2, 100.01, 100));

  console.log('A voucher of nothing');
  const zero = mode => page.evaluate(async mode => { await fresh(); fill(mode === 'single' ? 'Payment' : 'Journal', 0.004, mode === 'single' ? { mode: 'single', single: { ledgerA: 'l_bank', ledgerB: 'l_rent', amount: '0.004' }, tax: { enabled: false } } : {}); const block = voucherBlockingIssues().length > 0; const n = state.vouchers.length; await t_press(); return [block, state.vouchers.length - n]; }, mode);
  await eq('0.004 on both sides is refused', [true, 0], await zero('double'));
  await eq('0.004 in a simple payment is refused', [true, 0], await zero('single'));
  await eq('before writing: typed amounts that are 0.00 after rounding are refused', true, async () => { await fresh(); state.vouchers.push(J('x1', 0.004)); try { await saveVouchers(); } catch (e) { return !!(e && e.rbSave); } return !(await db1()).vouchers.some(v => v.id === 'x1'); });

  console.log('Tax is rounded once, and the total is the sum of the lines');
  const bill = (rows, rate, sup) => page.evaluate(async ([rows, rate, sup]) => { await fresh(); t_bill('Sales', 'l_cust', rows, rate, sup); const html = liveInvoicePreviewHTML() || '', d = document.createElement('div'); d.innerHTML = html; const text = d.textContent.replace(/\s+/g, ' '); await t_press(); const v = state.vouchers[state.vouchers.length - 1], L = v.entries.map(e => r2((e.dr || 0) - (e.cr || 0))); return { L, shown: L.every(x => text.includes(fmtN(Math.abs(x)))) }; }, [rows, rate, sup]);
  await eq('40 × 799.99 and 15 × 1,249.50 at 5% in the state', { L: [53279.2, -50742.1, -1268.55, -1268.55], shown: true }, await bill([[40, 799.99], [15, 1249.5]], 5, 'intra'));
  await eq('7 × 99.99 at 18% in the state', { L: [825.91, -699.93, -62.99, -62.99], shown: true }, await bill([[7, 99.99]], 18, 'intra'));
  await eq('7 × 99.99 at 18% to another state', { L: [825.92, -699.93, -125.99], shown: true }, await bill([[7, 99.99]], 18, 'inter'));
  await eq('1 × 1,000 at 18%', { L: [1180, -1000, -90, -90], shown: true }, await bill([[1, 1000]], 18, 'intra'));
  await eq('the quick sale and the repeating bill give the same tax', [[125.98, 825.91], [825.91, -699.93, -62.99, -62.99]], async () => { await fresh(); view = 'pos'; render(); pos.items = [{ itemId: '', name: 'Service', qty: 7, rate: 99.99, disc: 0 }]; pos.gstRate = 18; pos.supply = 'intra'; const t = posCartTotals(); return [[t.taxVal, t.total], entriesForRecurringSales({ items: pos.items, gstRate: 18, gstSupply: 'intra', partyLedgerId: 'l_cust', taxableLedger: 'l_sale' }).map(e => r2(e.dr - e.cr))]; });

  console.log('Approval of changed vouchers');
  const LIM = { approvalSettings: { enabled: true, threshold: 10000, types: [] } };
  const edit = (from, change, user) => page.evaluate(async ([from, change, user, LIM]) => {
    await fresh({ user, co: { ...LIM, vouchers: [J('v1', from)] } }); state.ledgers.push({ id: 'l_new', name: 'Another cost', group: 'iexp', opening: 0 }); t_open('v1');
    if (change.amt) { vform.entries[0].dr = change.amt; vform.entries[1].cr = change.amt; } if (change.led) vform.entries[0].ledgerId = change.led; if (change.text) vform.narration = change.text; render(); await t_press();
    const v = state.vouchers.find(x => x.id === 'v1'); return [v.entries[0].dr, v.entries[0].ledgerId, v.narration, state.pendingVouchers.length, state.pendingVouchers[0] ? state.pendingVouchers[0].entries[0].dr : 0]; }, [from, change, user || {}, LIM]);
  await eq('500 changed to 90,000 waits; the stored voucher stays as it is', [500, 'l_rent', 'Journal', 1, 90000], await edit(500, { amt: 90000 }));
  await eq('another ledger above the limit waits', [20000, 'l_rent', 'Journal', 1, 20000], await edit(20000, { led: 'l_new' }));
  await eq('a new text above the limit is stored', [20000, 'l_rent', 'New text', 0, 0], await edit(20000, { text: 'New text' }));
  await eq('a lower amount is stored', [12000, 'l_rent', 'Journal', 0, 0], await edit(20000, { amt: 12000 }));
  await eq('500 to 9,000 stays under the limit', [9000, 'l_rent', 'Journal', 0, 0], await edit(500, { amt: 9000 }));
  await eq('someone who approves is not asked', [90000, 'l_rent', 'Journal', 0, 0], await edit(500, { amt: 90000 }, { role: 'admin' }));
  await eq('the approver sees the old and the new amount, approves, and the voucher is changed once', [true, 1, 90000, '2026-12-10T08:00:00Z', 'Asha', 'update', 500, 0], async LIM => {
    await fresh({ co: { ...LIM, vouchers: [J('v1', 500)] } }); t_open('v1'); vform.entries[0].dr = 90000; vform.entries[1].cr = 90000; render(); await t_press(); const pv = state.pendingVouchers[0].id;
    currentUser = { ...currentUser, id: 'u9', name: 'Checker', role: 'admin' }; const d = document.createElement('div'); d.innerHTML = approvalsModal(); const said = /500\.00[^0-9]{1,12}90,000\.00/.test(d.textContent.replace(/\s+/g, ' '));
    await approvePendingVoucher(pv); await wait(100); const S = await db1(), v = S.vouchers.find(x => x.id === 'v1'), a = (S.voucherAuditLog || []).filter(x => x.voucherId === 'v1').pop() || {}; return [said, S.vouchers.length, v.entries[0].dr, v.createdAt, v.submittedByName, a.action, voucherAmount({ entries: (a.before || {}).entries || [] }), S.pendingVouchers.length]; }, LIM);
  await eq('a second change of the same voucher takes the place of the first one', [1, 95000], async LIM => { await fresh({ co: { ...LIM, vouchers: [J('v1', 500)] } }); for (const a of [90000, 95000]) { t_open('v1'); vform.entries[0].dr = a; vform.entries[1].cr = a; render(); await t_press(); } return [state.pendingVouchers.length, state.pendingVouchers[0].entries[0].dr]; }, LIM);
  await eq('the voucher was deleted meanwhile: the change can not be approved and nothing is posted', [0, 1, true], async LIM => { await fresh({ co: { ...LIM, vouchers: [J('v1', 500)] } }); t_open('v1'); vform.entries[0].dr = 90000; vform.entries[1].cr = 90000; render(); await t_press(); state.vouchers = []; await saveVouchers(); currentUser = { ...currentUser, role: 'admin' }; said.length = 0; await approvePendingVoucher(state.pendingVouchers[0].id); return [state.vouchers.length, state.pendingVouchers.length, said.some(x => /no longer/i.test(x))]; }, LIM);
  await eq('changing many vouchers at once leaves those above the limit alone', [1, 1], async LIM => { await fresh({ co: { ...LIM, vouchers: [J('v1', 500), J('v2', 50000)] } }); state.ledgers.push({ id: 'l_new', name: 'Another cost', group: 'iexp', opening: 0 }); bulkVoucherSelection = new Set(['v1', 'v2']); vxOv = { op: 'ledger', from: 'l_rent', to: 'l_new' }; const t = vxBulkTargets(); return [t.ok.length, t.skip.length]; }, LIM);
  await eq('an approved sale keeps its tax details', { t: 'std', em: 'Dubai' }, async () => { await fresh({ user: { role: 'admin' }, co: { pendingVouchers: [J('pv1', 700, { vat: { t: 'std', em: 'Dubai' }, submittedBy: 'u5', submittedByName: 'Mani' })] } }); await approvePendingVoucher('pv1'); return state.vouchers.find(v => v.id === 'v_pv1').vat || null; });

  console.log('The suggested amount and a new ledger');
  await eq('Tab takes the suggested amount, the next Tab goes on', ['1000', true, true], async () => { await fresh(); vform = { type: 'Payment', mode: 'single', date: '2026-12-20', narration: 'Entry old1', entries: [{ ledgerId: '', dr: 0, cr: 0, side: 'dr' }, { ledgerId: '', dr: 0, cr: 0, side: 'cr' }], single: { ledgerA: 'l_bank', ledgerB: 'l_rent', amount: '' }, tax: { enabled: false }, gst: { party: '', taxableLedger: '', amount: '', rate: 18, supply: 'intra', items: [] } }; view = 'voucher'; render(); updateAmountGhostSuggestion(); const i = document.getElementById('singleAmount'); i.focus(); const tab = () => { const e = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }); i.dispatchEvent(e); return !e.defaultPrevented; }; const a = tab(), v = i.value; let sel = false; try { sel = String(getSelection()) === v || i.selectionEnd - i.selectionStart === v.length; } catch (e) { sel = true; } updateAmountGhostSuggestion(); return [v, !a, tab()]; });
  await page.evaluate(async () => { updateAmountGhostSuggestion(); const i = document.getElementById('singleAmount'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); updateAmountGhostSuggestion(); i.focus(); });
  await page.keyboard.press('Tab'); const took = await page.evaluate(() => document.getElementById('singleAmount').value); await page.keyboard.type('6543');
  await eq('typing after the suggested amount replaces it (real keys)', ['1000', '6543'], async took => [took, document.getElementById('singleAmount').value.replace(/,/g, '')], took);
  await eq('after a new ledger the cursor is in the amount of that line', true, async () => { await fresh(); vform = null; view = 'voucher'; render(); document.querySelector('#mainContent button[data-vtype="Journal"]').click(); quickLedgerFocus = { type: 'entry', index: 0 }; modal = 'quickAddLedger'; render(); t_set('#quickLedgerName', 'Courier cost'); t_set('#quickLedgerGroup', 'iexp'); document.getElementById('quickAddLedgerSubmit').click(); await wait(500); const e = document.activeElement; return !!e && /e-(dr|cr|amt)/.test(e.className) && e.dataset.i === '0'; });
  await done();
})();
