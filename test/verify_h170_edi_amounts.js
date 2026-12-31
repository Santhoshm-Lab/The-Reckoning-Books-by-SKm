// h170: Business Intelligence, Documents: the amounts are shown as amounts, never as page code. And a sentence about one bill or line speaks of one.
const { kit } = require('./h145-kit');
(async () => {
  const { page, done, eq, ok, errors } = await kit(process.argv[2], { viewport: { width: 1366, height: 900 } }); page.setDefaultTimeout(30000);
  await page.evaluate(async () => {
    window.day = aiToday(); await fresh({ co: { items: [], vouchers: [], ledgers: LL() } }); window.me = currentCompany.name;
    window.D = (kind, number, x) => edxPut(edxShape({ kind, number, date: day, currency: 'INR', ...x }), { dir: x.from === me ? 'out' : 'in' }).r;
    D('invoice', 'B1', { from: 'Beta', to: me, amount: '192000' }); D('order', 'P1', { from: me, to: 'Beta', amount: '500' }); D('invoice', 'B2', { from: 'Gamma', to: me, currency: 'USD', amount: '900.5' }); D('order', 'P2', { from: me, to: 'Gamma', currency: 'USD', amount: '1200' });
    const s = D('invoice', 'S1', { from: me, to: 'Customer One', amount: '1000' }); s.lnk = 'vS1'; state.vouchers.push({ id: 'vS1', date: day, type: 'Sales', narration: 'S1', entries: [{ ledgerId: 'l_cust', dr: 1000, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: 1000 }], ediDocumentId: s.id, invoiceNo: 'S1', reference: 'S1', createdAt: day + 'T08:00:00Z' });
    rbDataVersion++; edxRev++;
    window.clean = t => String(t).replace(/[\u2066-\u2069\u200e\u200f]/g, '').replace(/[\u00a0\u202f]/g, ' ').trim();
    window.lang = async l => { try { await rbSetLang(l); } catch (e) { } rbLang = l; bixUi.per = 'fy'; bixGo('edi'); await wait(150); };
    window.panel = () => { const h = bixT('Value of documents and value in the books'); return [...document.querySelectorAll('[data-bix-root] section')].find(s => s.textContent.includes(h)); };
    // currency, on the documents, in the books; sorted, because the words before them change with the language
    window.rows = () => [...panel().querySelectorAll('tbody tr')].map(r => [...r.children].slice(1).map(c => clean(c.innerText)).join(' / ')).sort();
    window.code = () => { const w = document.createTreeWalker(document.querySelector('[data-bix-root]'), NodeFilter.SHOW_TEXT), bad = []; let n; while ((n = w.nextNode())) if (/<\/?[a-z]+[ >]|data-no-tr|&(lt|gt|amp|quot|#\d+);/i.test(n.nodeValue)) bad.push(n.nodeValue.trim().slice(0, 80)); return bad; };
  });
  // worked out by hand: a bill of 1,92,000 and one of USD 900.50 that are not in the books, a sale of 1,000 that is, two orders that never are
  const want = ['INR / ₹1,000.00 / ₹1,000.00', 'INR / ₹1,92,000.00 / ₹0.00', 'INR / ₹500.00 / —', 'USD / USD 1,200.00 / —', 'USD / USD 900.50 / USD 0.00'];
  for (const l of ['en', 'ta', 'hi', 'ar', 'ru']) {
    await page.evaluate(l => lang(l), l);
    await eq(`${l}: rupees, dollars and the dash of the orders`, want, () => rows());
    await eq(`${l}: the first column is in this language too, also right after the language was changed`, true, () => { const w = [...panel().querySelectorAll('tbody tr')].map(r => clean(r.children[0].innerText)).sort(), n = (c, d) => clean(`${edxT(EDX_FAM[c])}, ${edxT(d).toLowerCase()}`); return JSON.stringify(w) === JSON.stringify([n('inv', 'Came in'), n('inv', 'Came in'), n('inv', 'Own documents'), n('ord', 'Own documents'), n('ord', 'Own documents')].sort()) || w; });
    await eq(`${l}: no page code is visible in any table or tile of the screen`, [], () => code());
  }
  await page.evaluate(() => lang('en'));
  await eq('no page code on any other part of Business Intelligence', [], () => { const bad = []; for (const [p] of BIX_PARTS) { bixGo(p); code().forEach(t => bad.push([p, t])); } bixGo('edi'); return bad; });
  await eq('a currency code that is page code itself stays harmless text', [0, true], () => { const r = edxLive().find(r => r.no === 'B2'), was = r.cur; r.cur = '<img src=x onerror="window.hurt=1">'; rbDataVersion++; edxRev++; bixGo('edi'); const p = panel(), o = [p.querySelectorAll('img').length, p.innerText.includes('<img')]; r.cur = was; rbDataVersion++; edxRev++; bixGo('edi'); return o; });

  // ---------- one bill, one line ----------
  const one = { en: ['1 line', '1 bill does not agree.', '1 budget line is more than 10% off'], ta: ['1 வரி', '1 பில் பொருந்தவில்லை.', '1 பட்ஜெட் வரி 10% க்கு மேல் விலகியுள்ளது'], hi: ['1 पंक्ति', '1 बिल मेल नहीं खाता।', '1 बजट पंक्ति 10% से ज़्यादा अलग है'], ar: ['سطر واحد', 'فاتورة واحدة غير متطابقة.', 'بند واحد من بنود الموازنة ينحرف أكثر من 10%'], ru: ['1 строка', '1 счёт не совпадает.', '1 строка бюджета отклоняется больше чем на 10%'] };
  for (const l in one) await eq(`${l}: one line, one bill, one budget line`, one[l], l => { const k = rbLang; rbLang = l; try { return [edxT('{n} lines', { n: 1 }), edxT('{n} bills do not agree.', { n: 1 }), bixT('{n} budget lines are more than 10% off', { n: 1 })].map(clean); } finally { rbLang = k; } }, l);
  await eq('none, two and eleven stay as they were', ['0 lines', '2 lines', '11 bills do not agree.', '2 budget lines are more than 10% off'], () => [edxT('{n} lines', { n: 0 }), edxT('{n} lines', { n: 2 }), edxT('{n} bills do not agree.', { n: 11 }), bixT('{n} budget lines are more than 10% off', { n: 2 })]);
  await eq('every sentence for one has five languages and keeps its other values', [], () => [...RB_ONE].filter(([k, r]) => ['en', 'ta', 'hi', 'ar', 'ru'].some(l => !r[l] || r[l] === k || k.includes('{b}') !== r[l].includes('{b}') || (l !== 'en' && /[a-z]{3}/.test(r[l].replace(/\{\w\}/g, '')))) || (r.en.match(/\b(bills|lines|are|have)\b/) && !/ordered/.test(r.en))).map(x => x[0]));
  await eq('the briefing of a company with one budget line off says so', true, async () => { await shop([], [PAY('2026-10-31', 'l_rent', 'l_bank', 9000)], { co: { budgets: [{ id: 'b1', fy: '2026-27', ledgerId: 'l_rent', amount: 6000 }] } }); bixGo('brief'); const t = document.querySelector('[data-bix-root]').innerText; return /1 budget line is more than 10% off/.test(t) && !/1 budget lines/.test(t); });
  ok(!errors.length, 'No error in the browser', errors.slice(0, 3)); await done();
})();
