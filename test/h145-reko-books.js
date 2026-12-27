// Two invented companies for the Reko tests: a homeware trader in India and a consulting business in the UAE. The clock stands at 23 December 2026.
const r2 = x => Math.round((x + Number.EPSILON) * 100) / 100;
function india() {
  const L = (id, name, group, opening = 0, x = {}) => ({ id, name, group, opening, ...x });
  const ledgers = [
    L('l_cash', 'Cash', 'cash', 80000), L('l_bank', 'HDFC Bank', 'bank', 900000), L('l_cap', 'Capital Account', 'cap', -980000),
    L('l_ocgst', 'Output CGST', 'duties', 0, { gstType: 'output_cgst' }), L('l_osgst', 'Output SGST', 'duties', 0, { gstType: 'output_sgst' }), L('l_oigst', 'Output IGST', 'duties', 0, { gstType: 'output_igst' }),
    L('l_icgst', 'Input CGST', 'ca', 0, { gstType: 'input_cgst' }), L('l_isgst', 'Input SGST', 'ca', 0, { gstType: 'input_sgst' }), L('l_iigst', 'Input IGST', 'ca', 0, { gstType: 'input_igst' }),
    L('l_sale', 'Sales Account', 'sales'), L('l_purc', 'Purchase Account', 'purch'), L('l_comp', 'Computers', 'fa'),
    L('l_rent', 'Office Rent', 'iexp'), L('l_elec', 'Electricity Expense', 'iexp'), L('l_tel', 'Internet & Telephone', 'iexp'), L('l_trav', 'Travel Expense', 'iexp'), L('l_bchg', 'Bank Charges', 'iexp'), L('l_sal', 'Employee Salary', 'iexp'),
    L('l_epf', 'Employer PF & ESI Contributions', 'iexp'), L('l_sdp', 'Salary Deductions Payable', 'curl'), L('l_ecp', 'Employer Contributions Payable', 'curl'),
    L('c_meera', 'Meera Stores', 'sundeb', 0, { creditDays: 30, state: 'Tamil Nadu', gstin: '33AABCM1234A1Z5' }),
    L('c_kumel', 'Kumar Electricals', 'sundeb', 0, { creditDays: 30, state: 'Tamil Nadu', gstin: '33AABCK1234A1Z5' }),
    L('c_kumen', 'Kumar Enterprises', 'sundeb', 0, { creditDays: 30, state: 'Tamil Nadu', gstin: '33AABCE1234A1Z5' }),
    L('c_lotus', 'Lotus Retail', 'sundeb', 0, { creditDays: 30, state: 'Karnataka', gstin: '29AABCL1234A1Z5' }),
    L('s_vel', 'Vel Industries', 'sundcr', 0, { creditDays: 30, state: 'Tamil Nadu', gstin: '33AABCV1234A1Z5' }),
    L('s_bal', 'Sri Balaji Metals', 'sundcr', 0, { creditDays: 30, state: 'Tamil Nadu', gstin: '33AABCB1234A1Z5' }),
    L('s_land', 'Anand Properties', 'sundcr', 0, { creditDays: 15 }),
  ];
  const items = [
    { id: 'i_ket', name: 'Steel Kettle', unit: 'PCS', group: 'Goods', hsn: '7323', rate: 600, gstRate: 18, openingQty: 0, openingRate: 0, reorderLevel: 40 },
    { id: 'i_fan', name: 'Table Fan', unit: 'PCS', group: 'Goods', hsn: '8414', rate: 1500, gstRate: 18, openingQty: 0, openingRate: 0, reorderLevel: 30 },
    { id: 'i_coo', name: 'Rice Cooker', unit: 'PCS', group: 'Goods', hsn: '8516', rate: 2100, gstRate: 18, openingQty: 0, openingRate: 0, reorderLevel: 10 },
  ];
  const cost = { i_ket: 400, i_fan: 1000, i_coo: 1500 }, price = { i_ket: 600, i_fan: 1500, i_coo: 2100 };
  const V = []; let n = 0; const add = (date, type, narration, entries, x) => { V.push({ id: 'in' + (++n), date, type, narration, entries: entries.map(([l, dr, cr]) => ({ ledgerId: l, dr: dr || 0, cr: cr || 0 })), createdAt: date + 'T05:00:00.000Z', ...x }); };
  let inv = 100;
  const sell = (date, c, lines) => { const t = r2(lines.reduce((s, [i, q]) => s + q * price[i], 0)), tax = r2(t * .18), ig = c === 'c_lotus';
    add(date, 'Sales', `Invoice ${++inv}`, [[c, t + tax], ['l_sale', 0, t], ...(ig ? [['l_oigst', 0, tax]] : [['l_ocgst', 0, tax / 2], ['l_osgst', 0, tax / 2]])], { items: lines.map(([itemId, qty]) => ({ itemId, name: items.find(i => i.id === itemId).name, qty, rate: price[itemId] })) }); return t + tax; };
  const buy = (date, s, lines) => { const t = r2(lines.reduce((a, [i, q]) => a + q * cost[i], 0)), tax = r2(t * .18);
    add(date, 'Purchase', `Bill from ${s === 's_vel' ? 'Vel Industries' : 'Sri Balaji Metals'}`, [['l_purc', t], ['l_icgst', tax / 2], ['l_isgst', tax / 2], [s, 0, t + tax]], { items: lines.map(([itemId, qty]) => ({ itemId, name: items.find(i => i.id === itemId).name, qty, rate: cost[itemId] })) }); return t + tax; };
  // month, kettles, fans, cookers sold; the goods are bought on the 3rd of the same month
  const P = [['2025-04', 60, 30, 20], ['2025-05', 60, 40, 20], ['2025-06', 50, 40, 20], ['2025-07', 50, 30, 30], ['2025-08', 60, 30, 30], ['2025-09', 70, 30, 30], ['2025-10', 90, 40, 40], ['2025-11', 80, 40, 30], ['2025-12', 70, 30, 30], ['2026-01', 60, 30, 30], ['2026-02', 60, 30, 20], ['2026-03', 80, 40, 40],
    ['2026-04', 80, 50, 30], ['2026-05', 80, 50, 30], ['2026-06', 70, 50, 30], ['2026-07', 70, 40, 40], ['2026-08', 80, 40, 40], ['2026-09', 80, 40, 40], ['2026-10', 110, 60, 50], ['2026-11', 130, 70, 60], ['2026-12', 60, 30, 20]];
  buy('2025-04-01', 's_vel', [['i_ket', 50], ['i_fan', 25], ['i_coo', 15]]); // stock to begin with
  add('2025-05-02', 'Payment', 'Paid Vel Industries', [['s_vel', 50 * 400 * 1.18 + 25 * 1000 * 1.18 + 15 * 1500 * 1.18], ['l_bank', 0, 50 * 400 * 1.18 + 25 * 1000 * 1.18 + 15 * 1500 * 1.18]]);
  const last = m => { const d = new Date(m + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return d.toISOString().slice(0, 10); };
  const nextM = m => { const d = new Date(m + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); };
  const OPEN = { 'c_lotus|2026-09': 1, 'c_kumel|2026-10': 1, 'c_kumel|2026-11': 1, 'c_kumen|2026-11': 1 }; // not paid
  P.forEach(([m, k, f, c], ix) => {
    const now = m === '2026-12', a = ix % 2 ? 's_vel' : 's_bal';
    const bill = now ? buy(m + '-03', a, [['i_ket', 30], ['i_fan', 30], ['i_coo', 20]]) : buy(m + '-03', a, [['i_ket', k], ['i_fan', f], ['i_coo', c]]);
    if (m < '2026-11') add(nextM(m) + '-02', 'Payment', `Paid ${a === 's_vel' ? 'Vel Industries' : 'Sri Balaji Metals'}`, [[a, bill], ['l_bank', 0, bill]]);
    const S = [['c_meera', '08', [['i_ket', k / 2], ['i_fan', f / 2]]], ['c_kumel', '14', [['i_ket', k / 2]]], ['c_kumen', '18', [['i_fan', f / 2]]], ['c_lotus', now ? '22' : '24', [['i_coo', c]]]];
    S.forEach(([cu, d, l]) => { const t = sell(`${m}-${d}`, cu, l); if (!now && !OPEN[cu + '|' + m]) add(`${nextM(m)}-${d === '08' ? '05' : d === '14' ? '12' : d === '18' ? '16' : '20'}`, 'Receipt', `Received from ${ledgers.find(x => x.id === cu).name}`, [['l_bank', t], [cu, 0, t]]); });
    // costs
    const y2 = m >= '2026-04';
    add(m + '-01', 'Payment', 'Office rent', [['l_rent', y2 ? 22000 : 20000], ['l_bank', 0, y2 ? 22000 : 20000]]);
    const el = 3000 + (ix % 4) * 500; add(m + '-10', 'Payment', 'Electricity bill', [['l_elec', el], ['l_cash', 0, el]]);
    add(m + '-11', 'Payment', 'Internet and telephone', [['l_tel', 1500], ['l_bank', 0, 1500]]);
    if (ix % 3 === 0) add(m + '-15', 'Payment', 'Travel to customer', [['l_trav', 4500], ['l_cash', 0, 4500]]);
    if (!now) add(last(m), 'Payment', 'Bank charges', [['l_bchg', 250], ['l_bank', 0, 250]]);
    if (!y2) add(last(m), 'Payment', 'Staff salaries', [['l_sal', 40000], ['l_bank', 0, 40000]]);
    if (ix % 4 === 3) add(m + '-20', 'Contra', 'Cash withdrawn from bank', [['l_cash', 20000], ['l_bank', 0, 20000]]);
  });
  add('2025-06-10', 'Payment', 'Bought two computers', [['l_comp', 60000], ['l_bank', 0, 60000]]);
  // one supplier bill for repairs-free rent of a store room, unpaid and late
  // payroll from April 2026
  const emps = [['e1', 'Divya Raman', 'Accounts', 24000, 6000, 1800], ['e2', 'Arun Selvam', 'Sales', 16000, 4000, 1200]];
  const employees = emps.map(([id, name, department, basic, hra, pf], i) => ({ id, code: 'EMP-00' + (i + 1), name, designation: department, department, employmentType: 'Full-time', joinDate: '2025-04-01', resignDate: null, active: true, salary: { basic, hra, allowances: 0, bonus: 0, pf, esi: 0, pt: 0, tds: 0, otherDeductions: 0, employerPF: pf, employerESI: 0 }, createdAt: '2025-04-01T05:00:00.000Z' }));
  const salaryVouchers = [];
  P.filter(p => p[0] >= '2026-04' && p[0] < '2026-12').forEach(([m]) => { emps.forEach(([id, name, , basic, hra, pf]) => { const net = basic + hra - pf;
    add(last(m), 'Journal', `Salary - ${name} - ${m}`, [['l_sal', basic + hra], ['l_epf', pf], ['l_bank', 0, net], ['l_sdp', 0, pf], ['l_ecp', 0, pf]]);
    salaryVouchers.push({ id: 'sal' + salaryVouchers.length, employeeId: id, month: m, basic, hra, allowances: 0, bonus: 0, pf, esi: 0, pt: 0, tds: 0, otherDeductions: 0, employerPF: pf, employerESI: 0, loanDeduction: 0, lopDays: 0, payableDays: 30, totalDaysInMonth: 30, netPay: net, voucherId: 'in' + n, generatedAt: last(m) + 'T09:00:00.000Z', payFromLedgerId: 'l_bank' }); }); });
  V.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  return { id: 'ai_in', name: 'Sample Homeware Traders', ownerId: 'u1', country: 'India', state: 'Tamil Nadu', gstin: '33AABCS1234A1Z5', fyStart: '2026-04-01', booksFrom: '2025-04-01', currencySymbol: '₹', ledgers, items, vouchers: V, employees, salaryVouchers };
}
function uae() {
  const L = (id, name, group, opening = 0, x = {}) => ({ id, name, group, opening, ...x });
  const ledgers = [L('l_cash', 'Petty Cash', 'cash', 5000), L('l_bank', 'Emirates NBD', 'bank', 200000), L('l_cap', 'Share Capital', 'cap', -205000),
    L('l_vat_out', 'Output VAT 5%', 'duties', 0, { vatType: 'output' }), L('l_vat_in', 'Input VAT 5% (recoverable)', 'ca', 0, { vatType: 'input' }), L('l_vat_fta', 'VAT Payable to FTA', 'duties', 0, { vatType: 'settlement' }),
    L('l_cons', 'Consulting Fees', 'sales'), L('l_train', 'Training Income', 'sales'), L('l_rent', 'Office Rent', 'iexp'), L('l_sal', 'Staff Salaries', 'iexp'), L('l_soft', 'Software Subscriptions', 'iexp'), L('l_mark', 'Marketing', 'iexp'), L('l_dewa', 'Electricity & Water', 'iexp'),
    L('c_palm', 'Palm Hotels LLC', 'sundeb', 0, { creditDays: 30 }), L('c_des', 'Desert Tech FZE', 'sundeb', 0, { creditDays: 30 }), L('c_oas', 'Oasis Clinic LLC', 'sundeb', 0, { creditDays: 30 }), L('s_cw', 'CoWork Space LLC', 'sundcr', 0, { creditDays: 15 }), L('s_ad', 'Bright Ads LLC', 'sundcr', 0, { creditDays: 30 })];
  const V = []; let n = 0; const add = (date, type, narration, e, x) => V.push({ id: 'ae' + (++n), date, type, narration, entries: e.map(([l, dr, cr]) => ({ ledgerId: l, dr: dr || 0, cr: cr || 0 })), createdAt: date + 'T05:00:00.000Z', ...x });
  const ms = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) ms.push(`${y}-${String(m).padStart(2, '0')}`);
  const next = m => { const d = new Date(m + '-01T00:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); };
  const vat = { vat: { t: 'std', em: 'Dubai' } };
  const inv = (d, c, l, t, paid) => { add(d, 'Sales', `Tax invoice ${n}`, [[c, r2(t * 1.05)], [l, 0, t], ['l_vat_out', 0, r2(t * .05)]], vat); if (paid) add(paid, 'Receipt', 'Received', [['l_bank', r2(t * 1.05)], [c, 0, r2(t * 1.05)]]); };
  ms.forEach((m, i) => { const y = m.slice(0, 4), now = m === '2026-12', b = y === '2025' ? 20000 : 26000;
    inv(m + '-05', 'c_palm', 'l_cons', b + (i % 3) * 1000, now || m === '2026-11' ? null : next(m) + '-04');
    inv(m + '-12', 'c_des', 'l_cons', 12000, now || m === '2026-08' ? null : m === '2026-09' ? null : next(m) + '-11'); // August and September never paid
    if (i % 3 === 1) inv(m + '-19', 'c_oas', 'l_train', 9000, next(m) + '-15');
    const bill = (d, s, l, t, paid) => { add(d, 'Purchase', 'Bill', [[l, t], ['l_vat_in', r2(t * .05)], [s, 0, r2(t * 1.05)]], vat); if (paid) add(paid, 'Payment', 'Paid bill', [[s, r2(t * 1.05)], ['l_bank', 0, r2(t * 1.05)]]); };
    bill(m + '-01', 's_cw', 'l_rent', 6000, now ? null : m + '-14');
    if (i % 2 === 0) bill(m + '-09', 's_ad', 'l_mark', 3000, m === '2026-11' ? null : next(m) + '-08');
    add(m + '-10', 'Payment', 'Software', [['l_soft', 800], ['l_vat_in', 40], ['l_bank', 0, 840]], vat);
    if (!now) add(m + '-28', 'Payment', 'Salaries', [['l_sal', 15000], ['l_bank', 0, 15000]]);
    if (!now) add(m + '-21', 'Payment', 'DEWA', [['l_dewa', 450], ['l_cash', 0, 450]]);
    if (i % 6 === 5 && !now) add(m + '-22', 'Contra', 'Cash from bank', [['l_cash', 3000], ['l_bank', 0, 3000]]); });
  V.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  return { id: 'ai_ae', name: 'Sample Advisory LLC', ownerId: 'u1', country: 'United Arab Emirates', fyStart: '2026-01-01', booksFrom: '2025-01-01', currencySymbol: 'AED', currencyFormalName: 'AED', fractionUnit: 'Fils', trn: '100000000000003', vatRegDate: '2025-01-01', vatPeriod: 'Q', vatStagger: 1, ledgers, items: [], vouchers: V };
}
module.exports = { india, uae, r2 };
