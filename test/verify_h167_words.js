// h167: every text of the EDI Centre exists in Tamil, Hindi, Arabic and Russian. Each part is opened and used in each language.
const { kit } = require('./h145-kit');
(async () => {
  const { page, eq, done } = await kit(process.argv[2]);
  await page.evaluate(() => {
    window.left = new Set(); edxT = (o => function (s) { const r = o.apply(this, arguments); if (rbLang !== 'en' && /[A-Za-z]{2}/.test(s) && (r === s || !EDX_MAP.has(s) && /[A-Za-z]{3}/.test(r))) left.add(s); return r; })(edxT);
    window.D = (kind, number, x) => edxPut(edxShape({ kind, number, date: '2026-12-10', currency: rbCurCode(), ...x }), { dir: x.from === me ? 'out' : 'in', draft: x.dr }).r; window.ln = (t, q, r, x) => ({ description: t, quantity: String(q), unit: 'Nos', price: r == null ? '' : String(r), ...x });
    window.tour = async (lang, country) => {
      left.clear(); await fresh({ user: { groupOwnerId: 'lead' }, co: { country, items: [], vouchers: [], ledgers: LL(), currencySymbol: country === 'India' ? '₹' : 'AED' } }); ledgerOf('l_supp').name = 'Alpha'; rbDataVersion++; me = currentCompany.name; rbLang = lang; rbTrMap = null; edxGo('over'); const S = 'Alpha';
      D('order', 'P1', { from: me, to: S, lines: [ln('Rod', 10, 5)] }); D('grn', 'G1', { from: me, to: S, references: ['P1'], lines: [ln('Rod', 8)] }); const a = D('invoice', 'I1', { from: S, to: me, due: '2026-12-24', references: ['P1'], freight: '3', lines: [ln('Rod', 10, 6), ln('Nut', 1, 2, { taxRate: '10', tax: '.2' })] });
      D('payment', 'A1', { from: S, to: me, references: ['I9'], lines: [{ reference: 'I9', amount: '5' }] }); D('suppstmt', 'S1', { from: S, to: me, amount: '9' }); D('credit', 'C1', { from: S, to: me, references: ['I1'], lines: [ln('Rod', 1, 6)] }); D('invoice', 'Z1', { from: 'Beta', to: me, amount: '7' }); D('invoice', 'DR', { from: me, to: S, amount: '7', dr: true });
      edxC().rule.on = 1; edxC().rule.lv = [{ f: '1', n: 2 }]; await edxAct(a.id, 'ask', { why: '', due: '2026-12-01' }); await edxAct(a.id, 'note', { why: 'x' }); await edxAct(a.id, 'task', { why: 'x', due: '' }); await edxAct(a.id, 'resp', { v: 'Rejected', why: '' }); const b = D('invoice', 'I1', { from: S, to: me, references: ['P1'], lines: [ln('Rod', 10, 6)] });
      edxC().auto.push({ id: 'r1', n: 'x', t: 'in', d: 'hot', on: 1, m: '5', k: 'inv' }); await edxAuto(); edxPref({ mute: { x: 1 }, arc: { y: 1 }, snooze: Date.now() + 9e6 });
      for (const p of Object.keys(EDX_P)) { if (['new', 'import'].includes(p)) continue; edxGo(p); } for (const u of ['me', 'all', 'done']) { edxGo('appr'); edxUi.apr = u; edxDraw(true); }
      for (const r of edxAll()) { edxGo('inbox', r.id); if (r.old) continue; edxDo('match', r.id); for (const k of Object.keys(EDX_ASK)) { edxAsk = { id: r.id, k }; edxGo('inbox', r.id); edxAsk = { id: r.id, k }; edxDraw(true); } }
      for (const k of Object.keys(EDX_KIND)) { edxT(edxKind(k)); edxDo('new', k); } edxDo('who', 'l:l_supp'); edxDo('who', 'n:' + edxNorm('Beta')); edxC().rule = {}; edxC().auto.length = 0; edxDo('go', 'rules'); edxGo('set');
      for (const q of EDX_ASKS) { edxT(q[0]); edxSel = b.id; edxReply(q[0], true); } Object.values(EDX_X).forEach(x => edxT(x[0])); Object.values(EDX_AP).forEach(x => edxT(x[1])); [EDX_WHEN, EDX_DO, EDX_FAM].forEach(o => Object.values(o).forEach(x => edxT(x))); EDX_PS.forEach(x => edxT(x)); EDX_ANS.forEach(x => edxT(x)); edxAll().forEach(r => { r.hist.forEach(h => edxT(h.w)); }); edxGo('formats');
      edxImp = null; await edxTake([new File([edxTrb(a)], 'a.json'), new File(['bad'], 'b.json')]); edxPage = 'import'; edxDraw(true); edxDo('go', 'chats'); dxMore = true; diSearchOpen = true; edxSumOn = edxChatKey(dxActiveParts()); diRerender(); dxMore = false; diSearchOpen = false; edxSumOn = ''; edxPref({ mute: {}, arc: {}, snooze: 0 }); edxClose();
      return [...left].filter(s => !/^(TRB|UBL|EDIFACT|X12|ANSI X12|CSV|Excel|EDI|TRB JSON|UBL XML|Excel \(\.xlsx\)|2|3|Alpha|2\. Nut|CGST|SGST|IGST|[A-Z]{3})$/.test(s));
    };
  });
  for (const [l, c] of [['ta', 'India'], ['hi', 'India'], ['ar', 'United Arab Emirates'], ['ru', 'United Arab Emirates']]) await eq(l + ': no text stays in English', [], ([l, c]) => tour(l, c), [l, c]);
  await eq('every row has five texts and the same places for values', [], () => [...EDX_MAP].filter(([k, r]) => r.length !== 5 || r.some(x => !x) || r.slice(1).some(x => JSON.stringify((x.match(/\{\w+\}/g) || []).sort()) !== JSON.stringify((k.match(/\{\w+\}/g) || []).sort()))).map(x => x[0]));
  await eq('no text of the app talks about SKm or promises a certificate', [], () => [...EDX_MAP.keys()].filter(k => /SKm|certified by|unhackable/i.test(k)));
  await done();
})();
