// h143 (RB-16, RB-22, RB-26): one list of GST rates; no entry before the books begin; payroll from the bank, with one payable ledger for each authority.
const { books, counter } = require('./voucher-books'); const FILE = process.env.RB_FILE || process.argv[2];
const { ok, end } = counter(), J = JSON.stringify;
const see = (page, f, a) => page.evaluate(f, a).catch(e => ({ error: e.message.split('\n')[0] }));
(async () => {
  const { browser, page, errors } = await books(FILE); let r;
  await page.evaluate(() => { window.__asksReal = 1; }); await page.evaluate(() => {
    window.opts = id => { const s = document.getElementById(id); return s ? [...s.options].filter(o => o.value !== '').map(o => [+o.value, o.textContent.trim()]) : null; };
    // the app's own question box: press one of its buttons
    window.answer = async yes => { const b = await until(() => document.querySelector('.rb-ask'), 1500); if (!b) return ''; const t = b.textContent; b.querySelector(yes ? '[data-ask="ok"]' : '[data-ask="no"]').click(); await wait(60); return t; };
    window.confirm = () => { window.oldBox = (window.oldBox || 0) + 1; return true; };
    window.has = async d => ({ mem: state.vouchers.some(v => v.date === d), db: (await db1()).vouchers.some(v => v.date === d) });
  });
  // ---- RB-16: the GST rates
  r = await see(page, async () => { await fresh(); const o = { want: GST_RATE_OPTIONS.slice() };
    view = 'voucher'; for (const [k, m] of [['quickLedger', 'quickAddLedger'], ['quickItem', 'quickAddItem']]) { modal = m; render(); o[k] = opts(k + 'GST'); } modal = null; render();
    const h = document.createElement('div'); h.innerHTML = viewCOA(); document.body.appendChild(h); o.newLedger = opts('newLedgerGST'); h.remove(); return o; });
  const same = l => l && r.want && J(l.map(x => x[0])) === J(r.want) && l.filter(x => /old/i.test(x[1])).map(x => x[0]).join() === '12,28';
  ok(() => r.want.includes(40) && same(r.quickLedger), 'New Ledger while typing a voucher: the same rates as the calculator, 40% too, 12% and 28% marked as old', r);
  ok(() => same(r.quickItem), 'Create Item while typing a voucher: the same list', r.quickItem || r); ok(() => same(r.newLedger), 'New Ledger under Accounts: the same list', r.newLedger || r);
  r = await see(page, async () => { view = 'voucher'; modal = 'quickAddItem'; render(); document.getElementById('quickItemName').value = 'Demo soft drink'; document.getElementById('quickItemGST').value = '40'; document.getElementById('quickAddItemSubmit').click(); await wait(400); modal = null; const i = (state.items || []).find(x => x.name === 'Demo soft drink'); return { rate: i && i.gstRate, db: ((await db1()).items || []).find(x => x.name === 'Demo soft drink') }; });
  ok(() => r.rate === 40 && r.db.gstRate === 40, 'an item with 40% is stored', r);
  r = await see(page, async () => { await fresh({ co: { ledgers: [...LED(), { id: 'l_o28', name: 'Sales 28%', group: 'sales', opening: 0, gstRate: 28 }] } }); return { rate: ledgerOf('l_o28').gstRate, lab: gstRateLabel(28) }; });
  ok(() => r.rate === 28 && /old/i.test(r.lab), 'a ledger made with an old rate keeps it', r);
  // ---- RB-22: before the books begin (1 April 2026)
  for (const t of ['Payment', 'Receipt', 'Contra', 'Journal', 'Sales', 'Purchase', 'Credit Note', 'Debit Note']) {
    r = await see(page, async t => { await fresh(); fill(t, 500, { date: '2026-03-31' }); await wait(60); const n = note(); hit(); await wait(350); return { ...(await has('2026-03-31')), n, said: said.slice() }; }, t);
    ok(() => !r.mem && !r.db && /books begin/i.test(r.n + r.said.join()), `${t} dated the day before the books begin is refused, and the reason is given`, r);
  }
  r = await see(page, async () => { await fresh(); fill('Payment', 500, { date: '2026-04-01' }); hit(); await until(async () => (await has('2026-04-01')).db, 2500); return has('2026-04-01'); });
  ok(() => r.db, 'an entry on the first day is saved', r);
  r = await see(page, async () => { await fresh(); const o = {}; const v = state.vouchers.find(x => x.id === 'old1'); v.date = '2026-02-01'; try { await saveVouchers(); } catch (e) { o.why = e.message; } o.edit = [state.vouchers.find(x => x.id === 'old1').date, (await db1()).vouchers[0].date]; return o; });
  ok(() => r.edit.join() === '2026-12-10,2026-12-10' && /books begin/.test(r.why), 'moving a stored entry to a date before the start is refused and undone', r);
  r = await see(page, async () => { const o = {}; await fresh({ co: { vouchers: [V('hist', 1000, { date: '2025-12-31' })] } }); const v = state.vouchers[0]; v.narration = 'Corrected words'; v.entries[0].dr = v.entries[1].cr = 1200; try { await saveVouchers(); } catch (e) { o.why = e.message; } const d = (await db1()).vouchers[0]; o.d = [d.date, d.entries[0].dr, d.narration]; return o; });
  ok(() => J(r.d) === J(['2025-12-31', 1200, 'Corrected words']), 'an entry that is already there from before the start stays, and can still be corrected', r);
  r = await see(page, async () => { const o = {}; await fresh(); try { o.ai = await aiPostVoucher('Payment', '2026-03-15', 'AI entry', [{ ledgerId: 'l_rent', dr: 300 }, { ledgerId: 'l_bank', cr: 300 }]); } catch (e) { o.ai = null; } o.aiSaid = said.join(); o.a = await has('2026-03-15');
    o.imp = vxImpBuild.toString().length > 0; await fresh({ co: { recurringTemplates: [{ id: 'r1', name: 'Old rent', type: 'Payment', ledgerA: 'l_rent', ledgerB: 'l_bank', amount: 100, frequency: 'monthly', nextDueDate: '2026-02-01', active: true }, { id: 'r2', name: 'New rent', type: 'Payment', ledgerA: 'l_rent', ledgerB: 'l_bank', amount: 200, frequency: 'monthly', nextDueDate: '2026-12-01', active: true }] } });
    await generateDueVouchers(); await wait(200); o.rec = state.vouchers.filter(v => v.fromRecurring).map(v => [v.fromRecurring, v.date]); o.recSaid = said.join(); return o; });
  ok(() => !r.ai && !r.a.mem && /books begin/i.test(r.aiSaid), 'an entry made by the AI is refused in the same way', r);
  ok(() => r.rec.length >= 1 && r.rec.every(x => x[0] === 'r2') && /Old rent.*books begin/i.test(r.recSaid), 'a repeating entry that starts too early is left out and named; the others are made', r);
  r = await see(page, async () => { const o = {}; await fresh(); vxOv = { kind: 'import', imp: { skip: {}, map: {}, fix: {} } }; const c = vxGridCheck({ date: '2026-03-01', type: 'Payment', dr: 'Office Rent', cr: 'Bank Account', amt: '10', narr: '' }); o.grid = c.issues; vxOv = { op: 'date', date: '2026-03-01' }; o.bulk = vxBulkChange(state.vouchers[0]); return o; });
  ok(() => r.grid.some(x => /books begin/i.test(x)) && r.bulk === null, 'grid entry and bulk edit do not take such a date either', r);
  r = await see(page, async () => { await fresh(); const o = {}; currentCompany.booksFrom = '2024-04-01'; state.vouchers.push(V('t1', 10, { date: '2024-05-01' })); await saveVouchers(rbKeep('co:booksFrom')); return { ...(await has('2024-05-01')), from: (await db1()).booksFrom }; });
  ok(() => r.db && r.from === '2024-04-01', 'a move from another program, which also sets an earlier start of the books, is stored', r);
  // more than a year ahead: a question first
  r = await see(page, async () => { const o = {}; await fresh(); fill('Payment', 500, { date: '2031-01-01' }); hit(); hit(); hit(); o.boxes = document.querySelectorAll('.rb-ask').length; o.q = await answer(false); await wait(200); o.no = await has('2031-01-01'); hit(); await answer(true); await until(async () => (await has('2031-01-01')).db, 2500); o.yes = await has('2031-01-01'); o.box = window.oldBox || 0; return o; });
  ok(() => /2031/.test(r.q) && !r.no.mem && r.yes.db && !r.box && r.boxes === 1, 'a date more than a year ahead asks first: No keeps it out, Yes saves it', r);
  r = await see(page, async () => { const o = {}; await fresh(); const d = new Date(); d.setDate(d.getDate() + 20); const ds = d.toISOString().slice(0, 10); fill('Payment', 500, { date: ds }); hit(); await until(async () => (await has(ds)).db, 2500); o.a = await has(ds); o.q = !!document.querySelector('.rb-ask'); return o; });
  ok(() => r.a.db && !r.q, 'a date within the year does not ask', r);
  // ---- RB-26: payroll
  await page.evaluate(() => {
    window.pay = async (country, co = {}, mk = '2026-11') => { payrollPayFromCo = null; await fresh({ co: { country, booksFrom: '2026-01-01', employees: [{ id: 'e1', code: 'EMP-001', name: 'Worker One', salary: { basic: 60000, hra: 9000, allowances: 3000, pf: 1800, esi: 400, pt: 200, tds: 2500, otherDeductions: 150, employerPF: 1950, employerESI: 700 }, active: true, joinDate: '2026-01-01' }, { id: 'e2', code: 'EMP-002', name: 'Worker Two', salary: { basic: 25000, hra: 2500, pf: 900, esi: 200, pt: 200, tds: 0, employerPF: 975, employerESI: 300 }, active: true, joinDate: '2026-01-01' }], ...co } });
      if (typeof ensureCoreLedgers === 'function') try { ensureCoreLedgers(); } catch (e) { } window.old0 = state.vouchers.length; payrollMonth = mk; payrollSubTab = 'run'; view = 'payroll'; render(); await wait(50); };
    window.runPay = async () => { const b = document.getElementById('generatePayrollBtn'); if (!b) return 'no button'; b.click(); await until(async () => (await db1()).salaryVouchers && (await db1()).salaryVouchers.some(s => s.month === payrollMonth), 3000); modal = null; await wait(60); };
    window.from = () => { const s = document.getElementById('payrollPayFromInput'); return s ? s.value : ''; };
    // what was posted: ledger name → debit less credit
    window.posted = (ids) => { const o = {}; state.vouchers.filter(v => state.salaryVouchers.some(s => s.voucherId === v.id && (!ids || ids.includes(s.month)))).forEach(v => v.entries.forEach(e => { const n = (ledgerOf(e.ledgerId) || {}).name || '?' + e.ledgerId; o[n] = Math.round(((o[n] || 0) + (+e.dr || 0) - (+e.cr || 0)) * 100) / 100; })); return o; };
  });
  r = await see(page, async () => { const o = {}; await pay('India'); o.first = from(); await runPay(); o.p = posted(); o.bal = state.vouchers.map(v => sums(v)).every(([d, c]) => Math.abs(d - c) < 0.005); o.ret = { pf: state.salaryVouchers.reduce((s, x) => s + x.pf + x.employerPF, 0), esi: state.salaryVouchers.reduce((s, x) => s + x.esi + x.employerESI, 0), pt: state.salaryVouchers.reduce((s, x) => s + x.pt, 0), tds: state.salaryVouchers.reduce((s, x) => s + x.tds, 0) }; o.led = (await db1()).ledgers.map(l => l.name); return o; });
  ok(() => r.first === 'l_bank' && r.p['Bank Account'] < 0 && !r.p.Cash, 'India: pays from the bank, not from cash', r);
  ok(() => r.p['PF Payable'] === -r.ret.pf && r.p['ESI Payable'] === -r.ret.esi && r.p['Professional Tax Payable'] === -r.ret.pt && r.p['TDS on Salary Payable'] === -r.ret.tds, 'India: what is owed to each authority is the amount of its return, employer share included', r);
  ok(() => r.p['Salary Deductions Payable'] === -150 && r.bal && !('Employer Contributions Payable' in r.p), 'other deductions stay apart, and debit equals credit', r);
  ok(() => ['PF Payable', 'ESI Payable', 'Professional Tax Payable', 'TDS on Salary Payable'].every(n => r.led.filter(x => x === n).length === 1), 'the ledgers are stored with the entries, once each', r.led);
  r = await see(page, async () => { const o = {}; await pay('India'); document.getElementById('payrollPayFromInput').value = 'l_cash'; document.getElementById('payrollPayFromInput').dispatchEvent(new Event('change', { bubbles: true })); await runPay(); await go('co2'); o.other = (() => { view = 'payroll'; payrollSubTab = 'run'; render(); return from(); })(); await reopen(); payrollMonth = '2026-12'; view = 'payroll'; payrollSubTab = 'run'; render(); o.next = from(); return o; });
  ok(() => r.next === 'l_cash' && r.other === 'l_bank', 'the account used last is remembered for this company only', r);
  r = await see(page, async () => { const o = {}; await pay('India', { ledgers: [...LED(), { id: 'l_ded', name: 'Salary Deductions Payable', group: 'curl', opening: -4000 }, { id: 'l_erc', name: 'Employer Contributions Payable', group: 'curl', opening: -900 }] }); await runPay(); o.a = [ledgerBalance('l_ded'), ledgerBalance('l_erc')]; return o; });
  ok(() => r.a[0] === -4150 && r.a[1] === -900, 'balances from before stay where they are', r);
  r = await see(page, async () => { const o = {}; await pay('India', { ledgers: [...LED(), { id: 'l_epfo', name: 'EPFO Madurai', group: 'curl', opening: 0 }] }); const s = document.querySelector('[data-pay-auth="pf"]'); if (!s) return { none: 1 }; s.value = 'l_epfo'; s.dispatchEvent(new Event('change', { bubbles: true })); await wait(300); o.db = (await db1()).payrollLedgers; await reopen(); payrollMonth = '2026-11'; payrollSubTab = 'run'; view = 'payroll'; render(); await runPay(); o.p = posted(); return o; });
  ok(() => r.db && r.db.pf === 'l_epfo' && r.p['EPFO Madurai'] === -5625 && !('PF Payable' in r.p), 'another ledger can be chosen for an authority, and is kept', r);
  r = await see(page, async () => { const o = {}; await pay('India'); await runPay(); view = 'payroll'; payrollSubTab = 'run'; render(); const t = document.querySelector('.pay-auth'); o.t = t ? t.textContent.replace(/\s+/g, ' ') : ''; return o; });
  ok(() => /5,625/.test(r.t) && /PF/.test(r.t), 'the payroll screen shows what is owed to each authority', r);
  const WANT = {
    'United Arab Emirates': x => [['GPSSA Pension Payable', x.pf + x.employerPF]],
    Kenya: x => [['NSSF Payable', x.pf + x.employerPF], ['SHIF / NHIF Payable', x.esi], ['Housing Levy Payable', x.pt + x.employerESI], ['PAYE Payable', x.tds]],
    Botswana: x => [['PAYE Payable', x.tds]], Ghana: x => [['SSNIT & Tier 2 Payable', x.pf + x.employerPF], ['PAYE Payable', x.tds]],
    Nigeria: x => [['PAYE Payable (State IRS)', x.tds], ['Pension Contributions Payable (PFA)', x.pf + x.employerPF], ['NSITF / NHF Payable', x.employerESI]],
    Russia: x => [['NDFL withheld — payable (68.01)', x.tds], ['Insurance contributions payable (69)', x.employerPF], ['Injury insurance payable — Social Fund (69.11)', x.employerESI]],
    'Saudi Arabia': x => [['GOSI Payable', x.pf + x.employerPF]],
    'United States': x => [['Federal Income Tax Withheld', x.tds], ['State Income Tax Withheld', x.pt]],
    'United Kingdom': x => [['PAYE & NIC Payable (HMRC)', x.tds + x.esi + x.pt + x.employerESI], ['Pension Contributions Payable', x.pf + x.employerPF]],
    Ireland: x => [['PAYE, USC & PRSI Payable (Revenue)', x.tds + x.esi + x.pt + x.employerESI], ['Pension Contributions Payable', x.pf + x.employerPF]],
  };
  for (const c of Object.keys(WANT)) {
    r = await see(page, async c => { const o = {}; await pay(c, { usState: 'TX', state: c === 'United States' ? 'Texas' : '' }); o.from = from(); await runPay(); o.p = posted(); o.x = state.salaryVouchers.reduce((t, s) => { ['pf', 'esi', 'pt', 'tds', 'employerPF', 'employerESI'].forEach(k => t[k] = Math.round(((t[k] || 0) + (+s[k] || 0)) * 100) / 100); return t; }, {}); o.bal = state.vouchers.every(v => { const [d, k] = sums(v); return Math.abs(d - k) < 0.005; }); o.n = state.salaryVouchers.length; o.extra = state.salaryVouchers.every(s => !rbIsUs() && !rbIsGi() || (s.us || s.gi));
      if (rbIsGi()) { const mk = '2026-11', m = rbIsIe() ? ieMonthly(2026).find(x => x.mk === mk) : gbP32(2026).find(x => x.mk === mk); o.ret = m ? [m.tax, m.due] : null; } if (rbIsUs()) { const q = us941('2026-Q4'); o.ret = q.l12; o.fed = -((o.p['Federal Income Tax Withheld'] || 0) + (o.p['Social Security & Medicare Payable'] || 0)); } return o; }, c);
    const w = r.x ? WANT[c](r.x) : [];
    ok(() => r.n === 2 && r.bal && r.from === 'l_bank' && w.every(([n, a]) => Math.abs((r.p[n] || 0) + a) < 0.02) && !('Employer Contributions Payable' in r.p), `${c}: one payable for each authority, equal to the payslips; debit equals credit`, { ...r, w });
    if (c === 'United States') ok(() => r.extra && r.ret > 0 && Math.abs(r.ret - r.fed) < 0.05, 'United States: federal tax and FICA payable equal Form 941', r);
    if (c === 'Ireland') ok(() => r.extra && Math.abs(r.ret[1] + r.p['PAYE, USC & PRSI Payable (Revenue)']) < 0.02, 'Ireland: the Revenue payable equals the monthly statement', r);
  }
  await browser.close(); end(errors);
})();
