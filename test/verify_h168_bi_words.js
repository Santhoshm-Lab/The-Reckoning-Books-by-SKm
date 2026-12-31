// h168: every text of Business Intelligence exists in Tamil, Hindi, Arabic and Russian, with the same places for names and numbers.
const { kit } = require('./h145-kit');
(async () => {
  const { page, done, eq, ok, errors } = await kit(process.argv[2]); page.setDefaultTimeout(60000);
  await page.evaluate(() => { window.X = (id, name, group, x) => ({ id, name, group, opening: 0, ...x });
    return shop([IT('a', { name: 'Alpha', group: 'G', reorderLevel: 90 }), IT('b', { name: 'Beta', openingQty: 5, openingRate: 10 })], [BUY('2025-12-01', 'a', 100, 60), SELL('2025-12-05', 'a', 30, 100), BUY('2026-10-01', 'a', 100, 70), SELL('2026-10-05', 'a', 90, 100), SELL('2026-12-05', 'a', 5, 50), PAY('2026-12-06', 'l_rent', 'l_bank', 1500), PAY('2026-12-06', 'l_rent', 'l_bank', 1500), PAY('2026-11-06', 'xl', 'l_bank', 500)], { led: [X('xl', 'Bank loan', 'loan', { opening: -5000 })], co: { booksFrom: '2025-04-01', fyStart: '2025-04-01', budgets: [{ id: 'b1', fy: '2026-27', ledgerId: 'l_rent', amount: 1200 }] } }); });
  await eq('Every translation keeps the places for names and numbers', [], () => { const p = s => (String(s).match(/\{\w+\}/g) || []).sort().join(), bad = []; BIX_T.forEach((v, k) => { v.forEach((t, i) => { if (!t || p(t) !== p(k)) bad.push([k, i]); }); }); return bad; });
  ok(await page.evaluate(() => BIX_T.size) > 900, 'More than 900 texts are translated');
  const same = ['AI CFO', 'EBITDA', 'Excel', 'CSV', 'PDF', 'FIFO', 'Reko'];
  for (const l of ['ta', 'hi', 'ar', 'ru']) { const left = await page.evaluate(([l, same]) => { const left = new Set(), was = bixT; bixT = function (s) { const r = was.apply(this, arguments); if (typeof s === 'string' && /[A-Za-z]{3}/.test(s) && !same.some(x => s.includes(x)) && (r === s || (String(r).match(/\b[a-z]{2,}\b/g) || []).some(w => new RegExp('\\b' + w + '\\b').test(s.replace(/\{\w+\}/g, '')) && !['email', 'px'].includes(w)))) left.add(s); return r; }; rbLang = l; rbTrMap = null;
      try { for (const [p] of BIX_PARTS) { bixGo(p); document.querySelectorAll('[data-bix-root] [data-bix="open"]').forEach(b => bixRun(() => bixDrill(b.dataset.a))); } Object.keys(BIX_M).forEach(m => bixRun(() => bixDrill('m:' + m))); BIX_Q.forEach(q => bixReply(q[0])); Object.values(BIX_WT).forEach(w => bixT(w[0])); Object.values(BIX_WM).forEach(w => bixT(w[0])); BIX_TPL.forEach(t => bixT(t[0])); Object.values(BIX_M).forEach(m => { bixT(m[0]); bixT(m[4]); bixT(m[5]); if (m[6]) bixT(m[6]); bixT(m[7]); }); } finally { bixT = was; rbLang = 'en'; } const own = new Set(state.ledgers.concat(state.items).map(x => x.name)); return [...left].filter(s => !own.has(s)); }, [l, same]);
    left.splice(0, left.length, ...left.filter(t => !/^[A-Z][a-z]{2} \d\d$/.test(t))); // short month names stay as in the rest of the app
    // the sentences of the older internal audit exist only in English; their titles are translated
    ok(left.length === 0, `Language ${l}: no text is left in English, not even half of one`, left.slice(0, 80)); }
  ok(!errors.length, 'No error in the browser', errors.slice(0, 3)); await done();
})();
