// h145: every statement shows the year that is chosen, its lines add up to its totals, and each ledger stands on the right line.
const { kit } = require('./h145-kit');
(async () => {
  const { eq, page, done } = await kit(process.argv[2]);
  await page.evaluate(() => {
    window.M_LED = [{ id: 'l_mach', name: 'Machinery', group: 'fa', opening: 0 }, { id: 'l_meera', name: 'Meera Stores', group: 'sundeb', opening: 0 }, { id: 'l_sal', name: 'Salaries', group: 'iexp', opening: 0 }];
    // books from 1 April 2025, two years, worked out by hand
    window.two = async (o = {}) => { await shop([], [JV('2025-06-01', 'l_meera', 'l_sale', 50000, { type: 'Sales' }), REC('2025-08-01', 'l_bank', 'l_meera', 30000), PAY('2026-01-31', 'l_sal', 'l_bank', 10000),
      JV('2026-05-01', 'l_meera', 'l_sale', 90000, { type: 'Sales' }), REC('2026-07-01', 'l_bank', 'l_meera', 70000), PAY('2026-08-01', 'l_mach', 'l_bank', 40000), PAY('2026-09-30', 'l_sal', 'l_bank', 5000)],
      { op: { l_cash: 0, l_bank: 100000, l_cap: -100000 }, led: M_LED, co: { booksFrom: '2025-04-01', fyStart: '2025-04-01' }, ...o }); };
    window.rowOf = (label, from) => { const r = [...(from || main()).querySelectorAll('tr')].find(t => t.cells[0] && t.cells[0].innerText.trim().replace(/\s+/g, ' ').startsWith(label)); return r ? [...r.cells].slice(1).map(c => num(c.innerText)) : null; };
    // every heading line with ledgers under it: do the ledgers add up?
    window.gaps = col => { const bad = []; let head = null, sum = 0, n = 0; const shut = () => { if (head && n && Math.abs(sum - head.v) > 0.01) bad.push([head.t, head.v, r2(sum)]); };
      [...main().querySelectorAll('#balanceSheetStatementBody tr')].forEach(t => { const v = t.cells[col] ? num(t.cells[col].innerText) || 0 : 0; if (t.dataset.ledgerDetail) { sum += v; n++; } else { shut(); head = { t: t.cells[0].innerText.trim(), v }; sum = 0; n = 0; } }); shut(); return bad; };
    // a sheet of the report pack as rows of plain values
    window.sheetRows = (name, make) => { const b = rbxBook('T'); make(b); return b.sheets.find(s => s.name === name).rows.filter(r => r && r.cells).map(r => r.cells.map(c => c && c.v)); };
    window.modalText = m => { modal = m; render(); const t = document.querySelector('.modal-card').innerText; modal = null; render(); return t; };
  });
  const CF = () => { const t = show('reports', 'cashFlow'); const s = [...main().querySelectorAll('.cf-summary .stat .val')].map(x => num(x.innerText)); return [...s, ...['Operating', 'Investing', 'Financing'].map(k => { const p = [...main().querySelectorAll('.panel-head')].find(h => h.innerText.startsWith(k + ' Activities')); return num(p.querySelector('.pill').innerText); }), /✓/.test(main().querySelector('.stmt-toolbar').innerText)]; };

  // cash flow: opening, change, closing, operating, investing, financing, agrees with the ledgers
  await page.evaluate(() => two());
  await page.evaluate(() => { activeFY = '2025-26'; }); await eq('cash flow of 2025-26', [100000, 20000, 120000, 20000, 0, 0, true], CF);
  await eq('it says which period', true, () => /1 April 2025 to 31 March 2026/.test(main().innerText));
  await eq('its months are those of the year', ['2025-08', '2026-01'], () => cashFlowMonthlySeries(12, '2025-04-01', '2026-03-31').map(m => m.month));
  await eq('the list behind an amount belongs to the year', [true, false], () => { cfDetailBucket = 'operating'; const t = modalText('cfBucketDetail'); return [/20,000\.00/.test(t), /70,000/.test(t)]; });
  await eq('Excel sheet of the year', [100000, 20000, 0, 0, 20000, 120000, 120000], () => sheetRows('Cash Flow', rbxSheetCashFlow).slice(0, 14).filter(r => typeof r[6] === 'number').slice(0, 7).map(r => r[6]));
  await eq('Excel months of the year', 2, () => { const R = sheetRows('Cash Flow', rbxSheetCashFlow), i = R.findIndex(r => r[0] === 'Month'); return R.slice(i + 1).findIndex(r => r[0] === 'Total'); });
  await page.evaluate(() => { activeFY = '2026-27'; }); await eq('cash flow of 2026-27', [120000, 25000, 145000, 65000, -40000, 0, true], CF);
  await page.evaluate(() => { activeFY = null; }); await eq('cash flow of all years', [100000, 45000, 145000, 85000, -40000, 0, true], CF);
  await eq('all years: it says so', true, () => /since the books began|all years/i.test(main().innerText));

  // balance sheet: the lines have the date of the totals
  for (const [fy, mach, meera, bank] of [['2025-26', 0, 20000, 120000], ['2026-27', 40000, 40000, 145000]]) {
    await eq(`balance sheet of ${fy}: machinery, customer, bank`, [mach, meera, bank], fy => { activeFY = fy; show('reports', 'balanceSheet'); return ['Machinery', 'Meera Stores', 'Bank'].map(n => rowOf(n)[0]); }, fy);
    await eq(`balance sheet of ${fy}: all lines add up`, [], () => gaps(1));
  }
  await eq('previous year: its lines are there and add up', [[], 20000], () => [gaps(2), rowOf('Meera Stores')[1]]);
  await eq('Trial Balance of 2025-26: as at 31 March 2026', [true, 120000, 20000, 0], () => { activeFY = '2025-26'; const t = show('reports', 'trialBalance'); return [/As at 31 March 2026/.test(t), rowOf('Bank')[0], rowOf('Meera Stores')[0], rowOf('Machinery')[0] || 0]; });
  await eq('Trial Balance in Excel: opening, debits, credits, closing of the year', [[100000, 30000, 10000, 120000], [120000, 70000, 45000, 145000]], () => ['2025-26', '2026-27'].map(y => { activeFY = y; const r = sheetRows('Trial Balance', rbxSheetTrialBalance).find(r => /Bank/.test(r[0]) && typeof r[2] === 'number' && r[4]); return [r[2], r[4], r[5], r[6]]; }));
  await eq('Income Statement: the ledgers behind a line belong to the year', [[50000, 50000], [90000, 90000]], () => ['2025-26', '2026-27'].map(y => { activeFY = y; show('reports', 'incomeStatement'); isDetailCategory = 'revenueFromOperations'; const t = modalText('isDetail'); return (t.match(/₹[\d,.]+/g) || []).map(num); }));
  await eq('plain sheets: lines of the year too', [[20000, 120000], [50000]], () => { activeFY = '2025-26'; const keep = window.XLSX; window.XLSX = { utils: { aoa_to_sheet: r => r } }; const f = currentAndPriorFYData(activeFY), nm = id => LED().find(l => l.id === id).name;
    const a = buildScheduleIIIBalanceSheetSheet(f.bs, 'X', f.asOfLabel, f.prevBs, f.prevAsOfLabel), b = buildScheduleIIIPLSheet(f.pl, 'X', f.periodLabel, f.prevPl, f.prevPeriodLabel); window.XLSX = keep; const at = (L, n) => L.find(r => String(r[0]).trim() === n)[2]; return [[at(a, 'Meera Stores'), at(a, nm('l_bank'))], [at(b, nm('l_sale'))]]; });

  // Dashboard, Insights
  for (const [fy, want] of [['2025-26', 40000], ['2026-27', 85000], [null, 125000]])
    await eq(`Insights: net profit, chart and window for ${fy || 'all years'}`, [want, want, want], fy => { activeFY = fy; view = 'dashboard'; if (!dashboardVisibleSections.includes('profit')) dashboardVisibleSections.push('profit'); const d = document.createElement('div'); d.innerHTML = viewDashboardAll(true); const c = d.querySelector('[data-open-kpi="profit"] .val'); const last = (t, re) => num(t.match(re).pop()); d.innerHTML = incomeStatementVisualCard(); return [num(c.textContent), last(d.textContent, /₹[\d,.]+/g), last(modalText('incomeStatementDetail'), /₹[\d,.]+/g)]; }, fy);

  // a loss is written as a loss
  await eq('windows behind the Dashboard: a loss has a minus', [true, true, true, true], async () => { await shop([], [PAY('2026-05-01', 'l_rent', 'l_bank', 60976.71), PAY('2026-05-02', 'l_draw', 'l_bank', 20000)], { led: [{ id: 'l_draw', name: 'Drawings', group: 'cap', opening: 0 }] }); activeFY = null;
    const a = modalText('incomeStatementDetail'), b = modalText('balanceSheetDetail'), c = modalText('liabCapitalDetail'); const M = (t, l, n) => new RegExp(l + '[^\\n₹]*\\s*[−-]\\s?₹' + n).test(t); return [M(a, 'Operating Profit', '60,976\\.71'), M(b, 'Retained Earnings', '60,976\\.71'), M(b, 'Drawings', '20,000'), M(c, 'Drawings', '20,000')]; });

  // the line of a ledger in the statements
  const EMP = ['Salaries', 'Salary', 'Wage', 'Gratuity', 'ESI', 'Wages', 'Staff Welfare', 'PF Contribution', 'EPF Admin Charges'], OTH = ['Sewage Charges', 'Design Fees', 'Rent', 'Travelling'];
  await eq('employee cost is found by its usual names', [EMP, []], async ([EMP, OTH]) => { await shop([], [], { led: [...EMP, ...OTH].map((n, i) => ({ id: 'x' + i, name: n, group: 'iexp', opening: 0 })) }); const L = scheduleIIIProfitLossData().employeeLedgers.map(l => l.name); return [EMP.filter(n => L.includes(n)), OTH.filter(n => L.includes(n))]; }, [EMP, OTH]);
  await eq('payables, receivables and the rest', { tp: ['Accounts Payable', 'Old Supplier Ltd', 'Sharma Traders'], ocl: ['Expenses Payable', 'Salary Payable', 'TDS Payable'], tr: ['Asha Stores', 'Old Customer', 'Trade Receivables'], oca: ['Prepaid Insurance', 'Security Deposit', 'TDS Receivable'] }, async () => {
    const L = (id, name, group, x) => ({ id, name, group, opening: 0, ...x });
    await shop([], [JV('2026-05-01', 'c2', 'l_sale', 100, { type: 'Sales' }), JV('2026-05-01', 'l_purc', 's2', 100, { type: 'Purchase' })], { led: [L('s1', 'Sharma Traders', 'sundcr'), L('s2', 'Old Supplier Ltd', 'curl'), L('s3', 'Accounts Payable', 'curl'), L('o1', 'Salary Payable', 'curl'), L('o2', 'Expenses Payable', 'curl'), L('o3', 'TDS Payable', 'curl'), L('c1', 'Asha Stores', 'sundeb'), L('c2', 'Old Customer', 'ca'), L('c3', 'Trade Receivables', 'ca'), L('a1', 'TDS Receivable', 'ca'), L('a2', 'Prepaid Insurance', 'ca'), L('a3', 'Security Deposit', 'ca')] });
    const b = scheduleIIIBalanceSheetData(0), N = l => l.map(x => x.name).filter(n => !/GST|Cess|^Customer|^Supplier/.test(n)).sort(); const mine = new Set(state.ledgers.filter(l => /^[soca]\d$/.test(l.id)).map(l => l.name)), F = l => N(l).filter(n => mine.has(n)); return { tp: F(b.tradePayableLedgers), ocl: F(b.otherCurrentLiabLedgers), tr: F(b.tradeReceivableLedgers), oca: F(b.otherCurrentAssetLedgers) }; });
  await eq('the line can be set on the ledger itself', [true, false, true], async () => { alterLedgerId = 'o2'; modal = 'alterLedger'; render(); await wait(50); const s = document.getElementById('alterLedgerStmt'); if (!s) return 'no field'; s.value = 'tp'; document.getElementById('alterLedgerSubmit').click(); await wait(150); const b = scheduleIIIBalanceSheetData(0), has = L => L.some(l => l.id === 'o2'); return [has(b.tradePayableLedgers), has(b.otherCurrentLiabLedgers), LED().length > 0 && ledgerOf('o2').stmtLine === 'tp']; });

  // ageing: the opening balance is the oldest item
  const AGE = async () => { await shop([], [REC('2025-04-28', 'l_bank', 'cA', 118000), JV('2026-06-01', 'cA', 'l_sale', 50000, { type: 'Sales', id: 'S4' }), JV('2026-12-15', 'cA', 'l_sale', 15000, { type: 'Sales', id: 'S9' }), REC('2026-07-01', 'l_bank', 'cA', 10000), PAY('2025-05-01', 'sA', 'l_bank', 59000), JV('2026-08-01', 'l_purc', 'sA', 70000, { type: 'Purchase', id: 'P1' })],
    { co: { booksFrom: '2025-04-01', fyStart: '2025-04-01' }, led: [{ id: 'cA', name: 'Kiran Stores', group: 'sundeb', opening: 118000 }, { id: 'sA', name: 'Pune Mills', group: 'sundcr', opening: -59000 }, { id: 'cB', name: 'Half Paid', group: 'sundeb', opening: 1000 }, { id: 'cC', name: 'Paid Before', group: 'sundeb', opening: -400 }] });
    state.vouchers.push(REC('2026-05-01', 'l_bank', 'cB', 400), JV('2026-06-01', 'cB', 'l_sale', 500, { type: 'Sales', id: 'SB' }), JV('2026-06-01', 'cC', 'l_sale', 1000, { type: 'Sales', id: 'SC' })); rbDataVersion++; };
  await page.evaluate(AGE);
  await eq('a paid opening balance is closed; the late bill is late', [[0, 40000, 55000], [0, 70000, 70000], [600, 500, 1100], [0, 600, 600]], () => [['cA', 'c'], ['sA', 's'], ['cB', 'c'], ['cC', 'c']].map(([id, k]) => { const p = arpParty(ledgerOf(id), k); return [p.old, p.late, p.bal]; }));
  await eq('open items never contain the opening balance as a bill', [['S4', 'S9'], ['SB'], ['SC']], () => ['cA', 'cB', 'cC'].map(id => partyOutstandingInvoices(id).map(i => i.voucherId)));
  await eq('the same for a company that is not open', [['Kiran Stores', 40000], ['Paid Before', 600], ['Half Paid', 500]].sort(), () => companyOverdueInvoices({ ledgers: state.ledgers, vouchers: state.vouchers, finos: {} }).map(r => [r.ledgerName, r.invoice.remaining]).sort());
  await eq('how fast a customer pays: the opening balance is not one of the bills', [0, 0], () => { const r = customerPaymentReliability('cA'); return [r.sampleSize, r.worstDelayDays]; });

  // customers and suppliers made with "+ New Ledger" (group only, no party type)
  await eq('bad-debt report, payment run and cash agent know them', { ecl: [2, 56100], same: true, pay: [1, 70000], cash: [true, true] }, async () => { await shop([], [JV('2026-06-01', 'cA', 'l_sale', 55000, { type: 'Sales' }), JV('2026-10-01', 'cB', 'l_sale', 500, { type: 'Sales' }), JV('2026-08-01', 'l_purc', 'sA', 70000, { type: 'Purchase' })], { led: [{ id: 'cA', name: 'Kiran Stores', group: 'sundeb', opening: 0 }, { id: 'cB', name: 'Half Paid', group: 'sundeb', opening: 600 }, { id: 'sA', name: 'Pune Mills', group: 'sundcr', opening: 0 }] });
    const e = eclProvisionReport(), run = collectionsPayRunData(), ev = cashAgentEvents(); return { ecl: [e.rows.length, e.totalOutstanding], same: e.totalOutstanding === rbOwed().bal, pay: [run.payRun.items.length, run.payRun.total], cash: [ev.some(x => x.kind === 'receipt' && x.ledgerId === 'cA'), ev.some(x => x.kind === 'payment' && x.ledgerId === 'sA')] }; });
  await eq('orders can be made for them', [true, true], () => { oform = { docType: 'quotation', items: [], date: '2026-12-23' }; const a = orderDocForm(); oform = { docType: 'purchaseOrder', items: [], date: '2026-12-23' }; const b = orderDocForm(); oform = null; return [/Kiran Stores/.test(a), /Pune Mills/.test(b)]; });
  await done();
})().catch(e => { console.log('  FAIL stopped: ' + e.stack.slice(0, 600)); process.exit(1); });
