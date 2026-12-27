// Every country's returns are in one list: the tax screen, Compliance OS, the calendar, the dashboard score, Financial OS
// and Reko show the same late returns, and the same GST late fee.
const { books, counter } = require('./voucher-books'), { demos } = require('./demos');
const FILE = process.argv[2] || process.env.RB_FILE;
// company settings, and the returns that are late on 27 December 2026 when nothing was filed since January (India: April)
const CO = [
  ['India', { gstin: '27ABCDE1234F1Z5', state: 'Maharashtra', booksFrom: '2026-04-01', fyStart: '2026-04-01' }, 16],            // GSTR-1 and GSTR-3B, April to November
  ['United Arab Emirates', { trn: '100123456700003', vatRegDate: '2026-01-01' }, 3],                                            // three quarters, 28 days
  ['Kenya', { afVatOn: true, afVatFrom: '2026-01-01', afPin: 'P051234567A' }, 11],                                              // monthly, the 20th
  ['Botswana', { afVatOn: true, afVatFrom: '2026-01-01', afVatCat: 'C' }, null],
  ['Ghana', { afVatOn: true, afVatFrom: '2026-01-01' }, 10],                                                                    // monthly, last working day of the next month
  ['Russia', { afVatOn: true, afVatFrom: '2026-01-01' }, 3],                                                                    // three quarters
  ['Saudi Arabia', { afVatOn: true, afVatFrom: '2026-01-01' }, 3],                                                              // three quarters
  ['Nigeria', { afVatOn: true, afVatFrom: '2026-01-01' }, 11],                                                                  // monthly, the 21st
  ['United Kingdom', { giVatOn: true, gbVrn: 'GB123456789' }, 3],                                                               // three quarters, one month and seven days
  ['Ireland', { giVatOn: true, ieVat: 'IE1234567T' }, 5],                                                                       // two months, the 23rd
  ['United States', { usTax: { reg: { TX: { on: true, from: '2026-01-01', freq: 'monthly', dueDay: 20 } } } }, 11],             // Texas, monthly, the 20th
];
(async () => {
  const c = counter(), B = await books(FILE), p = B.page; p.setDefaultTimeout(8000); await p.clock.setFixedTime(new Date('2026-12-27T10:00:00'));
  await p.evaluate(() => {
    window.RET = /VAT|GSTR|sales tax return|CMP-08/i;
    window.vat = o => RET.test(o.title) && !/instal|part \d/i.test(o.title);
    window.taxScreen = () => { if (rbIsIndia()) return gstccReturns().filter(o => o.status === 'overdue').length;
      const h = rbIsUae() ? uaeVatHome() : rbIsUs() ? usTaxHome() : rbIsGi() ? giTaxHome() : afTaxHome(), d = document.createElement('div'); d.innerHTML = h; return [...d.querySelectorAll('.uae-att li')].filter(li => /overdue by/i.test(li.textContent)).length; };
    window.seen = () => { try { rbMemo.clear(); } catch (e) { } const over = cosObligations().filter(o => o.status === 'overdue');
      return { tax: taxScreen(), cos: over.filter(vat).length, cal: calendarAttentionEvents().filter(e => e.severity === 'overdue' && vat(e)).length, score: +((aiHealth().parts.find(x => x.k === 'gst') || {}).tip || '').match(/(\d+) past due|$/)[1] || 0, fos: fosObl().filter(o => o.status === 'overdue' && vat(o)).length,
        all: [over.length, cosScore().over.length, +(aiChatAnswer('which filings are overdue filings').text.match(/: (\d+) overdue/) || [])[1]] }; };
    window.year = from => { const L = []; for (let m = from; m <= 11; m++) L.push({ ...V('s' + m, 11800, { type: 'Sales', date: `2026-${String(m).padStart(2, '0')}-10`, narration: 'Sale ' + m }), entries: [{ ledgerId: 'l_cust', dr: 11800, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: 10000 }, { ledgerId: 'l_ocgst', dr: 0, cr: 900 }, { ledgerId: 'l_osgst', dr: 0, cr: 900 }] }); return L; };
    window.tap = async s => { const b = document.querySelector(s); if (!b) return false; b.click(); await wait(250); return true; };
  });
  for (const [country, x, want] of CO) {
    const r = await p.evaluate(async ([country, x]) => {
      const ind = country === 'India', L = year(ind ? 4 : 1); if (!ind) L.forEach(v => { v.entries = [{ ledgerId: 'l_cust', dr: 11800, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: 11800 }]; });
      await fresh({ co: { country, booksFrom: '2026-01-01', fyStart: '2026-01-01', ...x, vouchers: L } });
      const out = { a: seen() };
      // the oldest late return marked done in Compliance OS counts as filed everywhere, and Undo brings it back
      goToTab('cos'); cosUi.f = 'overdue'; render(); await wait(150);
      const o = cosObligations().find(o => o.status === 'overdue' && vat(o)); out.key = !!o; if (!o) return out;
      out.did = await tap(`[data-cos="done"][data-k="${CSS.escape(o.key)}"]`); out.b = seen(); const kept = JSON.stringify((await db1()).cosx || {}).includes(o.key); out.kept = kept;
      cosUi.f = 'done'; render(); await wait(100); await tap(`[data-cos="undone"][data-k="${CSS.escape(o.key)}"]`); out.d = seen();
      return out;
    }, [country, x]);
    const same = s => s && s.tax === s.cos && s.cos === s.cal && s.cal === s.score && s.score === s.fos, n = want == null ? r.a.tax : want;
    c.ok(n > 0 && r.a.tax === n && same(r.a), `${country}: ${n} late returns on the tax screen, in Compliance OS, the calendar, the dashboard score and Financial OS`, r.a);
    c.ok(r.a.all[0] > 0 && r.a.all[0] === r.a.all[1] && r.a.all[1] === r.a.all[2], `${country}: Reko says the same number of late filings as Compliance OS`, r.a.all);
    c.ok(r.did && r.kept && same(r.b) && r.b.tax === n - 1, `${country}: marked done in Compliance OS is filed on every screen`, r.b);
    c.ok(same(r.d) && r.d.tax === n, `${country}: Undo brings it back on every screen`, r.d);
  }
  // filed on the tax screen, undone on the tax screen
  const u = await p.evaluate(async () => {
    const out = {}; await fresh({ co: { country: 'Kenya', booksFrom: '2026-01-01', fyStart: '2026-01-01', afVatOn: true, afVatFrom: '2026-01-01', vouchers: year(1).map(v => ({ ...v, entries: [{ ledgerId: 'l_cust', dr: 11800, cr: 0 }, { ledgerId: 'l_sale', dr: 0, cr: 11800 }] })) } });
    const first = cosObligations().find(o => o.status === 'overdue' && vat(o)); goToTab('cos'); cosUi.f = 'overdue'; render(); await wait(150); if (first) await tap(`[data-cos="done"][data-k="${CSS.escape(first.key)}"]`);
    goToTab('aftax'); afUi.vt = 'vat'; afUi.per = afVatPeriods(36).find(q => first && q.due === first.due)?.key || ''; render(); await wait(150); out.undo = !!document.getElementById('afUnfile'); await tap('#afUnfile'); out.a = seen();
    render(); await wait(100); out.file = await tap('#afFile'); out.b = seen(); await wait(400); const d = await db1(); out.st = Object.keys(((d.afTax || {}).filed) || {}).length; out.keys = Object.keys(d).filter(k => /tax/i.test(k)); out.said = said.slice(-3); return out;
  });
  c.ok(u.undo && u.a.tax === 11 && u.a.cos === 11, 'Kenya: Undo on the return screen also takes back the mark from Compliance OS', u);
  c.ok(u.file && u.b.tax === 10 && u.b.cos === 10 && u.b.cal === 10 && u.st === 1, 'Kenya: filed on the return screen is done in Compliance OS and the calendar', u);
  // the date filings are tracked from, set in Compliance OS, counts everywhere
  const t = await p.evaluate(async () => { const s = cosS(); s.from = '2026-09-01'; await cosSave(); const a = seen(); delete s.from; await cosSave(); return { a, b: seen() }; });
  c.ok(t.a.tax === t.a.cos && t.a.cos === t.a.cal && t.a.tax === 4 && t.b.tax === t.b.cos && t.b.tax === 10, '"Track filings from" gives the same shorter list on every screen, and can be taken back', t);

  // GST late fee: one calculation
  const g = await p.evaluate(async () => {
    await fresh({ co: { gstin: '27ABCDE1234F1Z5', state: 'Maharashtra', vouchers: year(4) } }); const L = gstccReturns().filter(o => o.status === 'overdue'), sum = L.reduce((s, o) => s + o.fee + o.interest, 0), S = cosScore();
    goToTab('cos'); render(); await wait(150); const txt = (document.querySelector('.cos-pen') || {}).textContent || '', cos = cosObligations().filter(o => o.status === 'overdue' && /GSTR/.test(o.title));
    return { n: L.length, fee: L.reduce((s, o) => s + o.fee, 0), sum: Math.round(sum), cos: Math.round(S.pen['₹'] || 0), txt, max: Math.max(...L.map(o => o.fee)), tier: gstccSettings().aato, row: cos[0] && cos[0].pen, one: L.map(o => [o.form, o.late, o.fee]).slice(0, 3) };
  });
  c.ok(g.n === 16 && g.sum > 0 && g.cos === g.sum, 'the GST screen and Compliance OS show the same late fee and interest', g);
  c.ok(g.max <= 10000 && /₹/.test(g.txt), 'the fee stops at the legal maximum', g);
  await p.evaluate(async () => { gstccData().settings.aato = 'lt1.5'; await saveGstCompliance(); });
  const g2 = await p.evaluate(() => { const L = gstccReturns().filter(o => o.status === 'overdue'); return { fees: L.filter(o => o.late > 60).map(o => o.fee), sum: Math.round(L.reduce((s, o) => s + o.fee + o.interest, 0)), cos: Math.round(cosScore().pen['₹'] || 0), pen: (cosObligations().find(o => o.status === 'overdue' && /GSTR/.test(o.title)) || {}).pen }; });
  c.ok(g2.fees.length > 5 && g2.fees.every(f => f === 2000) && g2.cos === g2.sum && /2,000/.test(g2.pen || ''), 'up to ₹1.5 crore turnover the fee is ₹2,000 at most, in both places', g2);

  await B.browser.close();
  // the sample companies: the same number everywhere
  const D = await demos(FILE);
  for (const [id, country] of D.ids) {
    const r = await D.page.evaluate(async id => { await demo(id); try { rbMemo.clear(); } catch (e) { } const RET = /VAT|GSTR|sales tax return|Form 941 — |CIS return|RCT return|MTD for/i, vat = o => RET.test(o.title) && !/instal|part \d/i.test(o.title), over = cosObligations().filter(o => o.status === 'overdue'), today = aiToday();
      let tax; if (rbIsIndia()) tax = gstccReturns().filter(o => o.status === 'overdue').length; else { const h = rbIsUae() ? uaeVatHome() : rbIsUs() ? usTaxHome() : rbIsGi() ? giTaxHome() : afTaxHome(), d = document.createElement('div'); d.innerHTML = h; tax = [...d.querySelectorAll('.uae-att li')].filter(li => /return|declaration|VAT3|quarterly update|Form 941/i.test(li.textContent) && (/overdue/i.test(li.textContent) || (/CIS|RCT/.test(li.textContent) && li.className.includes('bad')))).length; }
      const stat = rbIsIndia() ? [] : auditChecksStatutory({ bounds: fyBoundsForLabel(fyLabelForDate(today)), vouchers: state.vouchers }).filter(f => /(Return|Declaration|VAT3) Overdue|941 Not Marked|MTD Quarterly/i.test(f.category));
      return { tax, cos: over.filter(vat).length, cal: calendarAttentionEvents().filter(e => e.severity === 'overdue' && vat(e)).length, stat: stat.map(f => f.category + ' ' + f.subject), list: over.map(o => o.title + ' ' + o.due) }; }, id);
    const tile = await D.page.evaluate(async () => { goToTab('calendar'); await wait(120); const t = [...document.querySelectorAll('#mainContent .stat')].find(x => /Overdue/.test(x.textContent)); return { all: cosObligations().filter(o => o.status === 'overdue').length, text: t.textContent.replace(/\s+/g, ' ').trim(), label: t.querySelector('.label').textContent }; });
    c.ok(tile.label === 'Overdue This Month' && (tile.all ? tile.text.endsWith(`Late filings, all months: ${tile.all}`) : !/all months/.test(tile.text)), `${id}: the Calendar says its number is for this month, and gives the total of Compliance OS`, tile);
    c.ok(r.tax === r.cos && r.cos === r.cal, `${id} (${country}): the same late returns on the tax screen, in Compliance OS and the calendar`, r);
    c.ok(!r.stat.length || r.cos > 0, `${id}: the audit check names no late return that Compliance OS does not have`, r);
  }
  c.end(B.errs || B.errors || []); await D.browser.close();
})().catch(e => { console.log('CRASH', e.message.slice(0, 600)); process.exit(1); });
