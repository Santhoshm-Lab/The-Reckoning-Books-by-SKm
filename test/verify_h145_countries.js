// h145 — companies outside India: the printed invoice shows the tax of the country and adds up to the voucher (UK, Ireland, USA), the till works there
// and empties when another company is opened, the AI Accountant speaks of the country's own taxes and warns only when tax is really missing, and the
// statements carry the country's own currency and law, on the screen, in print and in the Excel file.
const FILE = process.env.RB_FILE || process.argv[2]; const { kit } = require('./h145-kit');
const DEMOS = ['co_demo', 'co_uaedemo', 'co_kedemo', 'co_bwdemo', 'co_ghdemo', 'co_ngdemo', 'co_sademo', 'co_rudemo', 'co_usdemo', 'co_ukdemo', 'co_iedemo'];
const CUR = { co_kedemo: 'KES', co_bwdemo: 'BWP', co_ghdemo: 'GHS', co_ngdemo: 'NGN', co_sademo: 'SAR', co_rudemo: 'RUB', co_usdemo: 'USD', co_ukdemo: 'GBP', co_iedemo: 'EUR', co_uaedemo: 'AED', co_demo: 'AED' };
const LOCAL = [['United Kingdom', { currencySymbol: '£', currencyFormalName: 'GBP', giVatOn: true, gbVrn: 'GB123456789' }, '£', 'gi_vat_out', 20], ['Ireland', { currencySymbol: '€', currencyFormalName: 'EUR', giVatOn: true, ieVat: 'IE1234567T' }, '€', 'gi_vat_out', 23], ['United States of America', { currencySymbol: '$', currencyFormalName: 'USD', state: 'Texas', usState: 'TX' }, '$', 'us_st_pay', 8.25]];
(async () => {
  const { page, ok, eq, done } = await kit(FILE);
  await page.evaluate(() => {
    window.INDIAN = /GSTR|GSTIN|\bGST\b|\bTDS\b|\bTCS\b|MSME|194[A-Z]|43B|40A|\b[CSI]GST\b|\bUAN\b|Schedule III|ICAI as|234C|₹|Indian/; // words of Indian law
    window.abroad = async (country, x, more) => { await fresh({ co: { country, ...x, booksFrom: '2026-01-01', fyStart: '2026-01-01', vouchers: [], items: [{ id: 'i1', name: 'Test Lamp', unit: 'EA', rate: 100, openingQty: 50, openingRate: 60 }], ...more } }); modal = null; };
    window.paper = id => { const h = invoiceHTMLForVoucher(id), d = new DOMParser().parseFromString(h || '', 'text/html'); d.querySelectorAll('td,th,div,span,b,p').forEach(e => e.append(' ')); d.querySelectorAll('style').forEach(e => e.remove()); return d.body.textContent.replace(/\s+/g, ' '); };
  });
  // ---------- the printed invoice ----------
  for (const [country, x, sym, taxId, rate] of LOCAL) {
    const us = sym === '$', tax = us ? 82.5 : rate * 10, R = await page.evaluate(async ([country, x, taxId, tax, rate, us]) => {
      const S = (id, type, cust, sale, k) => ({ id, date: '2026-12-10', type, narration: 'Lamps for the shop', items: k ? [{ itemId: 'i1', qty: 10, rate: 100 }] : [], entries: [{ ledgerId: cust, [type === 'Sales' ? 'dr' : 'cr']: 1000 + tax, [type === 'Sales' ? 'cr' : 'dr']: 0 }, { ledgerId: sale, [type === 'Sales' ? 'cr' : 'dr']: 1000, [type === 'Sales' ? 'dr' : 'cr']: 0 }, { ledgerId: taxId, [type === 'Sales' ? 'cr' : 'dr']: tax, [type === 'Sales' ? 'dr' : 'cr']: 0 }], vat: us ? { us: 1, st: 'TX', rate, base: 1000, ex: 0, tax, mode: 'collect' } : { gi: 1, t: 'std', rate, net: 1000, vat: tax }, createdAt: '2026-12-10T05:00:00Z' });
      const Z = { ...S('z1', 'Sales', 'l_cust', 'l_sale', 1), vat: us ? { us: 1, st: 'TX', rate: 0, base: 0, ex: 1000, tax: 0, exr: 'Resale certificate' } : { gi: 1, t: 'zero', rate: 0, net: 1000, vat: 0 } }; Z.entries = Z.entries.slice(0, 2).map(e => ({ ...e, dr: e.dr ? 1000 : 0, cr: e.cr ? 1000 : 0 }));
      await abroad(country, x, { vouchers: [S('s1', 'Sales', 'l_cust', 'l_sale', 1), S('s2', 'Sales', 'l_cust', 'l_sale', 0), S('c1', 'Credit Note', 'l_cust', 'l_sale', 0), Z] }); return ['s1', 's2', 'c1', 'z1'].map(paper);
    }, [country, x, taxId, tax, rate, us]);
    const M = n => sym + n.toLocaleString('en-US', { minimumFractionDigits: 2 }), has = (t, ...w) => w.filter(y => !t.includes(y));
    ok(!has(R[0], M(1000), M(tax), M(1000 + tax), rate + '%', 'Test Lamp', ...(us ? ['Sales tax', 'Subtotal'] : ['VAT INVOICE', x.gbVrn || x.ieVat])).length, `${country}: the invoice shows net, tax, tax number and total`, { missing: has(R[0], M(1000), M(tax), M(1000 + tax), rate + '%'), text: R[0].slice(0, 500) });
    ok(!R.some(t => /HSN|SAC|GST|₹|No vat on this|undefined|NaN/i.test(t)), `${country}: no Indian column or word on it`, R.map(t => (t.match(/.{20}(HSN|SAC|GST|₹|No vat on this|undefined|NaN).{20}/i) || [''])[0]));
    ok(/CREDIT NOTE/.test(R[2]) && !has(R[2], M(1000), M(tax), M(1000 + tax)).length, `${country}: a credit note prints the same way`, R[2].slice(0, 400));
    ok(R[3].includes(M(1000)) && !R[3].includes(M(tax)) && (us ? /No sales tax charged.*Resale/ : /Zero-rated/).test(R[3]), `${country}: a sale without tax says why`, R[3].slice(-400));
  }
  // a rate that does not divide evenly: the lines still add up to the voucher
  await eq('UK: three lines with odd amounts add up to the voucher to the penny', [100.01, 20.0, 120.01, 100.01, 20.0], async () => {
    await abroad('United Kingdom', { currencySymbol: '£', currencyFormalName: 'GBP', giVatOn: true, gbVrn: 'GB123456789' }, { vouchers: [{ id: 's1', date: '2026-12-10', type: 'Sales', narration: '', items: [1, 2, 3].map(() => ({ itemId: 'i1', qty: 3, rate: 11.1122 })), entries: [{ ledgerId: 'l_cust', dr: 120.01, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: 100.01 }, { ledgerId: 'gi_vat_out', dr: 0, cr: 20 }], vat: { gi: 1, t: 'std', rate: 20 }, createdAt: '2026-12-10T05:00:00Z' }] });
    const I = rbLtInvoice(state.vouchers[0]), s = k => r2(I.lines.reduce((a, l) => a + l[k], 0)); return [I.net, I.tax, I.total, s('net'), s('tax')]; });
  await eq('UK: a company that is not registered for VAT prints a plain invoice', [true, false, true], async () => {
    await abroad('United Kingdom', { currencySymbol: '£', currencyFormalName: 'GBP', giVatOn: false }, { vouchers: [{ id: 's1', date: '2026-12-10', type: 'Sales', narration: '', entries: [{ ledgerId: 'l_cust', dr: 100, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: 100 }], createdAt: '2026-12-10T05:00:00Z' }] }); const t = paper('s1'); return [/£100\.00/.test(t), /VAT INVOICE|VAT %|VAT number/.test(t), /Not registered for VAT/.test(t)]; });
  // ---------- the till ----------
  const lamp = async () => { await page.locator('#mainContent button:visible', { hasText: 'Test Lamp' }).first().click(); await page.waitForTimeout(150); };
  for (const [country, x, sym, taxId, rate] of LOCAL) {
    await page.evaluate(async ([c, x]) => { await abroad(c, x); if (rbIsUs()) { const h = usHomeState(); const T = usTax(); T.reg[h] = { ...(T.reg[h] || {}), on: true, rate: 8.25 }; } goToTab('pos'); }, [country, x]); await page.waitForTimeout(150); await lamp();
    const seen = await page.evaluate(() => main().innerText); await page.click('#posCompleteSale'); await page.waitForTimeout(700);
    const got = await page.evaluate(async t => { const V = (await db1()).vouchers, E = V.flatMap(v => v.entries); modal = null; return { n: V.filter(v => v.type === 'Sales').length, tax: r2(E.filter(e => e.ledgerId === t).reduce((a, e) => a + (+e.cr || 0), 0)), diff: r2(E.reduce((a, e) => a + (+e.dr || 0) - (+e.cr || 0), 0)), indian: E.some(e => GST_LEDGER_IDS.has(e.ledgerId)), said: said.slice(-2) }; }, taxId);
    ok(got.n === 1 && got.diff === 0 && !got.indian && (sym === '$' ? got.tax > 5 && got.tax < 11 : got.tax === rate) && !/CGST|SGST|GST/.test(seen), `${country}: a sale at the till is saved with the tax of the country`, { got, seen: (seen.match(/.*GST.*/) || [''])[0] });
  }
  await eq('the till is empty after another company is opened', [true, false, 0], async () => { await fresh({ co: { vouchers: [], items: [{ id: 'i1', name: 'Test Lamp', unit: 'Nos', rate: 100, openingQty: 50, openingRate: 60 }] } }); goToTab('pos'); await wait(100);
    [...document.querySelectorAll('#mainContent button')].find(b => /Test Lamp/.test(b.innerText)).click(); await wait(150); const a = /Test Lamp/.test(document.querySelector('#posCartLines').innerText); await go('co2'); goToTab('pos'); await wait(200); const c = document.querySelector('#posCartLines'); return [a, /Test Lamp/.test(c ? c.innerText : ''), ((pos && pos.items) || []).length]; });
  // ---------- advice of the country ----------
  await page.evaluate(async () => { __fsStore.users = { a1: { id: 'a1', name: 'Asha', username: 'asha', role: 'admin', plan: 'paid', planExpiry: '2099-01-01' } }; currentUser = { ...__fsStore.users.a1, isAdmin: true }; await ensureSkDemoCompany(); await loadFeatureFlags(); await loadCompanies(); });
  const missing = {}, words = {}, law = {}, warn = {};
  for (const id of DEMOS) {
    const r = await page.evaluate(async ([id, cur]) => {
      const c = companies.find(c => c.id === id); if (!c) return null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; const out = { words: [], law: [] };
      const look = (n, t) => { const m = t.match(new RegExp('.{0,40}(' + INDIAN.source + ').{0,30}')); if (m) out.words.push(n + ': ' + m[0]); };
      for (const t of ['home', 'watch', 'tax', 'yearend', 'close', 'brief', 'bills', 'autopilot', 'credit']) { aiTab = t; view = 'ai'; aiUi.ye.sub = 'check'; render(); await wait(30); look(t, main().innerText); if (t === 'yearend') for (const s of ['notes', 'audit']) { aiUi.ye.sub = s; render(); look(t + ' ' + s, main().innerText); } }
      out.warn = aiWatch().filter(w => w.kind === 'gst').filter(w => { const v = state.vouchers.find(v => v.id === w.ids[0]); return !v || v.entries.some(e => /vat|tax/i.test((ledgerOf(e.ledgerId) || {}).name || '') && +e.dr > 0); }).length; out.cash = aiWatch().filter(w => w.kind === 'cash40a').length;
      look('auditor file', JSON.stringify(aiYeSchedules(aiYeFy())));
      for (const [rep, kind] of [['incomeStatement', 'pl'], ['balanceSheet', 'bs']]) { let printed = ''; const P = printHTMLDocument; printHTMLDocument = h => { printed = h; }; try { uaeIfrsPrint(kind); } finally { printHTMLDocument = P; }
        const T = { screen: show('reports', rep), print: printed, excel: JSON.stringify(uaeIfrsAoa(kind)) }; for (const k in T) { if (!T[k].includes(cur)) out.law.push(`${kind} ${k}: ${cur} missing`); if (cur !== 'AED') { const m = T[k].match(/.{0,30}(\bAED\b|Dirham|\bUAE\b).{0,20}/); if (m) out.law.push(`${kind} ${k}: ${m[0]}`); } } }
      return out; }, [id, CUR[id]]);
    if (!r) { missing[id] = 1; continue; } if (r.words.length) words[id] = r.words; if (r.law.length) law[id] = r.law; if (r.warn || r.cash) warn[id] = [r.warn, r.cash];
  }
  ok(Object.keys(missing).length <= 1, 'the sample companies of every country open', missing);
  ok(!Object.keys(warn).length, 'no warning of missing tax for a bill that has it, and no Indian cash limit abroad', warn);
  ok(!Object.keys(words).length, 'the AI Accountant uses no Indian tax word outside India', words);
  ok(!Object.keys(law).length, 'statements carry the currency and law of the country, on the screen, in print and in Excel', law);
  await eq('a bill without VAT from a registered supplier is still pointed out, with the word of the country', [1, 'VAT missing on a bill'], async () => {
    await abroad('Kenya', { currencySymbol: 'KSh', currencyFormalName: 'KES', afPin: 'P051234567X', afVatOn: true }, { ledgers: LL().map(l => l.id === 'l_supp' ? { ...l, gstin: 'P051111111A' } : l), vouchers: [{ id: 'p1', date: '2026-12-01', type: 'Purchase', narration: 'Paper', entries: [{ ledgerId: 'l_purc', dr: 5000, cr: 0 }, { ledgerId: 'l_supp', dr: 0, cr: 5000 }], createdAt: '2026-12-01T05:00:00Z' }] }); aiTab = 'watch'; view = 'ai'; render(); return [aiWatch().filter(w => w.kind === 'gst').length, (main().innerText.match(/[A-Z]+ missing on a bill/i) || [''])[0].replace(/^VAT MISSING ON A BILL$/, 'VAT missing on a bill')]; });
  await eq('India keeps its own checks', [1, 1, true], async () => { await fresh({ co: { gstin: '33ABCDE1234F1Z5', ledgers: LL().map(l => l.id === 'l_supp' ? { ...l, gstin: '33AAAAA0000A1Z5' } : l), vouchers: [{ id: 'p1', date: '2026-12-01', type: 'Purchase', narration: 'Paper', entries: [{ ledgerId: 'l_purc', dr: 5000, cr: 0 }, { ledgerId: 'l_supp', dr: 0, cr: 5000 }], createdAt: '2026-12-01T05:00:00Z' }, { id: 'c1', date: '2026-12-02', type: 'Payment', narration: 'Paid', entries: [{ ledgerId: 'l_supp', dr: 12000, cr: 0 }, { ledgerId: 'l_cash', dr: 0, cr: 12000 }], createdAt: '2026-12-02T05:00:00Z' }] } }); aiTab = 'tax'; view = 'ai'; render(); const w = aiWatch(); return [w.filter(x => x.kind === 'gst').length, w.filter(x => x.kind === 'cash40a').length, /GSTR-2B/.test(main().innerText) && /TDS check/.test(main().innerText)]; });
  // the year-end tax entry is the country's own one
  await eq('UK: the year-end tax entry books the corporation tax once', [true, 0, 'ok'], async () => { currentUser = { ...currentUser, role: 'admin', isAdmin: true }; await ensureSkDemoCompany(); await loadCompanies(); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id === 'co_ukdemo')))); modal = null; aiTab = 'yearend'; view = 'ai'; aiUi.ye.sub = 'check'; render(); const fy = aiYeFy(), before = aiYeTax(fy); if (Math.abs(before.delta) >= 1) { await before.post(); } const a = aiYeTax(fy); return [a.est >= 0, Math.round(a.delta), aiYeChecklist(fy).items.find(i => i.key === 'tax').status]; });
  // a reminder about 2025 is for a business that was there in 2025
  await page.clock.setFixedTime(new Date('2026-12-28T09:00:00Z'));
  await eq('Kenya: the reminder about tax up to 2025 is only for a business that existed then', [0, 1], async () => { const out = []; for (const inc of ['2026-12-01', '2019-04-01']) { await abroad('Kenya', { currencySymbol: 'KSh', currencyFormalName: 'KES', incorporationDate: inc }, { ledgers: LL().map(l => ({ ...l, opening: 0 })), vouchers: [] }); out.push(calendarAttentionEvents().filter(e => /amnesty/i.test(e.title)).length); } return out; });
  await done();
})().catch(e => { console.error(e); process.exit(1); });
