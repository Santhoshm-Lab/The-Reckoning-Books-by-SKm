// h178: many entries at once. Rows become vouchers by one set of rules; expected amounts were worked out by hand.
// With XLSX_LIB=<xlsx.full.min.js> a real Excel file is read as well; without it the page has to say that it cannot.
// Usage: node test/verify_h178_grid.js [path-to-index.html]
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2], { viewport: { width: 1440, height: 900 } }), { page: p, eq, ok, done } = k;
  await p.evaluate(async () => {
    window.world = async co => { await shop([], [], { led: [{ id: 'l_kav', name: 'Kaveri Stores', group: 'sundeb', opening: 0, gstin: '33AABCK1234M1Z5', state: 'Tamil Nadu' }, { id: 'l_mum', name: 'Mumbai Traders', group: 'sundeb', opening: 0, gstin: '27AABCM1234M1Z5', state: 'Maharashtra' }, { id: 'l_nost', name: 'No State Shop', group: 'sundeb', opening: 0 }], co: { state: 'Tamil Nadu', gstin: '33AABCT1234M1Z5', ...co } }); goToTab('dashboard'); };
    window.rows = t => { lwG.R = []; lwG.done = null; lwG.step = ''; while (lwG.R.length < 30) lwG.R.push({}); lwG.at = lwG.to = [0, 0]; lwGDraw(); lwPasteIn(t.map(r => r.join('\t')).join('\n')); };
    window.res = () => lwG.G.map(g => g.e.length ? g.e.map(x => x.c) : g.v.entries.map(e => [e.ledgerId, e.dr, e.cr]));
    window.nm = id => ledgerOf(id).name; window.count = () => state.vouchers.length;
    await world();
  });
  const S = await p.evaluate(() => nm('l_sale')), B = await p.evaluate(() => nm('l_bank') || ''), P = await p.evaluate(() => nm('l_purc'));
  ok(S && B && P, 'the company has a sales, a bank and a purchase ledger');
  await p.evaluate(() => lwGrid());
  const R = (...a) => [a];
  // columns: no, date, type, ref, party, ledger, dr, cr, tax, cc, text
  await eq('one row with a customer in the same state: CGST and SGST, and the customer takes the whole', [[['l_sale', 0, 1000.1], ['l_ocgst', 0, 90.01], ['l_osgst', 0, 90.01], ['l_kav', 1180.12, 0]]], x => { rows(x); return res(); }, R('1', '2026-12-20', 'Sales', 'S-1', 'Kaveri Stores', S, '', '1000.10', '18'));
  await eq('a customer in another state: IGST', [[['l_sale', 0, 1000], ['l_oigst', 0, 180], ['l_mum', 1180, 0]]], x => { rows(x); return res(); }, R('1', '2026-12-20', 'Sales', 'S-1', 'Mumbai Traders', S, '', '1000', '18'));
  await eq('a customer without a state: the app asks and does not guess', [['tax']], x => { rows(x); return res(); }, R('1', '2026-12-20', 'Sales', 'S-1', 'No State Shop', S, '', '1000', '18'));
  await eq('... and takes what the person writes', [[['l_sale', 0, 1000], ['l_oigst', 0, 50], ['l_nost', 1050, 0]]], x => { rows(x); return res(); }, R('1', '2026-12-20', 'Sales', 'S-1', 'No State Shop', S, '', '1000', '5 I'));
  await eq('a rate that does not exist in GST is refused', [['tax']], x => { rows(x); return res(); }, R('1', '2026-12-20', 'Sales', '', 'Kaveri Stores', S, '', '1000', '17'));
  for (const [t, v] of [['a formula', '=1+1'], ['a minus', '-50'], ['a plus sign', '+50'], ['words', 'abc'], ['a command', '@SUM(A1)']]) await eq(`${t} in an amount is not worked out and not taken`, true, x => { rows(x); return lwG.G[0].e.some(y => y.c === 'dr'); }, R('1', '2026-12-20', 'Payment', '', '', S, v, ''));
  await eq('an amount with commas and a rupee sign is read', 123456.78, x => { rows(x); return lwG.G[0].dr; }, [['1', '2026-12-20', 'Payment', '', '', P, '₹1,23,456.78', ''], ['1', '', '', '', '', B, '', '1,23,456.78']]);
  await eq('ten lines of 0.10 are exactly 1.00', [1, 1, 0], x => { rows(x); const g = lwG.G[0]; return [g.dr, g.cr, g.e.length]; }, [...Array.from({ length: 10 }, (_, i) => ['1', i ? '' : '2026-12-20', i ? '' : 'Journal', '', '', P, '0.10', '']), ['1', '', '', '', '', B, '', '1']]);
  await eq('two sides that differ by one paisa are refused', [['dr']], x => { rows(x); return res(); }, [['1', '2026-12-20', 'Journal', '', '', P, '100.00', ''], ['1', '', '', '', '', B, '', '100.01']]);
  await eq('one side alone is refused', [['ledger']], x => { rows(x); return res(); }, R('1', '2026-12-20', 'Journal', '', '', P, '100', ''));
  await eq('debit and credit in one row are refused', true, x => { rows(x); return lwG.G[0].e.some(y => y.c === 'cr'); }, R('1', '2026-12-20', 'Journal', '', '', P, '100', '100'));
  await eq('a ledger that does not exist is refused', [['ledger', 'ledger']], x => { rows(x); return lwG.G.map(g => g.e.map(y => y.c).slice(0, 2)); }, [['1', '2026-12-20', 'Journal', '', '', 'Nobody', '100', ''], ['1', '', '', '', '', 'Nowhere', '', '100']]);
  await eq('a date that does not exist is refused', true, x => { rows(x); return lwG.G[0].e.some(y => y.c === 'date'); }, [['1', '2026-02-30', 'Journal', '', '', P, '100', ''], ['1', '', '', '', '', B, '', '100']]);
  await eq('20/12/2026 is the twentieth of December', '2026-12-20', x => { rows(x); return lwG.G[0].v.date; }, [['1', '20/12/2026', 'Journal', '', '', P, '100', ''], ['1', '', '', '', '', B, '', '100']]);
  await eq('a date in locked books is refused', true, x => { currentCompany.lockDate = '2026-11-30'; rows(x); const r = lwG.G[0].e.length > 0; currentCompany.lockDate = ''; return r; }, [['1', '2026-11-15', 'Journal', '', '', P, '100', ''], ['1', '', '', '', '', B, '', '100']]);
  await eq('the same entry twice in the grid is shown', true, x => { rows(x); return lwG.G[1].w.length > 0; }, [['1', '2026-12-20', 'Sales', 'S-9', 'Kaveri Stores', S, '', '100', ''], ['2', '2026-12-20', 'Sales', 'S-9', 'Kaveri Stores', S, '', '100', '']]);
  await eq('rows with the same number are one entry, also when they do not stand together', [2, 2, 2], x => { rows(x); return [lwG.G.length, ...lwG.G.map(g => g.I.length)]; }, [['1', '2026-12-20', 'Journal', '', '', P, '10', ''], ['2', '2026-12-20', 'Journal', '', '', P, '20', ''], ['1', '', '', '', '', B, '', '10'], ['2', '', '', '', '', B, '', '20']]);

  // the grid itself
  await eq('undo and redo', ['10', undefined, '10'], x => { rows(x); const a = lwG.R[0].dr; LWG.undo(); const b = lwG.R[0].dr; LWG.redo(); return [a, b, lwG.R[0].dr].map(v => v === undefined ? null : v); }, R('1', '2026-12-20', 'Journal', '', '', P, '10', ''));
  await eq('fill down', ['2026-12-20', '2026-12-20', '2026-12-20'], x => { rows(x); lwG.at = [0, 1]; lwG.to = [2, 1]; LWG.down(); return lwG.R.slice(0, 3).map(r => r.date); }, R('1', '2026-12-20', 'Journal', '', '', P, '10', ''));
  await eq('a cell that starts with = is copied as text a spreadsheet does not run', true, x => { rows(x); lwG.at = lwG.to = [0, 10]; return /^'/.test(lwCopy()); }, R('1', '2026-12-20', 'Journal', '', '', P, '10', '', '', '', '=HYPERLINK("x")'));
  await eq('chosen amounts are added up', true, x => { rows(x); lwG.at = [0, 6]; lwG.to = [1, 6]; lwGRows(); return /30\.50/.test(document.getElementById('lwSt').textContent); }, [['1', '2026-12-20', 'Journal', '', '', P, '10.25', ''], ['2', '2026-12-20', 'Journal', '', '', P, '20.25', '']]);
  await p.evaluate(() => { rows([]); document.querySelectorAll('.toast').forEach(t => t.remove()); });
  await p.focus('#lwT'); await p.keyboard.type('7'); await p.keyboard.press('Tab'); await p.keyboard.type('2026-12-20'); await p.keyboard.press('Enter');
  await eq('typing, Tab and Enter work like a spreadsheet', ['7', '2026-12-20', 1, 1], () => [lwG.R[0].no, lwG.R[0].date, lwG.at[0], lwG.at[1]]);
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('Delete');
  await eq('Delete empties the cell', undefined, () => lwG.R[0].date);
  await p.keyboard.press('Control+z');
  await eq('Ctrl Z brings it back', '2026-12-20', () => lwG.R[0].date);

  // saving
  const good = [['1', '2026-12-20', 'Sales', 'S-10', 'Kaveri Stores', S, '', '1000', '18'], ['2', '2026-12-20', 'Payment', '', '', P, '500', ''], ['2', '', '', '', '', B, '', '500']], wrong = ['3', '2026-12-20', 'Journal', '', '', P, '10', ''];
  const save = () => p.evaluate(async () => { await LWG.look(); const b = document.querySelector('[data-lwg="save"]'); if (b.disabled) return 'closed'; await LWG.save(); return lwG.done && [lwG.done.n, lwG.done.wait, lwG.done.left, lwG.done.sum]; });
  await p.evaluate(x => { lwG.all = true; rows(x); }, [...good, wrong]);
  const n0 = await p.evaluate(() => count());
  await eq('all or none: with one mistake nothing can be saved', ['closed', n0], await save().then(async r => [r, await p.evaluate(() => count())]));
  await p.evaluate(() => { lwG.step = ''; lwG.all = false; lwGDraw(); });
  await eq('only the right ones: two are saved, one stays', [[2, 0, 1, 1680], n0 + 2], await save().then(async r => [r, await p.evaluate(() => count())]));
  await eq('the mistake is still in the grid', ['3', '10'], () => { const r = lwG.R.find(r => !lwBlank(r)); return [r.no, r.dr]; });
  await eq('both have the same batch number and a history line', [1, 2], () => { const v = state.vouchers.slice(-2); return [new Set(v.map(x => x.batch)).size, (state.voucherAuditLog || []).filter(a => a.action === 'create' && v.some(x => x.id === a.voucherId)).length]; });
  await eq('the books agree after saving', [0, 0], () => four().slice(2));
  await eq('the same rows stored a second time with the same number are not doubled', n0 + 2, async () => { const v = state.vouchers.slice(-2); await lwStore(v.map(x => ({ v: rbCopy(x), op: x.op })), {}); return count(); });
  await eq('taking the batch out again leaves the books as they were and a note in the history', [n0, 2], async () => { const pr = LWG.undoall(); await new Promise(r => setTimeout(r, 150)); const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Take out'); b.click(); await pr; return [count(), (state.voucherAuditLog || []).filter(a => a.action === 'delete').length]; });

  // a save that fails keeps the rows
  await eq('a save that fails keeps the rows and the books', [n0, 2, null], async x => { LWG.again(); lwG.all = true; rows(x); __fsDeny = () => true; LWG.look(); await LWG.save(); __fsDeny = null; return [count(), lwG.G.length, lwG.done]; }, good);

  // control totals
  await eq('a control total that does not fit stops the save', [true, true], () => { lwG.cT = '999'; lwG.step = ''; LWG.look(); const a = document.querySelector('[data-lwg="save"]').disabled; lwG.cT = '1680'; LWG.look(); return [a, !document.querySelector('[data-lwg="save"]').disabled]; });

  // files
  await p.evaluate(() => { lwG.cT = ''; lwG.step = ''; rows([]); });
  const csv = `Date,Voucher Type,Invoice No,Party Name,Ledger,Debit Amount,Credit Amount,GST %,Narration,Colour\n2026-12-18,Sales,F-1,Kaveri Stores,${S},,2000,18,"Goods, two boxes",red\n2026-12-18,Sales,F-2,Mumbai Traders,${S},,100,18,Goods,blue\n`;
  await p.setInputFiles('#lwFile', { name: 'entries.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) }); await p.waitForTimeout(500);
  await eq('a CSV file is read by the names of its columns', [[['l_sale', 0, 2000], ['l_ocgst', 0, 180], ['l_osgst', 0, 180], ['l_kav', 2360, 0]], [['l_sale', 0, 100], ['l_oigst', 0, 18], ['l_mum', 118, 0]]], () => res());
  await eq('the text with a comma is whole, and the unknown column is named', ['Bill no. F-1. Goods, two boxes', true], () => [lwG.G[0].v.narration, /Colour/.test(document.body.innerText)]);
  await p.evaluate(() => rows([]));
  if (process.env.XLSX_LIB) {
  await p.addScriptTag({ path: process.env.XLSX_LIB });
  const xl = await p.evaluate(s => { const w = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(w, XLSX.utils.aoa_to_sheet([['My list'], ['Date', 'Type', 'Customer', 'Ledger', 'Credit'], [new Date(Date.UTC(2026, 11, 18)), 'Sales', 'Kaveri Stores', s, 1234.5]], { cellDates: true }), 'A'); return XLSX.write(w, { type: 'base64', bookType: 'xlsx' }); }, S);
  await p.setInputFiles('#lwFile', { name: 'entries.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(xl, 'base64') }); await p.waitForTimeout(700);
  await eq('an Excel file with a title line above the heads is read, with its real date', ['2026-12-18', 1234.5], () => [lwG.G[0] && lwG.G[0].v.date, lwG.G[0] && lwG.G[0].dr]);
  } else {
  await p.setInputFiles('#lwFile', { name: 'e.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('PK') }); await p.waitForTimeout(500);
  await eq('without the Excel library the page says so and names CSV', [true, 0], () => [/Save the sheet as CSV/.test(document.body.innerText), lwG.R.filter(r => !lwBlank(r)).length]);
  }
  await p.evaluate(() => rows([]));
  await p.setInputFiles('#lwFile', { name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('a,b,c\n1,2,3\n') }); await p.waitForTimeout(400);
  await eq('a file with other heads changes nothing and says why', [0, true], () => [lwG.R.filter(r => !lwBlank(r)).length, /names of the columns/.test(document.body.innerText)]);
  await p.setInputFiles('#lwFile', { name: 'x.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from('PK\u0003\u0004broken') }); await p.waitForTimeout(500);
  await eq('a broken file changes nothing', 0, () => lwG.R.filter(r => !lwBlank(r)).length);

  // kept between visits, per company
  await eq('rows that were not saved are there again', '5', async x => { rows(x); xpShut(true); await new Promise(r => setTimeout(r, 200)); lwGrid(); return lwG.R[0].no; }, R('5', '2026-12-20', 'Journal', '', '', P, '10', ''));
  await p.evaluate(() => { rows([]); xpShut(true); });

  // approval: a user whose entries wait
  await p.evaluate(async () => { await world({ approvalSettings: { enabled: true, threshold: 1000, types: [] } }); });
  await eq('large entries of a user wait, small ones are saved', [[1, 1], 1, 1], async x => { const a = { ...currentUser }; window.keepMe = currentUser; currentUser = { ...a, role: 'user' }; const n = count(); let r; try { const L = x.map(t => { const m = lwMake([{ date: '2026-12-20', type: 'Sales', party: 'Kaveri Stores', ledger: t[0], cr: t[1] }]); return { ...m, op: lwOp() }; }); r = await lwStore(L, { batch: 'bt_1' }); } finally { currentUser = window.keepMe; } return [[r.n, r.wait], count() - n, state.pendingVouchers.length]; }, [[S, '900'], [S, '1000']]);
  await eq('an ordinary user cannot approve a batch', [0, 1], async () => { const n = count(); await lwBatOk('bt_1'); return [count() - n, state.pendingVouchers.length]; });
  await eq('a batch that waits is approved together by an administrator, each once', [2, 0, 2], async x => { currentUser = { ...currentUser, role: 'admin' }; const n = count(); await rbPendAdd([1, 2].map(i => ({ id: 'pv_b' + i, batch: 'bt_2', submittedBy: 'u_other', submittedByName: 'Other', submittedAt: 'x', ...lwMake([{ date: '2026-12-21', type: 'Sales', party: 'Kaveri Stores', ledger: x, cr: String(2000 + i), ref: 'Q' + i }]).v }))); const pr = lwBatOk('bt_2'); await new Promise(r => setTimeout(r, 150)); [...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Approve').at(-1).click(); await pr; const v = state.vouchers.slice(-2); return [count() - n, state.pendingVouchers.filter(q => q.batch === 'bt_2').length, v.filter(q => q.batch === 'bt_2' && /^Q/.test(q.ref)).length]; }, S);
  await eq('somebody who may only read cannot open the grid', null, async () => { const o = isReadOnlyMode; isReadOnlyMode = () => true; try { lwGrid(); return lwG; } finally { isReadOnlyMode = o; } });
  await done();
})();
