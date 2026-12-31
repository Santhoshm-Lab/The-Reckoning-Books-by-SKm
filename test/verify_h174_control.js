// h174 — control of the books: locked months on every way in, approvals by more than one person, one entry for one step,
// a history with reasons, the list of checks, recovery tests and small backup files. Figures were worked out by hand.
const { kit } = require('./h145-kit');
const D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
(async () => {
  const k = await kit(process.argv[2]), { page, eq } = k;
  await page.evaluate(() => {
    window.D = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; window.nV = () => state.vouchers.length; window.bal = id => r2(ledgerBalance(id));
    window.TRY = async f => { try { return await f(); } catch (e) { return e && e.rbSave ? 'refused' : 'error ' + e.message; } };
    window.add = v => TRY(async () => { state.vouchers.push(v); return await saveVouchers() ? 'saved' : 'no'; });
    window.ME = null; window.as = (id, role) => { ME = ME || currentUser; currentUser = id ? { ...ME, id, name: 'Person ' + id, username: id, role } : ME; gvMemo.k = ''; }; // another person at the same books
    window.rule = (k, x) => { const R = enS().rul.filter(r => r.k !== k); enS().rul = R.concat({ k, on: 1, from: 0, n: 1, sep: 1, days: 7, ...x }); }; window.last = () => enS().ap[enS().ap.length - 1];
    window.base = async () => { as(); await shop([IT('w', { openingQty: 100, openingRate: 10 })], [JV(D(4, 1), 'l_cash', 'l_cap', 50000), PAY(D(10, 10), 'l_rent', 'l_cash', 1000, { id: 'oct' }), PAY(D(12, 10), 'l_rent', 'l_cash', 2000, { id: 'dec' })]); gvMemo.k = ''; };
  });

  console.log('Months: open, review, soft lock, hard lock');
  await page.evaluate(() => base());
  await eq('nothing is locked in a company that never locked anything', ['open', '', false], () => [enPer('2026-10'), enShut(D(10, 10)), enAnyLock()]);
  await eq('a month in review can still be changed', ['review', 'saved'], async () => { await enPerSet('2026-11', 'review', ''); return [enPer('2026-11'), await add(PAY(D(11, 3), 'l_rent', 'l_cash', 100, { id: 'nov' }))]; });
  await eq('soft lock: the state is stored', 'soft', async () => { await enPerSet('2026-10', 'soft', 'October is done'); return enPer('2026-10'); });
  await eq('a new entry in the locked month is refused and not in the books', ['refused', 4], async () => [await add(PAY(D(10, 11), 'l_rent', 'l_cash', 5)), nV()]);
  await eq('changing the amount is refused and taken back', ['refused', 1000], async () => [await TRY(async () => { const v = state.vouchers.find(x => x.id === 'oct'); v.entries[0].dr = 9; v.entries[1].cr = 9; return saveVouchers(); }), state.vouchers.find(x => x.id === 'oct').entries[0].dr]);
  await eq('deleting is refused and taken back', ['refused', true], async () => [await TRY(async () => { state.vouchers = state.vouchers.filter(x => x.id !== 'oct'); return saveVouchers(); }), state.vouchers.some(x => x.id === 'oct')]);
  await eq('moving it to an open month is refused', ['refused', D(10, 10)], async () => [await TRY(async () => { state.vouchers.find(x => x.id === 'oct').date = D(12, 1); return saveVouchers(); }), state.vouchers.find(x => x.id === 'oct').date]);
  await eq('moving another entry into it is refused', ['refused', D(12, 10)], async () => [await TRY(async () => { state.vouchers.find(x => x.id === 'dec').date = D(10, 1); return saveVouchers(); }), state.vouchers.find(x => x.id === 'dec').date]);
  await eq('changing only the quantity of an item is refused', ['refused', 2], async () => { await enPerSet('2026-10', 'open', 'test'); await add(SELL(D(10, 20), 'w', 2, 50, { id: 'so' })); await enPerSet('2026-10', 'soft', 'x'); const r = await TRY(async () => { state.vouchers.find(x => x.id === 'so').items[0].qty = 3; return saveVouchers(); }); return [r, state.vouchers.find(x => x.id === 'so').items[0].qty]; });
  await eq('a mark on the entry that changes no figure is still possible', 'saved', async () => TRY(async () => { state.vouchers.find(x => x.id === 'oct').narration = 'Rent of October'; return await saveVouchers() ? 'saved' : 'no'; }));
  await eq('stock: a correction dated in the month is refused and gone', [false, 0], async () => { state.stockAdjustments.push({ id: 'a1', itemId: 'w', date: D(10, 5), qty: -1, reason: 'x' }); const r = await saveStockAdjustments().catch(() => false); return [!!r, state.stockAdjustments.length]; });
  await eq('stock: a correction in an open month works', 1, async () => { state.stockAdjustments.push({ id: 'a2', itemId: 'w', date: D(12, 5), qty: -1, reason: 'x' }); await saveStockAdjustments(); return state.stockAdjustments.length; });
  await eq('payroll: a changed salary of the month is taken back', [false, 500], async () => { await enPerSet('2026-10', 'open', 'test'); state.salaryVouchers = [{ id: 's1', employeeId: 'e', month: '2026-10', basic: 500, netPay: 500 }]; await rbSaveList(['salaryVouchers'], 'x'); await enPerSet('2026-10', 'soft', 'x'); state.salaryVouchers[0].basic = 900; const r = await rbSaveList(['salaryVouchers'], 'x', true); return [r, state.salaryVouchers[0].basic]; });
  await eq('payroll: marking the slip as sent is allowed', true, async () => { state.salaryVouchers[0].sent = 1; return rbSaveList(['salaryVouchers'], 'x', true); });
  await eq('bank matching: a tick dated in the month is refused', [false, 0], async () => { state.bankClears = [...(state.bankClears || []), { ledgerId: 'l_bank', voucherId: 'oct', clearedDate: D(10, 12) }]; const r = await rbSaveList(['bankClears'], 'x', true); return [r, state.bankClears.length]; });
  await eq('repeating entries: the occurrence is not posted', true, () => !!acxShut(D(10, 5)));
  await eq('the correction window needs a reason', true, async () => typeof await enWinOpen('2026-10', 2, '') === 'string');
  await eq('open for a correction: the entry can be changed', ['saved', 6], async () => { await enWinOpen('2026-10', 2, 'Late bill'); const r = await add(PAY(D(10, 11), 'l_rent', 'l_cash', 5, { id: 'late' })); return [r, nV()]; });
  await eq('after its hours the month is shut again by itself', ['refused', 6], async () => { enS().win.forEach(w => { w.until = '2026-12-23T08:00:00Z'; }); return [await add(PAY(D(10, 11), 'l_rent', 'l_cash', 6)), nV()]; });
  await eq('hard lock: no correction window', ['hard', true], async () => { await enPerSet('2026-10', 'hard', 'Audited'); return [enPer('2026-10'), typeof await enWinOpen('2026-10', 2, 'x') === 'string']; });
  await eq('opening a locked month needs a reason', [true, 'hard'], async () => [typeof await enPerSet('2026-10', 'open', '') === 'string', enPer('2026-10')]);
  await eq('somebody without the right cannot open it', [false, 'hard'], async () => { as('u9', 'user'); const r = await enPerSet('2026-10', 'open', 'please'); as(); return [r, enPer('2026-10')]; });
  await eq('the reason is in the list of the month', ['Audited', 'hard'], () => { const h = enPerRec('2026-10').h.slice(-1)[0]; return [h.why, h.to]; });
  await eq('the older month close is a soft lock', ['soft', 'open'], async () => { await base(); currentCompany.bookClose = { lockedThrough: '2026-04', history: [{ period: '2026-04', lockedAt: '2026-05-02T00:00:00Z' }] }; return [enPer('2026-04'), enPer('2026-05')]; });
  await eq('the lock date of the company is a hard lock', ['hard', true], async () => { currentCompany.lockDate = D(6, 30); const r = [enPer('2026-06'), !!enShut(D(6, 30))]; delete currentCompany.lockDate; return r; });

  console.log('Two people: nobody approves their own entry');
  await page.evaluate(() => base());
  await eq('no rule: an entry of any size is stored at once', 'saved', () => add(JV(D(12, 11), 'l_rent', 'l_cash', 40000, { id: 'free' })));
  await eq('rule from 10,000 with two others: the entry waits, the books are unchanged', ['refused', 4, 'wait', 2, 10000], async () => { rule('big', { from: 10000, n: 2 }); const r = await add(PAY(D(12, 12), 'l_rent', 'l_cash', 10000, { id: 'big1' })); await wait(80); return [r, nV(), last().st, last().need, last().amt]; });
  await eq('9,999.99 needs nobody', 'saved', () => add(PAY(D(12, 12), 'l_rent', 'l_cash', 9999.99, { id: 'small' })));
  await eq('the maker cannot approve', [true, 0], async () => [typeof await enApOk(last().id) === 'string', last().oks.length]);
  await eq('a person without the right cannot approve', [true, 0], async () => { as('u9', 'user'); const r = typeof await enApOk(last().id) === 'string'; as(); return [r, last().oks.length]; });
  await eq('first approval: still waiting', [1, 'wait'], async () => { as('u2', 'admin'); await enApOk(last().id); return [last().oks.length, last().st]; });
  await eq('the same person twice does not count', [true, 1], async () => [typeof await enApOk(last().id) === 'string', last().oks.length]);
  await eq('second person: approved', [2, 'ok'], async () => { as('u3', 'admin'); await enApOk(last().id); as(); return [last().oks.length, last().st]; });
  await eq('Test 3: 10,000 was approved, 20,000 is not: a new request', ['refused', 5, 2], async () => { const r = await add(PAY(D(12, 12), 'l_rent', 'l_cash', 20000, { id: 'big1' })); await wait(80); return [r, nV(), enS().ap.length]; });
  await eq('exactly what was approved goes through, once', ['saved', 6, 'used', 'big1'], async () => { const a = enS().ap[0], r = await add(PAY(D(12, 12), 'l_rent', 'l_cash', 10000, { id: 'big1' })); return [r, nV(), enAp(a.id).st, enAp(a.id).vid]; });
  await eq('the approval is used up: the same again waits', ['refused', 6], async () => { const r = await add(PAY(D(12, 12), 'l_rent', 'l_cash', 10000, { id: 'big2' })); await wait(80); return [r, nV()]; });
  await eq('making a stored entry larger needs an approval too', ['refused', 9999.99], async () => { const r = await TRY(async () => { const v = state.vouchers.find(x => x.id === 'small'); v.entries[0].dr = 15000; v.entries[1].cr = 15000; return saveVouchers(); }); await wait(80); return [r, state.vouchers.find(x => x.id === 'small').entries[0].dr]; });
  await eq('rejected with a reason', ['no', 'Too much'], async () => { as('u2', 'admin'); await enApNo(last().id, 'Too much'); as(); return [last().st, last().h.slice(-1)[0].why]; });
  await eq('too late: a request ends after its days', ['late', true], async () => { await add(PAY(D(12, 13), 'l_rent', 'l_cash', 30000, { id: 'x3' })); await wait(80); last().exp = '2026-12-01T00:00:00Z'; as('u2', 'admin'); const r = await enApOk(last().id); as(); return [last().st, typeof r === 'string']; });
  await eq('the database refuses at the moment of posting: no entry, the approval is still there', ['refused', 6, 'ok'], async () => { await add(PAY(D(12, 14), 'l_rent', 'l_cash', 31000, { id: 'x4' })); await wait(80); as('u2', 'admin'); await enApOk(last().id); as('u3', 'admin'); await enApOk(last().id); as(); const id = last().id; __fsDeny = true; const r = await add(PAY(D(12, 14), 'l_rent', 'l_cash', 31000, { id: 'x4' })); __fsDeny = false; return [r, nV(), enAp(id).st]; });

  console.log('For a while somebody else may approve');
  await eq('up to 12,000 for one week', [true, false], async () => { await base(); rule('big', { from: 10000 }); rule('jv', { from: 1e9 }); await add(PAY(D(12, 12), 'l_rent', 'l_cash', 11000, { id: 'd1' })); await wait(80); enS().dl.push({ id: 'z', to: 'u7', toN: 'Person u7', ks: ['big'], max: 12000, from: D(12, 20), until: D(12, 27), byN: 'Owner' }); as('u7', 'user'); const r = [enMayOk('big', 11000), enMayOk('big', 13000)]; await enApOk(last().id); as(); return r; });
  await eq('it is written whom the person stood in for', ['ok', 'z'], () => [last().st, last().oks[0].dl]);
  await eq('after the last day it is over', false, () => { enS().dl[0].until = D(12, 22); as('u7', 'user'); const r = enMayOk('big', 1); as(); return r; });

  console.log('The waiting list of entries');
  await eq('a bookkeeper’s entry waits; one approval is not enough when the rule says two', [1, 1, 3], async () => { await base(); rule('big', { from: 1000, n: 2 }); state.pendingVouchers = [{ id: 'p1', type: 'Payment', date: D(12, 15), narration: 'Rent', entries: [{ ledgerId: 'l_rent', dr: 5000, cr: 0 }, { ledgerId: 'l_cash', dr: 0, cr: 5000 }], submittedBy: 'u5', submittedByName: 'Person u5', submittedAt: '2026-12-22T10:00:00Z' }]; as('u2', 'admin'); await approvePendingVoucher('p1'); as(); return [state.pendingVouchers.length, state.pendingVouchers[0].oks.length, nV()]; });
  await eq('changed after the first approval: the approval is gone', [0, 2], async () => { as('u5', 'admin'); await enPvEdit('p1', { entries: [{ ledgerId: 'l_rent', dr: 6000, cr: 0 }, { ledgerId: 'l_cash', dr: 0, cr: 6000 }] }); as(); return [state.pendingVouchers[0].oks.length, state.pendingVouchers[0].v]; });
  await eq('two others approve: posted once with 6,000', [0, 4, 6000], async () => { as('u2', 'admin'); await approvePendingVoucher('p1'); as('u3', 'admin'); await approvePendingVoucher('p1'); as(); const v = state.vouchers.find(x => x.id === 'v_p1'); return [state.pendingVouchers.length, nV(), v ? voucherAmount(v) : 0]; });
  await eq('Test 2: the one who entered it cannot approve it', [1, 4], async () => { rule('big', { from: 1000, n: 1 }); state.pendingVouchers = [{ id: 'p2', type: 'Payment', date: D(12, 15), narration: 'Rent', entries: [{ ledgerId: 'l_rent', dr: 5000, cr: 0 }, { ledgerId: 'l_cash', dr: 0, cr: 5000 }], submittedBy: 'u2', submittedAt: '2026-12-22T10:00:00Z' }]; as('u2', 'admin'); await approvePendingVoucher('p2'); as(); return [state.pendingVouchers.length, nV()]; });
  await eq('in a locked month it cannot be approved', [1, 4], async () => { await enPerSet('2026-12', 'soft', 'x'); as('u3', 'admin'); await approvePendingVoucher('p2'); as(); const r = [state.pendingVouchers.length, nV()]; await enPerSet('2026-12', 'open', 'x'); return r; });

  console.log('Other sensitive steps');
  await eq('bank details of a supplier: the old number stays until somebody agrees', ['111', 'bank', 'wait'], async () => { await base(); Object.assign(ledgerOf('l_supp'), { bankAccountNumber: '111', bankIFSC: 'AAAA0000001' }); await saveLedgers(); rule('bank'); ledgerOf('l_supp').bankAccountNumber = '999'; await saveLedgers(); return [ledgerOf('l_supp').bankAccountNumber, last().k, last().st]; });
  await eq('after the approval the new number is in the books', ['999', 'used'], async () => { as('u2', 'admin'); await enApOk(last().id); as(); return [ledgerOf('l_supp').bankAccountNumber, last().st]; });
  await eq('another change of the same ledger is not held up', 'Net 30', async () => { ledgerOf('l_supp').terms = 'Net 30'; await saveLedgers(); return ledgerOf('l_supp').terms; });
  await eq('stock written off: it waits, then it is taken out once', [0, 'wo', 50, 1, 'used'], async () => { rule('wo'); state.stockAdjustments.push({ id: 'w1', itemId: 'w', date: D(12, 20), qty: -5, reason: 'Broken' }); await saveStockAdjustments().catch(() => 0); const n = state.stockAdjustments.length, a = last(), k = a.k, m = a.amt; as('u2', 'admin'); await enApOk(a.id); as(); return [n, k, m, state.stockAdjustments.filter(x => x.id === 'w1').length, enAp(a.id).st]; });
  await eq('opening a closed month needs the second person', ['hard', 'open'], async () => { rule('open'); await enPerSet('2026-09', 'hard', 'x'); await enPerSet('2026-09', 'open', 'Bill missing'); const s = enPer('2026-09'); as('u2', 'admin'); await enApOk(last().id); as(); return [s, enPer('2026-09')]; });
  await eq('alone in the company: a rule that needs somebody else is refused', [true, 0], async () => { await base(); return [typeof await enRulSave([{ k: 'big', on: 1, from: 1, n: 1, sep: 1 }], 'x') === 'string', enS().rul.filter(r => r.on).length]; });

  console.log('One step, one entry');
  await eq('Test 1: a payment of 5,000 sent twice is there once', ['posted', 'twin', 1, 92000], async () => { await base(); const v = () => ({ op: enVOp('pay', 'bill1'), date: D(12, 20), type: 'Payment', narration: 'Bill 1', entries: [{ ledgerId: 'l_supp', dr: 5000, cr: 0 }, { ledgerId: 'l_cash', dr: 0, cr: 5000 }] }); const a = await enPost(v()), b = await enPost(v()); return [a.st, b.st, state.vouchers.filter(x => x.op).length, bal('l_cash')]; });
  await eq('the same step under another number is refused', ['refused', 1], async () => { const r = await add(PAY(D(12, 20), 'l_supp', 'l_cash', 5000, { id: 'other', op: enVOp('pay', 'bill1') })); return [r, state.vouchers.filter(x => x.op).length]; });
  await eq('Test 24: the database refuses: failed, not posted, and the next try posts once', ['failed', 0, 'posted', 1], async () => { const v = () => ({ op: enVOp('pay', 'bill2'), date: D(12, 20), type: 'Payment', narration: 'Bill 2', entries: [{ ledgerId: 'l_supp', dr: 100, cr: 0 }, { ledgerId: 'l_cash', dr: 0, cr: 100 }] }); __fsDeny = true; const a = await enPost(v()); __fsDeny = false; const n = state.vouchers.filter(x => x.op === enVOp('pay', 'bill2')).length, b = await enPost(v()); return [a.st, n, b.st, state.vouchers.filter(x => x.op === enVOp('pay', 'bill2')).length]; });
  await eq('a locked month is refused, with the reason', ['refused', true], async () => { await enPerSet('2026-10', 'soft', 'x'); const a = await enPost({ op: 'z', date: D(10, 2), type: 'Payment', narration: '', entries: [{ ledgerId: 'l_supp', dr: 1, cr: 0 }, { ledgerId: 'l_cash', dr: 0, cr: 1 }] }); return [a.st, !!a.why]; });

  console.log('The history');
  await eq('every line says who, with which role, and what belongs together', [true, true, true], async () => { await base(); rbAuditSaved('create', 'h1'); await add(PAY(D(12, 21), 'l_rent', 'l_cash', 7, { id: 'h1' })); await wait(200); const e = rbLogAll(false).find(x => x.voucherId === 'h1'), m = enHm(e); return [!!e.by, 'r' in m, !!m.c]; });
  await eq('the reason is in the line of the month', 'Audited', async () => { await enPerSet('2026-08', 'hard', 'Audited'); await wait(200); return enHm(enHist({ act: 'period' })[0]).why; });
  await eq('the chain is complete', 0, async () => (await verifyAuditChain()).issues.length);
  await eq('a line that was changed later is noticed', true, async () => { const e = state.voucherAuditLog.find(x => x.voucherId === 'h1'), k = e.after; e.after = { ...k, total: 1 }; const n = (await verifyAuditChain()).issues.length; e.after = k; return n > 0; });
  await eq('search by amount, by person and by day', [1, true, 0], () => [enHist({ q: '7' }).filter(e => e.voucherId === 'h1').length, enHist({ who: currentUser.id }).length > 0, enHist({ to: '2020-01-01' }).length]);

  console.log('A second copy of the history');
  await eq('off at first: nothing is written beside the company', [undefined, 0], () => [enS().set.ev, SRV.q.size]);
  await eq('the database would let people change the lines: it stays off', [true, undefined], async () => [typeof await srvOn() === 'string', enS().set.ev]);

  console.log('The checks of the books');
  await eq('good books: nothing is wrong', [], async () => { await base(); return enCheckAll().filter(x => x.st === 'bad' || x.st === 'unk').map(x => [x.k, x.err, x.L[0]]); });
  await eq('an entry with unequal sides is found', 'bad', () => { state.vouchers[1].entries[0].dr += 3; rbDataVersion++; gvMemo.k = ''; const r = enCheckAll().find(x => x.k === 'bal').st; state.vouchers[1].entries[0].dr -= 3; rbDataVersion++; gvMemo.k = ''; return r; });
  await eq('a ledger that is gone is found', 'bad', () => { const e = state.vouchers[1].entries[0], k = e.ledgerId; e.ledgerId = 'l_gone'; rbDataVersion++; gvMemo.k = ''; const r = enCheckAll().find(x => x.k === 'led').st; e.ledgerId = k; rbDataVersion++; gvMemo.k = ''; return r; });
  await eq('stock below zero is found', 'bad', () => { state.stockAdjustments.push({ id: 'n', itemId: 'w', date: D(12, 1), qty: -101 }); rbDataVersion++; gvMemo.k = ''; const r = enCheckAll().find(x => x.k === 'neg').st; state.stockAdjustments.pop(); rbDataVersion++; gvMemo.k = ''; return r; });
  await eq('Test 21: an entry and its reversal cancel out; a wrong one is found', ['ok', 'bad'], async () => { await add(PAY(D(12, 22), 'l_rent', 'l_cash', 10, { id: 'r1' })); await add(PAY(D(12, 22), 'l_cash', 'l_rent', 10, { id: 'v_rev_r1' })); gvMemo.k = ''; const a = enCheckAll().find(x => x.k === 'rev').st, v = state.vouchers.find(x => x.id === 'v_rev_r1'); v.entries.forEach(e => { if (e.dr) e.dr = 9; if (e.cr) e.cr = 9; }); rbDataVersion++; gvMemo.k = ''; const b = enCheckAll().find(x => x.k === 'rev').st; v.entries.forEach(e => { if (e.dr) e.dr = 10; if (e.cr) e.cr = 10; }); rbDataVersion++; gvMemo.k = ''; return [a, b]; });
  await eq('the result is kept with the day and the person', [1, true], async () => { await enCheckRun(); const r = enS().ir[0]; return [enS().ir.length, !!r.by && r.ok > 5]; });

  console.log('Recovery');
  await eq('Test 17: the copy has the same figures, and the books are untouched', [0, true, 5], async () => { const b = JSON.stringify(state.vouchers), t = await enRtRun(); return [t.bad, b === JSON.stringify(state.vouchers), nV()]; });
  await eq('a file with one changed amount does not agree', true, async () => { const d = await bkDress(await buildFullCompanyBackup()); d.vouchers[0].entries[0].dr += 1; const t = await enRtRun({ d, n: 'changed.json' }); return t.bad > 0; });
  await eq('small file: only what is new; both together give today’s books', [1, 1, true, 'ok'], async () => { const base1 = JSON.parse(JSON.stringify(await bkDress(await buildFullCompanyBackup()))); await add(PAY(D(12, 23), 'l_rent', 'l_cash', 12, { id: 'n1' })); state.vouchers = state.vouchers.filter(v => v.id !== 'r1' && v.id !== 'v_rev_r1' || v.id === 'r1'); await saveVouchers(); const p = JSON.parse(JSON.stringify(await enIncMake(base1))), r = await enIncBack(base1, p); return [p.D.rows.vouchers.put.length, p.D.rows.vouchers.del.length, JSON.stringify(r.vouchers) === JSON.stringify(state.vouchers), (await bkInspect(r)).st]; });
  await eq('two files that do not belong together are refused', true, async () => { const b = JSON.parse(JSON.stringify(await bkDress(await buildFullCompanyBackup()))), p = await enIncMake(b); p.base = 'zz'; return typeof await enIncBack(b, p) === 'string'; });

  console.log('Incidents and the pages');
  await eq('an incident is written down, worked on and solved', ['IN-0001', 'done', 2], async () => { await enIncNew({ t: 'Strange sign-in', sev: 'h', note: 'Seen on Monday' }); const x = enS().inc[0]; await enIncSet(x.id, { st: 'done', note: 'Password changed' }); return [x.no, enS().inc[0].st, enS().inc[0].notes.length]; });
  await eq('solved without a word is refused', true, async () => { await enIncNew({ t: 'b' }); return typeof await enIncSet(enS().inc[1].id, { st: 'done', note: '' }) === 'string'; });
  for (const t of ['chk', 'per', 'ap', 'aud', 'inc', 'rec', 'adm']) await eq('the page opens: ' + t, [true, false], k2 => { enGo(k2); const h = main().innerText; return [h.length > 200, /undefined|NaN|\[object|could not be shown/.test(h)]; }, t);
  await k.done();
})();
