// h172 — the AI Accounting Centre: drafts from earlier entries, one line in words, findings, bank lines, money in and out,
// budgets, closing, rules, what-if, policies and Reko. The expected figures were worked out by hand. The clock says 23 December 2026.
const { acc } = require('./h161-kit');
(async () => {
  const { page, eq, done } = await acc(process.argv[2]);
  await page.evaluate(() => {
    window.sum = L => r2(L.reduce((s, x) => s + x, 0)); window.VV = id => state.vouchers.find(v => v.id === id); window.nV = () => state.vouchers.length; window.bal = (id, d) => r2(ledgerBalanceAsOf(id, d || '2026-12-31'));
    window.clean2 = async (V, x) => { await put(V, x); gvMemo.k = ''; said.length = 0; }; window.rent = (m, a, x) => PAY(`2026-${m}-05`, 'l_rent', 'l_bank', a, { narration: 'Rent ' + { '09': 'September', 10: 'October', 11: 'November' }[m], ...x });
    window.idea = k => gvIdeas().find(s => s.key.startsWith(k)); window.find = id => gvFinds().find(f => f.id.startsWith(id)); window.pol = async x => { gvB().pol = [{ id: 'p0', v: 1, from: '2026-01-01', ...x }]; gvMemo.k = ''; await gvSave(); };
    window.post1 = async s => { await gvSend(s); if (gvSg(s).st !== 'ok') await gvApprove(s); return gvPost(s); };
  });

  console.log('The bookkeeper: what was entered every month');
  await eq('rent in September, October and November, not yet in December: one suggestion of 20,000', [1, 20000, '2026-12-05', 'Rent December', 'strong', 3], async () => { await clean2([rent('09', 20000), rent('10', 20000), rent('11', 20000)]); const L = gvIdeas().filter(s => s.key.startsWith('rep|')), s = L[0]; return [L.length, s.act.lines[0][1], s.act.date, s.act.narr, s.lvl, s.ev.length]; });
  await eq('looking at it books nothing', 3, () => nV());
  await eq('taken over: a draft, still nothing in the books', ['draft', 3, 60000], async () => { const s = await gvTake2(idea('rep|').key); window.S = s.id; return [gvSg(S).st, nV(), bal('l_rent')]; });
  await eq('the same matter is not suggested again', 0, () => gvIdeas().filter(s => s.key.startsWith('rep|')).length);
  await eq('posted: rent is 80,000 and the bank 420,000', [4, 80000, 420000], async () => { await post1(S); return [nV(), bal('l_rent'), bal('l_bank')]; });
  await eq('different amounts: the middle one is filled in and has to be checked', [21000, 'fair', 1], async () => { await clean2([rent('09', 20000), rent('10', 21000), rent('11', 24000)]); const s = idea('rep|'); return [s.act.lines[0][1], s.lvl, s.miss.length]; });
  await eq('two months only: no suggestion', 0, async () => { await clean2([rent('10', 20000), rent('11', 20000)]); return gvIdeas().filter(s => s.key.startsWith('rep|')).length; });
  await eq('it is in December already: no suggestion', 0, async () => { await clean2([rent('09', 20000), rent('10', 20000), rent('11', 20000), PAY('2026-12-04', 'l_rent', 'l_bank', 20000)]); return gvIdeas().filter(s => s.key.startsWith('rep|')).length; });
  await eq('one line in words becomes a draft with both sides', ['Payment', 'l_rent', 25000, 'l_bank', 25000], async () => { await clean2([rent('09', 20000), rent('10', 20000), rent('11', 20000)]); const a = gvFrom('Paid office rent 25000 from bank').sg.act; return [a.type, a.lines[0][0], a.lines[0][1], a.lines[1][0], a.lines[1][2]]; });
  await eq('a line without an amount is not guessed', true, () => { const r = gvFrom('Paid office rent from bank'); return !!r.bad || r.sg.miss.length > 0; });
  await eq('a line about something unknown says what is missing', true, () => { const r = gvFrom('Paid zorblax 700 from bank'); return !!r.bad || (r.sg.miss.length > 0 && r.sg.lvl === 'weak'); });
  await eq('three lines at once: three results, empty lines are left out', [3, 0], () => { const L = gvBulk('Paid office rent 100 from bank\n\nPaid office rent 200 from bank\nPaid office rent 300 from cash'); return [L.length, nV() - 3]; });

  console.log('Case 1: 5,000 is approved; the form is changed while it is being saved');
  await eq('what is posted is what was approved: 5,000', [4, 5000, 'posted', 65000], async () => { const s = gvPut({ key: 'c1', ag: 'book', kind: 'entry', title: 'Rent', why: 'test', ev: [], lvl: 'strong', act: { type: 'Payment', date: '2026-12-20', narr: 'Rent', lines: [['l_rent', 5000, 0], ['l_bank', 0, 5000]] } }, 'draft'); await gvSave(); window.C = s.id; await gvSend(C); if (gvSg(C).st !== 'ok') await gvApprove(C); fill('Payment', 777); __fsLag = 300; const p = gvPost(C); await wait(60); vform.entries[0].dr = 99999; vform.entries[1].cr = 99999; vform.narration = 'changed'; await p; __fsLag = 0; const v = state.vouchers.find(x => x.gvS === C); return [nV(), voucherAmount(v), gvSg(C).st, bal('l_rent')]; });
  await eq('the open form keeps what the person typed', [99999, 'changed'], () => [vform.entries[0].dr, vform.narration]);
  await eq('three more tries post nothing more', [4, 65000], async () => { view = 'dashboard'; vform = null; modal = null; await Promise.all([gvPost(C), gvPost(C)]); await gvPost(C); return [nV(), bal('l_rent')]; });
  await eq('the stored company has the same four entries', 4, async () => (await db1()).vouchers.length);

  console.log('Case 2: the same supplier bill twice');
  await eq('two purchases with bill GS-101 and 11,800: found, and named as a hint', [true, 'b1,b2', true], async () => { await clean2([BILL('2026-12-01', 's1', 11800, { id: 'b1', narration: 'Bill GS-101' }), BILL('2026-12-03', 's1', 11800, { id: 'b2', narration: 'Bill GS-101' }), BILL('2026-12-03', 's2', 4000, { id: 'b3', narration: 'Bill Y-7' })]); const f = find('dbl:'); return [!!f, f.vs.slice().sort().join(), !/fraud/i.test(JSON.stringify(f))]; });
  await eq('Reko names it when asked', true, () => { const r = gvReply('Which invoices may be duplicated?'); return /11,800/.test(r.text) && /not proof/i.test(r.text); });
  await eq('another supplier with the same amount is no double', false, async () => { await clean2([BILL('2026-12-01', 's1', 11800, { id: 'b1', narration: 'Bill GS-101' }), BILL('2026-12-03', 's2', 11800, { id: 'b2', narration: 'Bill GS-101' })]); return !!find('dbl:'); });
  await eq('the bill inbox sees the bill in the books', true, () => { const b = { data: { supplier: 'Ganga Supplies', invoiceNo: 'GS-101', date: '2026-12-01', total: 11800, taxable: 10000, cgst: 900, sgst: 900, igst: 0, items: [] }, supplierLedgerId: 's1' }; aiBillChecks(b); return !!b.dup; });

  console.log('Case 3: a bank line that fits two customers');
  await eq('two customers with nearly the same name and the same amount: a person decides', [true, '', true], async () => { await clean2([INV('2026-12-01', 'k1', 7500, { id: 'i1' }), INV('2026-12-02', 'k2', 7500, { id: 'i2' })], { led: [P('k1', 'Sri Kumaran Traders'), P('k2', 'Sri Kumaran Trading')] }); await keep([line('2026-12-10', 'NEFT SRI KUMARAN TRAD', 7500)]); const r = acxLive('l_bank')[0]; return [['multi', 'review'].includes(r.cls), r.bs.map(b => b.voucherId).join(), r.act !== 'accept']; });
  await eq('pressing accept on it does nothing', [0, 1], async () => { await GV_DO.bkYes('l_bank|0'); return [state.bankClears.length, acxOpenCount('l_bank')]; });
  await eq('it stands in the list of open matters', true, () => gvQueue().some(q => q.ag === 'bank' || /bank/i.test(JSON.stringify([q.ag, q.t, q.k || '']))));
  await eq('a clear line is accepted once, and the entry does not change', ['e1', 0, true], async () => { await clean2([REC('2026-12-10', 'l_bank', 'c1', 5000, { id: 'e1', narration: 'NEFT N345261234567890' })]); await keep([line('2026-12-10', 'NEFT CR N345261234567890', 5000)]); const w = JSON.stringify(VV('e1').entries); await GV_DO.bkYes('l_bank|0'); await GV_DO.bkYes('l_bank|0'); return [ticks(), acxOpenCount('l_bank'), JSON.stringify(VV('e1').entries) === w]; });
  await eq('a bank charge of 118 becomes a draft, not an entry', ['draft', 118, 1], async () => { await clean2([rent('11', 1000)]); await keep([line('2026-12-10', 'SMS CHARGES Q3', -118)]); await GV_DO.bkDraft('l_bank|0'); const s = gvB().sg.find(x => x.ag === 'bank'); return [s.st, gvAmt(s.act), nV()]; });

  console.log('Case 15: goods come back, with a credit note');
  await eq('10 sold at 150 for a cost of 100, 2 come back: sales 1,200, cost 800, profit 400, stock 1,200', [400, 1200, 0, 0], async () => { await shop([IT('a')], [BUY('2026-12-01', 'a', 20, 100), SELL('2026-12-05', 'a', 10, 150), CN('2026-12-08', 'a', 2, 150)]); return four(); });
  await eq('the customer owes 1,200', 1200, () => bal('l_cust'));
  await eq('12 pieces are in stock', 12, () => iwState(iwIt('a'), '').phys);
  console.log('Case 20: sales 10,000, purchases 14,000, closing stock 7,000');
  await eq('cost of sales 7,000 and profit 3,000, with the stock counted once', [3000, 7000, 0, 0], async () => { await shop([IT('a')], [BUY('2026-12-01', 'a', 140, 100), SELL('2026-12-05', 'a', 70, 142.857142857)].map((v, i) => i ? { ...v, entries: [{ ledgerId: 'l_cust', dr: 10000, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: 10000 }] } : v)); return four(); });
  await eq('the figures of the centre are those of the reports', [3000, 7000, 7000], () => { const f = gvSimFig(); return [r2(f.np), r2(f.cos), r2(f.inv)]; });

  console.log('Findings: a state, a person, a reason');
  await eq('cash below zero is found with its amount', ['critical', 10000], async () => { await clean2([PAY('2026-12-10', 'l_rent', 'l_cash', 60000, { id: 'n1' })]); const f = find('low:l_cash'); return [f.sev, f.amt]; });
  await eq('it is resolved only with a reason', ['open', 'open', 'done'], async () => { const k = find('low:l_cash').k, st = () => ((gvB().fi[k] || {}).st) || 'open', a = st(); await gvFSet(k, 'done', {}); const b = st(); await gvFSet(k, 'done', { why: 'A receipt was missing' }); window.K1 = k; return [a, b, st()]; });
  await eq('the history keeps person, step and reason, and it can be opened again', ['done:A receipt was missing', 'again:Still wrong', true], async () => { await gvFSet(K1, 'again', { why: 'Still wrong' }); const h = gvB().fi[K1].hist; return [...h.map(x => x.a + ':' + x.why), h.every(x => x.at && x.byN)]; });
  await eq('it is given to a person with a day', ['u1', '2026-12-30'], async () => { await gvFSet(K1, 'work', { who: 'u1', due: '2026-12-30' }); return [gvB().fi[K1].who, gvB().fi[K1].due]; });
  await eq('the state is stored and is there after opening the app again', 'work', async () => { await reopen(); return gvB().fi[K1].st; });
  await eq('an entry with unequal sides is critical', 'critical', async () => { await clean2([JV('2026-12-10', 'l_rent', 'l_bank', 100, { id: 'x1', entries: [{ ledgerId: 'l_rent', dr: 100, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: 90 }] })]); return find('unb:x1').sev; });
  await eq('an entry made 60 days late is found, one of 5 days is not', [true, false], async () => { await clean2([PAY('2026-10-20', 'l_rent', 'l_bank', 100, { id: 'l1', createdAt: '2026-12-19T08:00:00Z' }), PAY('2026-12-14', 'l_rent', 'l_bank', 100, { id: 'l2', createdAt: '2026-12-19T08:00:00Z' })]); return [!!find('back:l1'), !!find('back:l2')]; });
  await eq('taken back three days into the new month: a hint', true, async () => { await clean2([INV('2026-11-29', 'c1', 90000, { id: 'r1' }), JV('2026-12-02', 'l_sale', 'c1', 90000, { id: 'r2', revOf: 'r1' })]); return !!find('rev:r2'); });
  await eq('no finding speaks of fraud as a fact', false, () => /is (a )?fraud|fraudulent/i.test(JSON.stringify(gvFinds())));

  console.log('Money in');
  await eq('Kaveri owes 10,000 for 50 days and 4,000 not yet due: late 10,000 of 14,000', [14000, 10000, 20], async () => { await clean2([INV('2026-11-03', 'c1', 10000, { id: 'i1' }), INV('2026-12-15', 'c1', 4000, { id: 'i2' })]); const r = gvColl().find(x => x.l.id === 'c1'); return [r.bal, r.over, r.days]; });
  await eq('the ages add up to what is owed', [14000, 4000, 10000], () => { const a = gvColl()[0].age; return [sum(a), a[0], a[1]]; });
  await eq('few payments: no percentage and no average are shown', [null, null], () => { const r = gvColl()[0]; return [r.pct, r.av]; });
  await eq('who paid everything is not in the list', 0, async () => { await clean2([INV('2026-11-03', 'c1', 10000, { id: 'i1' }), REC('2026-12-10', 'l_bank', 'c1', 10000)]); return gvColl().length; });
  await eq('Reko says who to ask for money this week', true, async () => { await clean2([INV('2026-11-03', 'c1', 10000, { id: 'i1' })]); const r = gvReply('What should I collect this week?'); return /Kaveri Stores/.test(r.text) && /10,000/.test(r.text) && /Company: /.test(r.text); });

  console.log('Money out');
  await eq('two bills of Ganga are due: one draft of 9,000 is suggested', [9000, 's1', 'l_bank'], async () => { await clean2([PAY('2026-08-01', 's1', 'l_bank', 1000), BILL('2026-07-30', 's1', 1000, { narration: 'Bill G-0' }), BILL('2026-11-10', 's1', 5000, { id: 'g1', narration: 'Bill G-1' }), BILL('2026-11-15', 's1', 4000, { id: 'g2', narration: 'Bill G-2' })]); const s = idea('pay|s1'); return [gvAmt(s.act), s.act.lines[0][0], s.act.lines[1][0]]; });
  await eq('the plan of 7 days says 9,000 and 499,000 in the bank', [9000, 9000, true], () => { const P = gvPayPlan(7); return [P.due, sum(P.rows.map(r => r.amt)), P.cash >= 499000]; });
  await eq('a batch: one draft for each supplier, nothing is paid', [2, 'PB-001', 11000, 0], async () => { state.vouchers.push(BILL('2026-11-12', 's2', 2000, { id: 'y1', narration: 'Bill Y-1' })); await saveVouchers(); rbDataVersion++; gvMemo.k = ''; const n = nV(), id = await gvBat(['g1', 'g2', 'y1']), b = gvB().bat.find(x => x.id === id); window.B = id; return [b.sg.length, b.no, sum(b.sg.map(s => gvAmt(gvSg(s).act))), nV() - n]; });
  await eq('the same bill cannot be in a second batch', false, async () => await gvBat(['g1']));
  await eq('the batch is posted: nothing is owed to either', [0, 0, 'posted,posted'], async () => { await gvBatAll(B, gvSend, ['draft']); await gvBatAll(B, gvApprove, ['sent']); await gvBatAll(B, gvPost, ['ok']); return [bal('s1'), bal('s2'), gvB().bat[0].sg.map(s => gvSg(s).st).join()]; });
  await eq('nothing in the centre can make a bank transfer: the draft says so', true, () => /bank transfer yourself/.test(gvSg(gvB().bat[0].sg[0]).limits));

  console.log('Health of the business');
  await eq('an empty company has no score', null, async () => { await clean2([]); return gvHealth().score; });
  await eq('nine parts, weights together 100', [9, 100], () => { const H = gvHealth(); return [H.R.length, H.R.reduce((s, r) => s + r.w, 0)]; });
  await eq('the score is the weighted middle of the parts that have figures', true, async () => { await clean2([...['04', '05', '06', '07', '08', '09', '10', '11'].flatMap(m => [INV(`2026-${m}-05`, 'c1', 10000), REC(`2026-${m}-25`, 'l_bank', 'c1', 10000), PAY(`2026-${m}-20`, 'l_rent', 'l_bank', 4000)])]); const H = gvHealth(), R = H.R.filter(r => r.s != null); let a = 0, w = 0; R.forEach(r => { a += r.s * r.w; w += r.w; }); return H.score === Math.round(a / w) && H.score >= 0 && H.score <= 100; });
  await eq('every part says how it is counted', true, () => gvHealth().R.filter(r => r.s != null && r.k !== 'data').every(r => r.d.length && r.d.every(d => d[2])));

  console.log('Cash ahead');
  await eq('it starts with the money of today: 550,000 + 48,000', [598000, true], () => { const C = gvCash('exp', 30); return [C.open, C.low2.v <= C.open]; });
  await eq('the good case is never below the expected, the careful one never above', true, () => { const v = k => gvCash(k, 90).close2, K = typeof BIX_SC !== 'undefined' ? BIX_SC.map(x => x[0]) : ['best', 'exp', 'worst']; const a = K.map(v); return a.every(isFinite) && Math.max(...a) >= v('exp') && Math.min(...a) <= v('exp'); });

  console.log('Budgets');
  await eq('last year 1,200 a month and 10% more: 1,320 a month', [1320, 12], async () => { const M = bixFyMon('2026-27').map(m => aiAddMonths(m, -12)); await clean2(M.map(m => PAY(m + '-10', 'l_rent', 'l_bank', 1200))); const R = gvBudSug('exp', '2026-27', 10).find(r => r.l === 'l_rent'); return [R.m[0], R.m.length]; });
  await eq('a budget is a working copy first and changes no other budget', ['draft', 0], async () => { await gvBudSave({ k: 'exp', fy: '2026-27', n: 'Costs', rows: [{ l: 'l_rent', m: Array(12).fill(1000) }] }); window.BU = gvB().bud[0].id; return [gvB().bud[0].st, state.budgets.length]; });
  await eq('approved: the year has 12,000 for rent', ['ok', 1, 12000], async () => { await gvBudStep(BU, 'sent'); await gvBudStep(BU, 'ok'); return [gvB().bud[0].st, state.budgets.length, state.budgets[0].amount]; });
  await eq('an approved budget is not changed', 1000, async () => { await gvBudSave({ ...rbCopy(gvB().bud[0]), rows: [{ l: 'l_rent', m: Array(12).fill(5) }] }); return gvB().bud[0].rows[0].m[0]; });
  await eq('real 3,300 against 8,741.94 up to 23 December', [3300, 8741.94], async () => { state.vouchers.push(PAY('2026-05-10', 'l_rent', 'l_bank', 3300)); await saveVouchers(); rbDataVersion++; gvMemo.k = ''; const r = gvBudAct(gvB().bud[0])[0]; return [r.a, r.to]; });
  await eq('a second version replaces the first, and the first is kept', ['old', 'ok', 1, 24000], async () => { await gvBudSave({ k: 'exp', fy: '2026-27', n: 'Costs', v: 2, rows: [{ l: 'l_rent', m: Array(12).fill(2000) }] }); await gvBudStep(gvB().bud[1].id, 'ok'); return [gvB().bud[0].st, gvB().bud[1].st, state.budgets.length, state.budgets[0].amount]; });
  await eq('two people: the maker does not approve the own budget', 'draft', async () => { await pol({ maker: 'yes' }); await gvBudSave({ k: 'rev', fy: '2026-27', n: 'Sales', rows: [{ l: 'l_sale', m: Array(12).fill(10) }] }); await gvBudStep(gvB().bud[2].id, 'ok'); return gvB().bud[2].st; });
  await eq('negative amounts are refused', 3, async () => { await gvBudSave({ k: 'rev', fy: '2026-27', n: 'x', rows: [{ l: 'l_sale', m: [-5] }] }); return gvB().bud.length; });

  console.log('Closing');
  await eq('the policy asks for the bank: an open account stops the closing', true, async () => { await clean2([rent('11', 1000)]); await pol({ close: ['bank'] }); return gvClose('2026-11').stop.length > 0; });
  await eq('without rules nothing stops, but the open points are still listed', [0, true], async () => { await pol({ close: [] }); const c = gvClose('2026-11'); return [c.stop.length, c.R.length > 10]; });
  await eq('a draft of the month stops it when the policy says so', true, async () => { await pol({ close: ['draft'] }); gvPut({ key: 'q', ag: 'book', kind: 'entry', title: 'x', why: 'x', ev: [], lvl: 'fair', act: { type: 'Payment', date: '2026-11-20', narr: 'x', lines: [['l_rent', 5, 0], ['l_bank', 0, 5]] } }, 'draft'); gvMemo.k = ''; return gvClose('2026-11').stop.length === 1; });
  await eq('nothing is locked by looking at it', [false, undefined], () => [isPeriodLocked('2026-11'), currentCompany.lockDate]);

  console.log('Rules: when, if, then');
  await eq('a new rule is off', [true, 0], async () => { await clean2([INV('2026-11-03', 'c1', 10000, { id: 'i1' }), INV('2026-11-04', 'c2', 900, { id: 'i2' })]); const r = await gvRuleSave({ name: 'Late', when: 'late', if: [{ k: 'amt', v: '5000' }], th: 'task' }); window.RU = gvB().rules[0].id; await gvRunRules(); return [r === true, gvB().tk.length]; });
  await eq('the preview says 1 of 2 and changes nothing', [1, 0], () => [gvPreview(gvB().rules[0]).now.length, gvB().tk.length]);
  await eq('switched on: one task; run again: still one', [1, 1], async () => { await gvRuleOn(RU, true); await gvRunRules(); const a = gvB().tk.length; await gvRunRules(); return [a, gvB().tk.length]; });
  await eq('it did not post anything', 2, () => nV());
  await eq('paused: a new matter makes no task', 1, async () => { await gvPause('r_' + RU, true, 'x'); state.vouchers.push(INV('2026-11-05', 'c2', 8000, { id: 'i3' })); rbDataVersion++; gvMemo.k = ''; await gvRunRules(); return gvB().tk.length; });
  await eq('after the pause it does', 2, async () => { await gvPause('r_' + RU, false, ''); await gvRunRules(); return gvB().tk.length; });
  await eq('a step that fails is kept as failed and can be tried again', ['fail', 'ok'], async () => { state.vouchers.push(INV('2026-11-06', 'c1', 7000, { id: 'i4' })); rbDataVersion++; gvMemo.k = ''; gvAct.fail = 'test'; await gvRunRules(); const q = gvB().runs.find(x => /i4/.test(x.id)), a = q.st; gvAct.fail = ''; await gvRunAgain(q.id); return [a, gvB().runs.find(x => x.id === q.id).st]; });
  await eq('a rule with a condition that does not fit is refused', 'string', async () => typeof await gvRuleSave({ name: 'x', when: 'low', if: [{ k: 'days', v: '3' }], th: 'task' }));
  await eq('a request for approval names the owner of the rule as the maker', ['sent', true], async () => { await gvRuleSave({ name: 'Ask', when: 'late', if: [{ k: 'amt', v: '9000' }], th: 'appr' }); const r = gvB().rules[1]; await gvRuleOn(r.id, true); await gvRunRules(); const s = gvB().sg.find(x => x.rule === r.id); return [s.st, s.maker === gvMe().by]; });

  console.log('What if');
  await eq('selling 10 more at 150 that cost 100: profit up 500, stock down 1,000', [500, -1000, 1500], async () => { await shop([IT('a')], [BUY('2026-12-01', 'a', 20, 100)]); const r = gvWhatIf(() => gvSimBuy('a', 10, 150, 1)), d = k => r2(r.after[k] - r.before[k]); return [d('np'), d('inv'), d('rec')]; });
  await eq('the books are as before', [1, 20, 0], () => [nV(), iwState(iwIt('a'), '').phys, bal('l_cust')]);
  await eq('buying 5 at 100 changes no profit', [0, 500, 500], () => { const r = gvWhatIf(() => gvSimBuy('a', 5, 100)), d = k => r2(r.after[k] - r.before[k]); return [d('np'), d('inv'), d('pay')]; });
  await eq('more than there is cannot be sold', true, () => !!gvWhatIf(() => gvSimBuy('a', 50, 150, 1)).err);
  await eq('an error in the middle leaves the books alone', [1, 0], () => { try { gvWhatIf(() => { state.vouchers.push({ id: 'zz' }); throw Error('x'); }); } catch (e) { } return [nV(), state.vouchers.filter(v => v.id === 'zz').length]; });

  console.log('Policies');
  await eq('a policy starts today or later and needs a reason', ['string', 'string', 0], async () => { await clean2([]); return [typeof await gvPolSave({ from: '2026-12-01', why: 'x' }), typeof await gvPolSave({ from: '2026-12-23', why: '' }), gvB().pol.length]; });
  await eq('a new version counts from its day; the day before keeps the old one', [5000, true, 1], async () => { await gvPolSave({ from: '2026-12-25', apprAbove: '5000', why: 'Larger amounts' }); return [gvPol('2026-12-25').apprAbove, gvPol('2026-12-24').apprAbove !== 5000, gvB().pol[0].v]; });
  await eq('level 4 cannot be chosen', true, async () => { await gvPolSave({ from: '2026-12-23', levels: { book: 4 }, why: 'try' }); return gvLv('book') < 4; });

  console.log('Two companies');
  await eq('drafts, findings and rules stay in their company', [1, 0, 0], async () => { await clean2([rent('11', 1000)]); gvPut({ key: 'z', ag: 'book', kind: 'entry', title: 'x', why: 'x', ev: [], lvl: 'fair', act: { type: 'Payment', date: '2026-12-20', narr: 'x', lines: [['l_rent', 5, 0], ['l_bank', 0, 5]] } }, 'draft'); await gvSave(); const a = gvB().sg.length; await go('co2'); const r = [a, gvB().sg.length, gvB().tk.length]; await go('co1'); return r; });

  console.log('Serial numbers in ordinary entries');
  await eq('in stock already, typed twice, sold already, unknown', [true, true, '', true, ''], async () => { await shop([IT('p', { trackSerials: true })], []); const L = (...s) => s.map(x => ({ itemId: 'p', serial: x, qty: 1 })), v = (type, id, ...s) => state.vouchers.push({ ...BUY('2026-12-01', 'p', 1, 10), id, type, items: L(...s).map(l => ({ ...l, rate: 10 })) }); v('Purchase', 'a1', 'S1', 'S2'); v('Sales', 'a2', 'S2'); return [!!iwSerStop('Purchase', L('S1'), ''), !!iwSerStop('Purchase', L('S9', 'S9'), ''), iwSerStop('Purchase', L('S1'), 'a1'), !!iwSerStop('Sales', L('S2'), ''), iwSerStop('Sales', L('S7'), '')]; });
  await eq('S1 can be sold, and S2 can come back', ['', ''], () => [iwSerStop('Sales', [{ itemId: 'p', serial: 'S1', qty: 1 }], ''), iwSerStop('Credit Note', [{ itemId: 'p', serial: 'S2', qty: 1 }], '')]);

  console.log('The bill inbox reads files with data');
  await page.evaluate(() => { window.bill = async (name, text, type = '') => { const b = { id: 'bill_' + name, fileName: name, status: 'reading', progress: 0, data: null, supplierLedgerId: '', dup: '', in2b: null }; aiUi.bills.unshift(b); await aiReadBill(b, new File([text], name, { type })); return b; }; window.UBL = (kind, no, tot, tax) => `<?xml version="1.0"?><${kind} xmlns="urn:oasis:names:specification:ubl:schema:xsd:${kind}-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><cbc:ID>${no}</cbc:ID><cbc:IssueDate>2026-12-11</cbc:IssueDate><cbc:DocumentCurrencyCode>INR</cbc:DocumentCurrencyCode><cac:AccountingSupplierParty><cac:Party><cac:PartyName><cbc:Name>Ganga Supplies</cbc:Name></cac:PartyName></cac:Party></cac:AccountingSupplierParty><cac:TaxTotal><cbc:TaxAmount currencyID="INR">${tax}</cbc:TaxAmount></cac:TaxTotal><cac:LegalMonetaryTotal><cbc:TaxExclusiveAmount currencyID="INR">${tot - tax}</cbc:TaxExclusiveAmount><cbc:PayableAmount currencyID="INR">${tot}</cbc:PayableAmount></cac:LegalMonetaryTotal></${kind}>`; });
  await eq('an XML invoice: supplier, number, date, 10,000 + 1,800', ['done', 'Ganga Supplies', 'GS-9', '2026-12-11', 10000, 11800, 's1'], async () => { await clean2([]); aiUi.bills = []; const b = await bill('a.xml', UBL('Invoice', 'GS-9', 11800, 1800)); return [b.status, b.data.supplier, b.data.invoiceNo, b.data.date, b.data.taxable, b.data.total, b.supplierLedgerId]; });
  await eq('the same file again is marked', true, async () => { const b = await bill('b.xml', UBL('Invoice', 'GS-9', 11800, 1800)); return /in this list twice/.test(gvBillMarks(b)); });
  await eq('a credit note becomes a Debit Note draft: the debt gets smaller', ['Debit Note', 's1', 590, 0], async () => { const b = await bill('c.xml', UBL('CreditNote', 'GC-1', 590, 90)); aiBillDraft(b); const e = vform.entries.find(x => x.ledgerId === 's1'), r = [vform.type, e && e.ledgerId, e && e.dr, nV()]; view = 'dashboard'; vform = null; modal = null; return r; });
  await eq('a file without a bill, a broken one and one with a script: a clear message, nothing runs', ['error', 'error', undefined], async () => { const a = await bill('d.json', '{"hello":1}'), b = await bill('e.xml', '<x><script>window.HIT=1</script>'); return [a.status, b.status, window.HIT]; });
  await eq('fields that were not found are named', true, () => { const b = { id: 'q', fileName: 'x.jpg', data: { supplier: 'A', invoiceNo: '', date: '', total: 500, taxable: 500, cgst: 0, sgst: 0, igst: 0 }, rawText: 'A shop total 480' }; const D = gvBillDoubt(b).map(d => d.join()); return D.includes('invoiceNo,0') && D.includes('date,0') && D.includes('total,1'); });

  console.log('Reko');
  for (const [q, k] of [['What should I collect this week?', 'coll'], ['Which suppliers need payment?', 'pay'], ['Which invoices may be duplicated?', 'dup'], ['Which inventory items need attention?', 'stock'], ['Which production orders are delayed?', 'late'], ['What is my manufacturing cost?', 'cost'], ['What should I review before closing this month?', 'close'], ['which vendor bills are due to be paid', 'pay'], ['are any work orders late', 'late']]) await eq(`understood: ${q}`, k, q => gvAskKey(q), q);
  for (const q of ['How much cash do I have?', 'What is a duplicate invoice?', 'How do I pay a supplier?', 'Tell me a joke', 'What is my profit?']) await eq(`left to the other answers: ${q}`, '', q => gvAskKey(q), q);
  await eq('a person without the stock module gets no stock answer', true, async () => { const was = memberModuleAccess; memberModuleAccess = m => m === 'inventory' ? 'hidden' : was(m); gvMemo.k = ''; const r = gvReply('Which inventory items need attention?'); memberModuleAccess = was; return /cannot open/.test(r.text) && !r.sources.length; });
  await done();
})();
