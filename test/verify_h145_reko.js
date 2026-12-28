// Reko answers the day, the period and the name that was asked, and says so when the books do not hold it.
// Every figure below was worked out from the entries of the two invented companies, not from the app.
// Run: node test/verify_h145_reko.js dist/index.html
const { kit } = require('./h145-kit'), { india, uae } = require('./h145-reko-books');
const file = process.argv[2] || 'dist/index.html', IN = 'ai_in', AE = 'ai_ae';
// company, question, what the headline must say, what the whole answer must say, what it must not say, 'F' = follow-up
const Q = [
  // days and periods
  [IN, 'What was my bank balance on 31 March 2026?', /5\.58 L|5,57,610/, /5,57,610/, /6,30,800|7,01,300/],
  [IN, 'cash and bank as of 30 September 2026', /5\.96 L|5,96,150/, /5,96,150/, /7,01,300/],
  [IN, 'What did customers owe me on 31 March 2026?', /2\.27 L|2,26,560/, /2,26,560/, /3,91,170/],
  [IN, 'How much did I owe suppliers at the end of October 2026?', /2\.11 L|2,11,220/, /2,11,220/, /3,35,120/],
  [IN, 'How much did Lotus Retail owe me on 31 October 2026?', /2\.23 L|2,23,020/, /2,23,020/, /1,48,680/],
  [IN, 'What was my stock worth on 31 March 2026?', /67\.5K|67,500/, /67,500/, /55,500/],
  [IN, 'sales between 1 October and 15 October', /1\.11 L|1,11,000/, /1,11,000/, /2,61,000/],
  [IN, 'sales from 10 to 20 November 2026', /91\.5K|91,500/, /91,500/, /3,09,000/],
  [IN, 'sales on 24 November 2026', /1\.26 L|1,26,000/, /1,26,000/, /3,09,000/],
  [IN, 'purchases 1-10 November', /2\.12 L|2,12,000/, /2,12,000/],
  [IN, 'GST payable for November', /17\.5K|17,460/, /55,620[^]*38,160/, /1,94,850/],
  [IN, 'GST for last quarter', /32\.0K|32,040/, /1,02,600[^]*70,560/, /1,94,850/],
  [AE, 'VAT for last quarter', /5\.0K|4,980/, /6,300[^]*1,320/, /36,840/],
  [IN, 'What were my sales in 2019?', /none|nothing|no entries/i, /1 Apr(il)? 2025/, /₹0\.00/],
  [IN, 'my current ratio on 31 March 2026', null, /today|as of 23 Dec 2026/i, /for 31 March 2026/i],
  [IN, 'input GST for November', /38\.2K|38,160/, /November 2026/, /2,21,715/],
  [IN, 'gross margin in November', /\d+\.\d%/, /November 2026/],
  // names
  [IN, 'How much does Ravi Traders owe me?', null, /Ravi Traders/, /3,91,170|Vel Industries owes|1,48,680/],
  [IN, 'What is the balance of Kumar?', null, /Kumar Electricals[^]*Kumar Enterprises|Kumar Enterprises[^]*Kumar Electricals/],
  [IN, 'How much did I pay Sharma Stores?', null, /Sharma Stores/, /Meera Stores (has|owes|paid)/],
  [IN, 'How much did I buy from Sri Balaji Metals this year?', /6\.33 L|6,33,000/, /6,33,000/, /You owe Sri/],
  [IN, 'rent plus salaries this year', /5\.98 L|5,98,000/, /1,98,000[^]*4,00,000/],
  [IN, 'gst on 10000 at 18%', /1,800/, /11,800/, /1,94,850/],
  [IN, 'latest sale', null, /22 Dec 2026/, /18,15,000/],
  [IN, 'How much did I spend on advertising?', /none|nothing|₹0/i, /advertising/i, /19,28,000/],
  [IN, 'electrisity cost this year', /33\.0K|33,000/, /33,000/, /19,28,000/],
  [IN, 'electricity in November', /4\.5K|4,500/, /4,500/],
  [IN, 'and the same month last year?', /4\.5K|4,500/, /November 2025/, /3,09,000|1,71,000/, 'F'],
  // the figure that was asked for, as the headline
  [IN, 'What is my gross profit this year?', /5\.71 L|5,71,000/, /5,71,000/],
  [IN, 'How much money is in the bank?', /6\.31 L|6,30,800/, /6,30,800/],
  [IN, 'cash in hand', /70\.5K|70,500/, /70,500/],
  [IN, 'What is my cash position?', /7\.01 L|7,01,300/, /70,500|70\.5K/],
  [IN, 'How many table fans do I have in stock?', /^25\b/, /Table Fan/],
  [IN, 'Total outstanding from customers', /3\.91 L|3,91,170/, /3,91,170/],
  [IN, 'Top 5 customers this year', /Lotus Retail/, /7,14,000/, /8,42,520/],
  [IN, 'top 5 expenses last year', null, /Purchase Account/, /1\d\d\.\d% *\./],
  [IN, 'How much did Lotus Retail buy this year?', /7\.14 L|7,14,000/, /7,14,000[^]*8,42,520|8,42,520[^]*7,14,000/],
  [IN, 'What is my average invoice value this year?', /50\.4K|50,417|50,416/, /36 /],
  [IN, 'What was my best sales month?', /Nov(ember)? (20)?26/, /3,09,000/],
  [IN, 'what is sales minus salaries this year', /14\.15 L|14,15,000/, /18,15,000[^]*4,00,000/],
  [IN, 'What is 18% GST on 12500?', /2,250/, /14,750/],
  [IN, 'How much GST do I owe?', null, /(in all|since the books began|not yet paid)/i],
  // plain talk
  [IN, 'hows business going', null, /18\.15 L|18,15,000/, /not sure what you mean/],
  [IN, 'am i making money?', /1\.13 L|1,13,000/, /loss/i],
  [IN, 'Compare this month with last month', null, /1,23,000[^]*3,09,000|3,09,000[^]*1,23,000|1\.23 L[^]*3\.09 L|1,23,000[^]*1,83,000|1\.23 L[^]*1\.83 L/, /not sure what you mean/],
  // no such thing in the books, or not a question about books
  [IN, 'What is the share price of Reliance?', null, /your books|can.t (know|see|look)/i, /Receipt Scan/],
  [IN, 'Should I invest in gold?', null, /advice|your books/i, /monthly profit today/],
  [IN, 'What is the weather today?', null, /your books/i],
  [IN, 'How much TDS did I deduct?', /none|nothing|₹0/i, /TDS/],
  [IN, 'What is my loan balance?', /none|no loan|nothing|₹0/i, /loan/i, /10,34,360/],
  [AE, 'How much corporate tax will I pay?', /AED 0|nothing|none/i, /375,000/, /not sure what you mean/],
  [AE, 'How many months can I survive with my cash?', null, /month/i, /not sure what you mean/],
  [AE, 'How much cash did I get from Desert Tech in October 2026?', /none|nothing|AED 0/i, /October 2026/, /37,800 across/],
  // Hindi, Tamil, Arabic
  [IN, 'मुझे सबसे ज़्यादा पैसा किसे देना है?', null, /Vel Industries/],
  [IN, 'मेरा सबसे ज़्यादा पैसा किसके पास बाकी है?', null, /Lotus Retail/],
  [IN, 'யார் எனக்கு அதிக பணம் தர வேண்டும்?', null, /Lotus Retail/, /7,01,300/],
  [IN, 'मेरे बैंक में कितना पैसा है?', /6\.31 L|6,30,800/, /6,30,800/],
  [IN, 'வங்கியில் எவ்வளவு பணம் உள்ளது?', /6\.31 L|6,30,800/, /6,30,800/],
  [AE, 'كم رصيد البنك؟', /533\.5K|533,540/, /533,540/],
  [AE, 'كم مبيعاتي هذا الشهر؟', /40\.0K|40,000/, /40,000/],
];
// a sentence that is an entry: type, lines [ledger, debit, credit], what must not happen
const D = [
  ['purchased 20 table fans from Vel Industries at 1000', 'Purchase', { 'Purchase Account': [20000, 0], 'Input CGST': [1800, 0], 'Input SGST': [1800, 0], 'Vel Industries': [0, 23600] }],
  ['bought 10 steel kettles from Sri Balaji Metals at 400', 'Purchase', { 'Purchase Account': [4000, 0], 'Sri Balaji Metals': [0, 4720] }],
  ['sold 5 rice cookers to Meera Stores at 2100', 'Sales', { 'Meera Stores': [12390, 0], 'Sales Account': [0, 10500], 'Output CGST': [0, 945], 'Output SGST': [0, 945] }],
  ['sold 5 rice cookers to Lotus Retail at 2100', 'Sales', { 'Lotus Retail': [12390, 0], 'Sales Account': [0, 10500], 'Output IGST': [0, 1890] }],
  ['sold goods to Meera Stores for 11800 including GST', 'Sales', { 'Meera Stores': [11800, 0], 'Sales Account': [0, 10000], 'Output CGST': [0, 900], 'Output SGST': [0, 900] }],
  ['withdrew 10000 cash from bank', 'Contra', { Cash: [10000, 0], 'HDFC Bank': [0, 10000] }],
  ['deposited 5000 cash into bank', 'Contra', { 'HDFC Bank': [5000, 0], Cash: [0, 5000] }],
  ['bijli ka bill 3500 cash se diya', 'Payment', { 'Electricity Expense': [3500, 0], Cash: [0, 3500] }],
  ['Vel Industries ko 50000 bank se diye', 'Payment', { 'Vel Industries': [50000, 0], 'HDFC Bank': [0, 50000] }],
  ['received 20000 from Kumar', 'Receipt', { '(empty)': [0, 20000] }],
];
(async () => {
  const k = await kit(file), { page, ok } = k;
  await page.evaluate(async cos => {
    __fsStore.users = { u1: { id: 'u1', name: 'Asha', username: 'asha', role: 'user', plan: 'paid', planExpiry: '2099-01-01' } }; currentUser = { ...__fsStore.users.u1, isAdmin: false };
    __fsStore.companies = {}; cos.forEach(c => { __fsStore.companies[c.id] = c; }); companies = []; await loadCompanies();
    window.goCo = async id => { await enterCompanyApp(companies.find(c => c.id === id)); tourStep = -1; modal = null; screen = 'app'; render(); };
    window.askR = (q, f) => { window.__c = f ? window.__c : null; const a = abAnswer(q, window.__c); window.__c = a.ctx || window.__c; window.__a = a; return { head: String(a.value || ''), all: [a.title, a.value, a.sub, a.text, (a.facts || []).map(x => x.k + ': ' + x.v).join(' · '), a.table ? a.table.rows.map(r => r.cells.join(' | ')).join('\n') : '', (a.actions || []).map(x => x.label).join(' · '), (a.followups || []).join(' · ')].filter(Boolean).join('\n').replace(/\*\*/g, '') }; };
    window.draftR = q => { modal = null; vform = null; view = 'dashboard'; const a = abAnswer(q, null), x = (a.actions || []).find(y => /draft/.test(y.act || '')) || (a.actions || [])[0]; if (x) abRunAction(null, x); const f = vform; return { label: a.title, type: f && f.type, lines: f ? Object.fromEntries(f.entries.filter(e => e.dr || e.cr).map(e => [(ledgerOf(e.ledgerId) || { name: '(empty)' }).name, [e.dr || 0, e.cr || 0]])) : null }; };
  }, [india(), uae()]);
  let co = ''; const show = x => x ? String(x).slice(0, 80) : 'any';
  for (const [c, q, head, all, not, f] of Q) {
    if (c !== co) { await page.evaluate(id => goCo(id), co = c); await page.waitForTimeout(500); }
    const r = await page.evaluate(([q, f]) => { try { return askR(q, f); } catch (e) { return { head: '', all: 'error ' + e.message }; } }, [q, f]);
    const bad = [head && !head.test(r.head) && 'headline ' + show(head), all && !all.test(r.all) && 'text ' + show(all), not && not.test(r.all) && 'must not say ' + show(not)].filter(Boolean);
    ok(!bad.length, `${c === IN ? 'India' : 'UAE'}: ${q}`, { bad, head: r.head, text: r.all.slice(0, 260) });
  }
  // the period named above the answer is the period that was used
  await page.evaluate(id => goCo(id), IN); await page.waitForTimeout(500);
  const lab = await page.evaluate(() => { askR('my current ratio on 31 March 2026'); return String(__a.understood || ''); }); ok(!/31 Mar/.test(lab), 'an answer that only knows today does not carry the old date in its heading', lab);
  // entries
  const same = (a, b) => Object.keys(b).every(n => a && a[n] && Math.abs(a[n][0] - b[n][0]) < 0.02 && Math.abs(a[n][1] - b[n][1]) < 0.02);
  for (const [q, type, lines] of D) {
    const r = await page.evaluate(q => { try { return draftR(q); } catch (e) { return { label: 'error ' + e.message }; } }, q);
    ok(r.type === type && same(r.lines, lines), `entry: ${q}`, r);
  }
  const none = await page.evaluate(() => ['paid -500 for rent', 'paid something to someone'].map(q => { const r = draftR(q); return [r.type, r.label]; }));
  ok(!none[0][0], 'a minus amount makes no entry', none[0]); ok(!none[1][0], 'an entry without an amount is not opened', none[1]);
  // the command box reads the same sentences in the same way
  const cmd = await page.evaluate(() => ['purchased 20 table fans from Vel Industries at 1000', 'sold 5 rice cookers to Lotus Retail at 2100', 'paid rent 5000'].map(q => { modal = null; vform = null; view = 'dashboard'; const it = cmdkResults(q).find(x => x.run && /^draft/i.test(x.title)); if (it) it.run(); return { label: it && it.title, type: vform && vform.type, tot: vform && vform.entries.reduce((s, e) => s + (e.dr || 0), 0) }; }));
  ok(cmd[0].type === 'Purchase' && cmd[0].tot === 23600, 'command box: a purchase is a purchase with quantity, price and GST', cmd[0]);
  ok(cmd[1].type === 'Sales' && cmd[1].tot === 12390, 'command box: a sale is a sale', cmd[1]);
  ok(cmd[2].type === 'Payment' && cmd[2].tot === 5000, 'command box: a payment stays a payment', cmd[2]);
  // who gave the money decides receipt or payment; a year is not an amount
  const hin = await page.evaluate(() => ['Meera Stores ne 5000 diye', 'maine Vel Industries ko 5000 diye', 'cash sale 5000', 'credit sale to Meera Stores 11800 including gst'].map(q => { const r = draftR(q); return [r.type, r.lines]; }));
  ok(hin[0][0] === 'Receipt', '“Meera Stores ne 5000 diye” is money received', hin[0]); ok(hin[1][0] === 'Payment', '“maine … ko 5000 diye” is money paid', hin[1]);
  ok(hin[2][0] === 'Sales' && hin[3][0] === 'Sales', 'cash sale and credit sale are sales', hin.slice(2));
  const yr = await page.evaluate(() => ['paid to Vel Industries in November 2026', 'bought from Vel Industries in 2026', 'sale to Meera Stores in November 2026'].map(q => ({ q, draft: (abAnswer(q, null).actions || []).some(a => /draft/.test(a.act)), voice: aiVoiceParse(q).ok, box: cmdkResults(q).some(x => /^draft/i.test(x.title)) })));
  yr.forEach(y => ok(!y.draft && !y.voice && !y.box, `“${y.q}” is a question, not an entry of 2,026`, y));
  // amounts as people say them, in the chat, by voice and in the command box
  const amt = await page.evaluate(() => [['வாடகை 5 ஆயிரம் ரொக்கமாக கொடுத்தேன்', 5000], ['paid 5 thousand rent', 5000], ['paid 5k rent', 5000], ['paid 2 lakh to Vel Industries by bank', 200000], ['received 1.5 lakh from Meera Stores', 150000], ['किराया 5 हज़ार नकद दिया', 5000], ['paid 2 crore to Vel Industries', 20000000]].map(([q, v]) => {
    const t = r => r.lines ? Object.values(r.lines).reduce((s, x) => s + (x[0] || 0), 0) : 0; modal = null; vform = null; view = 'dashboard'; const it = cmdkResults(q).find(x => /^draft/i.test(x.title)); if (it) it.run(); const box = vform ? vform.entries.reduce((s, e) => s + (e.dr || 0), 0) : 0;
    return { q, v, chat: t(draftR(q)), voice: aiVoiceParse(q).amount, box }; }));
  amt.forEach(x => ok(x.chat === x.v && x.voice === x.v && x.box === x.v, `“${x.q}” is ${x.v} everywhere`, x));
  // the voice page of the AI Accountant uses the same reader
  const vo = await page.evaluate(() => { const r = aiVoiceParse('purchased 20 table fans from Vel Industries at 1000'); return { ok: r.ok, type: r.type, amount: r.amount, total: r.total }; });
  ok(!(vo.ok && vo.type === 'Payment' && vo.amount === 20), 'voice entry: 20 fans are not a payment of 20', vo);
  await k.done();
})();
