// h169: Reko shows nothing of a part of the books that is hidden for the person who asks. For everybody else nothing changes.
const { kit } = require('./h145-kit');
(async () => {
  const { page, done, eq, ok, errors } = await kit(process.argv[2]); page.setDefaultTimeout(60000);
  await page.evaluate(() => {
    window.X = (id, name, group, x) => ({ id, name, group, opening: 0, ...x }); window.set = (v, i, id) => { v.entries[i].ledgerId = id; return v; };
    window.BOOKS = async o => { const V = []; for (let i = 0; i < 12; i++) { const m = new Date(Date.UTC(2025, 11 + i, 1)).toISOString().slice(0, 7); V.push(BUY(m + '-02', 'a', 100, 60), SELL(m + '-05', 'a', 100, 100), REC(m + '-20', 'l_bank', 'l_cust', 9000), PAY(m + '-25', 'l_supp', 'l_bank', 5500), PAY(m + '-26', 'l_rent', 'l_bank', 1000)); }
      V.push(set(SELL('2026-10-15', 'b', 10, 50), 0, 'c2'), set(BUY('2026-10-01', 'b', 30, 40), 1, 's2')); rbLang = 'en';
      await shop([IT('a', { name: 'Zircon Lamp', reorderLevel: 60 }), IT('b', { name: 'Quartz Bowl' })], V, { op: { l_bank: 100000, l_cash: 0, l_cap: -100000 }, led: [X('c2', 'Juniper Stores', 'sundeb', { partyType: 'customer', phone: '9000000002' }), X('s2', 'Orchid Supplies', 'sundcr', { partyType: 'supplier' })], co: { name: 'Sample One', booksFrom: '2025-04-01', fyStart: '2025-04-01', employees: [{ id: 'e1', name: 'Employee One', basic: 1000 }], ...o } });
      ['c2', 's2', 'l_cust', 'l_supp'].forEach(i => { const l = ledgerOf(i); if (i === 'l_cust') l.name = 'Magnolia Traders'; if (i === 'l_supp') l.name = 'Hibiscus Mills'; }); rbDataVersion++; };
    // the two ways to share a company: a team member, and a person of a group
    window.HIDE = (mods, team) => { const p = Object.fromEntries(mods.map(m => [m, 'hidden'])); currentCompany.ownerId = 'u9'; delete currentCompany.teamMembers; delete currentCompany.memberPermissions; delete currentUser.groupOwnerId; if (team) currentCompany.teamMembers = { u1: { permissions: p } }; else { currentUser.groupOwnerId = 'g1'; currentCompany.memberPermissions = { u1: p }; } rbDataVersion++; };
    window.PEOPLE = ['Juniper Stores', 'Orchid Supplies', 'Magnolia Traders', 'Hibiscus Mills']; window.GOODS = ['Zircon Lamp', 'Quartz Bowl'];
    window.ALL = a => JSON.stringify(a); window.SHUT = a => !!a && /You cannot open/.test(a.text || '') && !/\d/.test(String(a.value || '') + a.text + JSON.stringify([a.facts, a.table || '', a.chart || '', a.actions]));
    window.EVERY = [...new Set(AB_GROUPS.flatMap(g => g[1]).concat(AB_SUGGEST, BIX_Q.map(x => x[0]), ['stock of zircon lamp', 'balance of Juniper Stores', 'show all vouchers', 'sales this year', 'purchases this year', 'expenses this year', 'Diwali sales 2025', 'trial balance', 'balance sheet', 'who paid me last month', 'whom did I pay last month', 'top customers', 'top items', 'profit by customer', 'profit by item', 'payroll this month', 'what is due this week', 'tell me about Zircon Lamp', 'cash balance', 'rent this year', 'blah something odd']))];
  });
  await page.evaluate(() => BOOKS());

  // ---------- 1. nothing is forgotten ----------
  await eq('Every kind of answer says which parts of the books it needs', [], () => Object.keys(AB_H).filter(k => !Object.prototype.hasOwnProperty.call(RKA_NEED, k)));
  await eq('A kind that is not in the list needs all parts', true, () => RKA_ALL.every(k => rkaNeed({ intent: 'something new', has: new Set() }).includes(k)));
  await eq('The free kinds hold no figure of the books', [], () => { const O = RKA_FREE.filter(k => /metric|stock|cash|receiv|payab|profit|item|party|ledger|report/.test(k)); return O; });

  // ---------- 2. who sees everything gets the same answers as before ----------
  const plain = await page.evaluate(() => { delete currentUser.groupOwnerId; currentCompany.ownerId = 'u1'; const a = EVERY.map(q => abAnswer(q)); return { shut: a.filter(x => /You cannot open/.test(x.text || '')).length, names: PEOPLE.concat(GOODS).filter(n => !ALL(a).includes(n)), n: a.length, any: rkaAny() }; });
  ok(!plain.any && plain.shut === 0 && plain.names.length === 0 && plain.n > 80, `The owner: ${plain.n} questions, none refused, all names there`, plain);
  await eq('A person of a team who may see all parts is not refused either', 0, () => { HIDE([], true); return EVERY.filter(q => /You cannot open/.test(abAnswer(q).text || '')).length; });

  // ---------- 3. a hidden part: the questions about it are refused, the others are answered ----------
  const T = [
    [['parties'], ['Who owes me the most?', 'Who paid me last week?', 'What bills are due this week?', 'balance of Juniper Stores', 'When will I get paid?', 'Who should I stop giving credit to?', 'top customers this year', 'Draft a payment reminder'], ['sales this year', 'What should I reorder?', 'balance sheet', 'cash balance']],
    [['inventory'], ['What should I reorder?', 'stock of zircon lamp', 'What stock has not moved in 90 days?', 'Which items lose money?', 'Which product generates the highest profit?'], ['sales this year', 'Who owes me the most?', 'cash balance']],
    [['reports'], ['sales this year', 'Why did profit change?', 'Show all my ratios', 'balance sheet', 'trial balance', 'How is my business doing?', 'How will this year end?', 'Forecast revenue for the next 3 months'], ['What should I reorder?', 'Who owes me the most?', 'cash balance']],
    [['reports', 'ledgers', 'coa'], ['cash balance', 'rent this year', 'What is my loan balance?'], ['What should I reorder?']],
    [['gst'], ['How much GST do I owe this month?', 'Is my return ready?'], ['sales this year', 'cash balance']],
    [['payroll'], ['What did I pay in salaries last month?'], ['sales this year']], [['daybook'], ['show all vouchers'], ['sales this year']], [['voucher'], ['Paid 5000 rent by bank'], ['sales this year', 'show all vouchers']], [['reconcile'], ['Reconcile my bank'], ['sales this year']] ];
  for (const team of [false, true]) for (const [mods, no, yes] of T) { const r = await page.evaluate(([m, no, yes, team]) => { HIDE(m, team); return { open: no.filter(q => !SHUT(abAnswer(q))).map(q => [q, abResolve(q).intent, abAnswer(q).text]), shut: yes.filter(q => /You cannot open/.test(abAnswer(q).text || '')) }; }, [mods, no, yes, team]);
    ok(!r.open.length && !r.shut.length, `${team ? 'Team' : 'Group'}, hidden ${mods.join(' + ')}: ${no.length} questions refused without a figure, ${yes.length} others answered`, r); }

  // ---------- 4. no name slips through anywhere in an answer ----------
  for (const [m, w] of [['parties', 'PEOPLE'], ['inventory', 'GOODS']]) await eq(`Hidden ${m}: no name in ${plain.n} answers, their tables, charts, buttons and next questions`, [], ([m, w]) => { HIDE([m]); const N = window[w]; return EVERY.filter(q => abResolve(q).intent !== 'txns').map(q => { const t = ALL({ ...abAnswer(q), understood: '', ctx: null }), n = N.filter(n => t.includes(n) && !q.toLowerCase().includes(n.toLowerCase())); return n.length ? [q, n[0]] : null; }).filter(Boolean); }, [m, w]);
  await eq('A sentence with a hidden name is left out, the figure stays', [true, false], () => { HIDE(['parties']); const t = abAnswer('sales this year').text; return [/₹/.test(t) && /Strongest month/.test(t), /largest customer/.test(t)]; });
  await eq('A name with a full stop in it is left out whole', 'Total 5. End.', () => { HIDE(['parties']); ledgerOf('c2').name = 'A. B. Stores L.L.C.'; const a = { text: 'Total 5. Most was sold to A. B. Stores L.L.C. in May. End.' }; rkaSweep(a, 'metric'); ledgerOf('c2').name = 'Juniper Stores'; return a.text; });
  await eq('Buttons and next questions lead to no hidden part', [], () => { HIDE(['parties', 'inventory', 'daybook']); const bad = []; EVERY.forEach(q => { const a = abAnswer(q); (a.followups || []).forEach(f => { if (/You cannot open/.test(abAnswer(f).text || '')) bad.push([q, f]); }); (a.actions || []).forEach(x => { if (['party', 'vouchers', 'vids'].includes(x.act) || x.act === 'tab' && ['parties', 'inventory', 'daybook'].includes(x.arg)) bad.push([q, x.act]); }); }); return bad.slice(0, 5); });
  await eq('A question Reko does not understand is not answered from the books by another way', false, () => { HIDE(['reports', 'parties', 'inventory', 'ledgers', 'coa']); return /₹\s?\d/.test(ALL(abAnswer('blah something odd'))) || /₹\s?\d/.test(ALL(abAnswer('what about the thing with revenue maybe'))); });

  // ---------- 5. the first page of Reko, the vouchers behind a figure and the voice ----------
  await eq('The first page of Reko suggests nothing that would be refused', [], () => { HIDE(['parties', 'inventory']); qaMessages = []; qaOpen = true; view = 'dashboard'; render(); const Q = [...document.querySelectorAll('[data-ab-ask]')].map(b => b.getAttribute('data-ab-ask')); qaOpen = false; return Q.length < 5 ? ['too few', Q.length] : Q.filter(q => /You cannot open/.test(abAnswer(q).text || '')); });
  await eq('Hidden reports: no goals on the dashboard', '', () => { HIDE(['reports']); const k = abCoKey('rb_ask_goals_'); abLsSet(k, [{ id: 'g', metric: 'revenue', target: 1000, from: '2026-04-01', to: '2027-03-31', label: 'Goal' }]); const h = abPinsHtml(); localStorage.removeItem(k); return h; });
  await eq('Hidden Day Book: a column of a chart opens no vouchers', 0, () => { HIDE(['daybook']); qaMessages = []; abShowVouchers({ from: '2026-04-01', to: '2026-12-31', metric: 'revenue' }); abShowVids({ ids: state.vouchers.slice(0, 3).map(v => v.id) }); return qaMessages.length; });
  await eq('Voice: the spoken brief leaves the hidden parts out', [false, false, false], () => { HIDE(['parties', 'reports', 'ledgers', 'coa', 'daybook']); const t = String(rbvBrief()) + ' ' + String(rbvRecap()); return [/Cash and bank/.test(t), /Sales in the last/.test(t), PEOPLE.some(n => t.includes(n))]; });
  await eq('Voice: statement and stock count are refused', ['You cannot open this part of the books, so I cannot answer.', 'You cannot open this part of the books, so I cannot answer.'], () => { HIDE(['parties', 'inventory']); return [rbvStatementHandle('send juniper stores their statement'), rbvCountHandle('start a stock count')]; });
  await eq('Voice: names of hidden parts are not handed to the optional AI', [[], []], () => { HIDE(['parties', 'inventory']); const N = rbvAiNames(); return [N.items || [], (N.accounts || []).filter(n => PEOPLE.some(p => n.includes(p)))]; });

  // ---------- 6. languages; nothing is written ----------
  for (const [l, q] of [['ta', 'இந்த ஆண்டு விற்பனை எவ்வளவு?'], ['hi', 'इस साल बिक्री कितनी है?'], ['ar', 'كم مبيعات هذا العام؟'], ['ru', 'Сколько продаж в этом году?']]) await eq(`Language ${l}: refused in that language, without a figure`, [true, false], ([l, q]) => { HIDE(['reports', 'parties', 'inventory']); rbLang = 'en'; const a = abAnswer(q), keep = rbLang; rbLang = l; const w = bixT('You cannot open this part of the books, so I cannot answer.'); rbLang = keep; return [a.text === w && w !== 'You cannot open this part of the books, so I cannot answer.', /\d/.test(a.text)]; }, [l, q]);
  await eq('Asking all questions with hidden parts changes nothing in the books', true, () => { const b = () => JSON.stringify([state.vouchers, state.ledgers, state.items]); const x = b(); HIDE(['parties', 'inventory']); EVERY.forEach(q => abAnswer(q)); return b() === x; });
  ok(!errors.length, 'No error in the browser', errors.slice(0, 3)); await done();
})();
