// Annual review: minus signs, counts, area names and GST differences; and when Reko answers with an official link.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.env.RB_FILE || process.argv[2]), { page, eq } = k;
  await page.evaluate(async () => {
    const tax = (id, date, type, rows, x) => ({ id, date, type, narration: id, createdAt: date + 'T08:00:00Z', entries: rows.map(([l, dr, cr]) => ({ ledgerId: l, dr, cr })), ...x });
    window.TX = tax;
    // April to March: a sale of 1,000 with CGST 90 and SGST 90 on the 12th of every month
    window.SALES = () => Array.from({ length: 12 }, (_, n) => tax('sale' + n, aiAddMonths('2025-04', n) + '-12', 'Sales', [['l_cust', 1180, 0], ['l_sale', 0, 1000], ['l_ocgst', 0, 90], ['l_osgst', 0, 90]]));
    window.CO = async (more, led = []) => { await fresh({ co: { country: 'India', constitution: 'Private Limited Company', gstin: '27ABCDE1234F1Z5', state: 'Maharashtra', booksFrom: '2025-04-01', fyStart: '2025-04-01', vouchers: [...SALES(), ...more], ledgers: LL().concat(led) } }); };
    window.OUT = () => rbYearBook(2025).sheets.Review.find(r => r[1] === 'Output differences')[2];
    window.PAID = (id, date, rows, type = 'Payment') => tax(id, date, type, rows);
    await CO([PAID('gstpay', '2025-05-20', [['l_ocgst', 90, 0], ['l_osgst', 90, 0], ['l_bank', 0, 180]])]);
  });

  // 1 minus signs and 5 counts, in the number format itself
  await eq('a credit balance keeps its minus sign', '−12,000.00', () => rbWorkValue(-12000));
  await eq('a debit balance has no sign', '12,000.00', () => rbWorkValue(12000));
  await eq('nothing is shown as minus zero', '0.00', () => rbWorkValue(-0.001));

  const read = async () => {
    await page.evaluate(() => { view = 'cos'; cosUi.tab = 'cc'; render(); });
    await page.locator('[data-rbyear]').selectOption('2025'); await page.locator('[data-cos=runindia]').click(); await page.locator('[data-rbpaper=csv]').waitFor();
    return page.evaluate(() => {
      const box = document.querySelector('[data-rbwork]'), cells = t => [...t.querySelectorAll('tbody tr')].map(r => [...r.cells].map(c => c.textContent.trim())), sheets = {};
      box.querySelectorAll('details').forEach(d => { const t = d.querySelector('table'); if (t) sheets[d.querySelector('summary').textContent.split(' · ')[0]] = { head: [...t.querySelectorAll('thead th')].map(h => h.textContent.trim()), rows: cells(t) }; });
      return { review: cells([...box.children].find(e => e.matches('.table-wrap')).querySelector('table')), sheets };
    });
  };
  const s = await read(), R = m => (s.review.find(r => r[1] === m) || [])[2], S = (n, h, i = 0) => { const t = s.sheets[n]; return t && t.rows[i] ? t.rows[i][t.head.indexOf(h)] : 'missing'; };
  const tb = s.sheets['Trial balance'].rows, bal = g => tb.filter(r => r[2] !== '0.00').map(r => r[2]);
  const groups = r => [...new Set(r.sheets['Trial balance'].rows.map(x => x[1]))].sort();
  await eq('h165: groups in the trial balance have their full names', ['Bank Accounts', 'Capital Account', 'Cash-in-Hand', 'Current Assets', 'Duties & Taxes', 'Indirect Expenses', 'Purchase Accounts', 'Sales Accounts', 'Sundry Creditors', 'Sundry Debtors'], groups(s));
  await eq('h165: no group codes in the file', [], () => { const codes = new Set(GROUPS.map(g => g.id)); return rbYearBook(2025).sheets['Trial balance'].slice(1).filter(r => codes.has(r[1])).map(r => r[1]); });
  await eq('h165: a group that is not known keeps what is stored', 'oldgroup', () => { const l = state.ledgers.find(x => x.id === 'l_rent'), g = l.group; l.group = 'oldgroup'; const r = rbYearBook(2025).sheets['Trial balance'].find(x => x[0] === 'Office Rent')[1]; l.group = g; return r; });
  await eq('trial balance on screen: Sales is a credit', true, tb.some(r => r[2] === '−12,000.00'));
  await eq('trial balance on screen: the customer is a debit', true, tb.some(r => r[2] === '14,160.00'));
  await eq('trial balance on screen adds up to nothing', 0, Math.round(bal().reduce((a, x) => a + (x[0] === '−' ? -1 : 1) * Number(x.replace(/[^\d.]/g, '')), 0) * 100));
  for (const m of ['Voucher exceptions', 'Output differences', 'HSN and SAC codes', 'Sales with output tax', 'Input review', 'Document checks', 'Quarter differences', 'Payroll flags', 'ROC deadlines tracked', 'Edit evidence gaps', 'Budget lines'])
    await eq('a count has no decimals: ' + m, true, /^\d[\d,]*$/.test(R(m)));
  await eq('twelve sales with tax are 12', '12', R('Sales with output tax'));
  for (const m of ['Debit less credit', 'Balance sheet difference', 'Cash difference', 'Closing ledger sum', 'Tax balance estimate']) await eq('an amount keeps two decimals: ' + m, true, /^−?[\d,]+\.\d\d$/.test(R(m)));
  await eq('year in Statements', ['2024', '2025'], [S('Statements', 'Start year'), S('Statements', 'Start year', 1)]);
  await eq('quarter and rows in Withholding', ['1', '0', '0.00'], [S('Withholding', 'Quarter'), S('Withholding', 'Rows'), S('Withholding', 'Tax')]);
  await eq('payslips and wages in Payroll', ['0', '0.00'], [S('Payroll', 'Slips'), S('Payroll', 'Gross')]);
  await eq('rates and values in HSN and SAC', ['18', '1,000.00'], [S('HSN and SAC', 'Rate'), S('HSN and SAC', 'Taxable')]);
  await eq('days, also below zero and in halves', ['−2', '1.5', '7'], () => [rbWorkValue(-2, 'Balance', ['', 'CL'], 'Leave today'), rbWorkValue(1.5, 'Taken', ['', 'CL'], 'Leave today'), rbWorkValue(7, 'Age', [], 'MSME')]);
  await eq('an opening amount of a block stays an amount', '5,000.00', () => rbWorkValue(5000, 'Opening', [], 'Depreciation'));

  // 4 area names, on screen and in every file
  await eq('no internal codes in the Area column', [], s.review.map(r => r[0]).filter(a => /^\d/.test(a) || !a));
  await eq('areas in plain words', ['Accounts', 'Company filings', 'Controls', 'E-invoice', 'GST', 'Income tax', 'MSME', 'Payroll', 'Planning', 'State rules', 'TDS and TCS'], [...new Set(s.review.map(r => r[0]))].sort());
  const [csv] = await Promise.all([page.waitForEvent('download'), page.locator('[data-rbpaper=csv]').click()]), text = require('fs').readFileSync(await csv.path(), 'utf8');
  await eq('no codes in the CSV file', false, /\b9[A-K]\b/.test(text.split(/\r?\n/).filter(l => /^"?Review"?,/.test(l)).join('\n')));
  await eq('the CSV file keeps plain numbers', true, /-12000\b/.test(text));
  await eq('print and PDF show the sign, the counts and the names', [true, true, false], async () => {
    const keep = inxPrint; let html = ''; inxPrint = (t, h) => { html = h; }; try { rbWorkExport(rbYearBook(2025), 'print'); } finally { inxPrint = keep; }
    return [html.includes('<td>−12,000.00</td>'), html.includes('<td>Sales with output tax</td><td>12</td>'), /<td>9[A-K]<\/td>/.test(html)];
  });
  // this screen is for Indian companies only, which are offered English, Tamil and Hindi
  for (const lang of ['ta', 'hi']) {
    await page.evaluate(async l => { await rbSetLang(l); }, lang); await page.waitForTimeout(300);
    const now = await read(), areas = now.review.map(r => r[0]);
    const tb2 = now.sheets[lang === 'ta' ? 'இருப்பாய்வு' : 'ट्रायल बैलेंस'];
    await eq('h165: group names are translated: ' + lang, [], [...new Set(tb2.rows.map(x => x[1]))].filter(g => /^[A-Za-z &-]+$/.test(g)));
    await eq('area names are translated: ' + lang, [], [...new Set(areas)].filter(a => /^[A-Za-z -]+$/.test(a) && !['GST', 'MSME', 'E-invoice'].includes(a)));
  }
  await page.evaluate(async () => { await rbSetLang('en'); });

  // 3 GST payments and set-offs are not differences, everything else still is
  await eq('a GST payment from the bank', 0, () => OUT());
  const month = (rows, type, led) => page.evaluate(async ([rows, type, led]) => { await CO([PAID('x', '2025-06-20', rows, type)], led); return [OUT(), rbYearBook(2025).sheets['GST monthly'].slice(1).filter(r => r[r.length - 1]).map(r => [r[0], r[r.length - 1]])]; }, [rows, type, led || []]);
  await eq('a set-off against input credit', [0, []], await month([['l_ocgst', 90, 0], ['l_osgst', 90, 0], ['l_icgst', 0, 90], ['l_isgst', 0, 90]], 'Journal'));
  await eq('set-off, bank and late fee in one payment', [0, []], await month([['l_ocgst', 90, 0], ['l_osgst', 90, 0], ['l_rent', 50, 0], ['l_icgst', 0, 60], ['l_bank', 0, 170]], 'Payment'));
  await eq('a payment through a GST payable ledger', [0, []], await month([['l_ocgst', 90, 0], ['l_osgst', 90, 0], ['l_gstpay', 0, 180]], 'Journal', [{ id: 'l_gstpay', name: 'GST Payable', group: 'duties', opening: 0 }]));
  await eq('output tax moved to income is a difference', [1, [['2025-06', -90]]], await month([['l_ocgst', 90, 0], ['l_sale', 0, 90]], 'Journal'));
  await eq('output tax given back to a customer is a difference', [1, [['2025-06', -90]]], await month([['l_ocgst', 90, 0], ['l_cust', 0, 90]], 'Journal'));
  await eq('output tax booked outside a sale is a difference', [1, [['2025-06', 45]]], await month([['l_cust', 45, 0], ['l_ocgst', 0, 45]], 'Journal'));
  await eq('reverse charge has its own column and is no difference', [0, []], await month([['l_purc', 1000, 0], ['l_icgst', 90, 0], ['l_isgst', 90, 0], ['l_supp', 0, 1000], ['l_ocgst', 0, 90], ['l_osgst', 0, 90]], 'Purchase'));
  await eq('the raw ledger difference stays in the sheet', [180, true], () => { const m = rbYearBook(2025).sheets['GST monthly'], r = m.find(r => r[0] === '2025-06'); return [r[4], m[0][4] === 'Ledger less 1']; });
  await eq('GST monthly keeps its first ten columns', 'Month,Ledger output,GSTR-1 draft,3B outward draft,Ledger less 1,1 less 3B,Input,RCM,Cash estimate,Fixes', () => rbYearBook(2025).sheets['GST monthly'][0].slice(0, 10).join());

  // 2 Reko: the official link only for a question about the official source
  const link = q => page.evaluate(q => { const a = abAnswer(q, {}); return !!(a && a.value === 'Official reference'); }, q);
  for (const q of ['Official reference for TDS', 'What is the official source for GST?', 'official guidance on e-invoice', 'Official link for MSME', 'GST source', 'TDS reference', 'Show me the reference for GSTR-2B', 'Where is the source of the TDS rules?', 'official reference for TDS on rent'])
    await eq('official link: ' + q, true, await link(q));
  for (const q of ['What is the source of the GST figure?', 'How much TDS was deducted at source this month?', 'tax deducted at source TDS total', 'Show GST invoices with reference 12', 'GST reference number', 'What is the reference number of my GST payment?', 'official GST reference number of invoice 12', 'Source of GST income by customer', 'TDS payable by source ledger', 'Which source has the most GST?'])
    await eq('answer from the books: ' + q, false, await link(q));
  await k.done();
})().catch(e => { console.error(e); process.exit(1); });
