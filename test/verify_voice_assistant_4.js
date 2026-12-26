// Voice assistant, round 4: exact amounts in read-backs, private mode, learning from a correction, downloaded voices,
// dictation into any box, finding entries, notes, statements, cheques, repeating entries, quick sums, the day recap,
// opening screens in other languages, invoices shared after saving, quick sale (POS), stock count, bank lines one at a
// time, the month-end close step by step, guided lessons, and the natural Hindi voice.
// Speech recognition, speech output and the voice model are stand-ins (see the first voice test).
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const FAKE = () => {
  window.__heard = []; window.__spoken = [];
  class FakeSR { constructor(){ this.lang = ''; }
    start(){ const t0 = performance.now(), tick = () => {
      if(this._dead) return;
      if(!window.__heard.length && performance.now() - t0 < 1200){ this._t = setTimeout(tick, 25); return; }
      const t = window.__heard.length ? window.__heard.shift() : '';
      if(t){ const r = [{ transcript: t, confidence: 0.6 }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); }
      this.onend && this.onend(); }; this._t = setTimeout(tick, 30); }
    stop(){} abort(){ this._dead = true; clearTimeout(this._t); } }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
  window.__rbvTts = (text, lang) => { window.__spoken.push({ text, lang, shown: typeof rbv !== 'undefined' ? rbv.said : '' }); return new Promise(r => setTimeout(r, 20)); };
};

(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, secure: true, ctx:{ timezoneId: 'Asia/Dubai' }, initScript: FAKE });
  await page.clock.setFixedTime(new Date('2026-12-18T10:00:00Z'));
  const enter = co => page.evaluate(async co => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.setItem('rb_ask_voice_ok', '1'); localStorage.removeItem('rb_voice'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies();
    const c = companies.find(x => x.id === (co === 'in' ? 'co_skdemo' : UAE_DEMO_COMPANY_ID)); qaMessages = []; qaCtx = null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; render();
    ['rb_voice_words_', 'rb_voice_rem_', 'rb_voice_notes_'].forEach(k => localStorage.removeItem(abCoKey(k))); localStorage.setItem(abCoKey('rb_voice_brief_'), abToday());
    window.isReadOnlyMode = () => false; }, co); // the shared demo books are read-only
  await enter('uae'); await page.waitForTimeout(300);
  const wait = (fn, arg, t = 6000) => page.waitForFunction(fn, arg, { timeout: t }).then(() => true, () => false);
  const lastSaid = () => page.evaluate(() => (window.__spoken[window.__spoken.length - 1] || {}).text || '');
  const nSaid = () => page.evaluate(() => window.__spoken.length);
  const talk = async ph => { const n = await nSaid(); await page.evaluate(p => window.__heard.push(p), ph); await wait(n => window.__spoken.length > n, n); await page.waitForTimeout(60); return lastSaid(); };
  const talkUntil = async (ph, re) => { await talk(ph); await wait(r => new RegExp(r).test((window.__spoken[window.__spoken.length - 1] || {}).text || ''), re.source); return lastSaid(); };
  const form = () => page.evaluate(() => vform && view === 'voucher' ? { type: vform.type, date: vform.date, amt: vform.entries.map(e => e.dr + e.cr).join(), led: vform.entries.map(e => e.ledgerId ? rbvLedgerName(e.ledgerId) : '').join(' | '), nar: vform.narration } : null);
  const home = () => page.evaluate(() => { view = 'dashboard'; vform = null; modal = null; render(); });

  await require('./harness').talk(page); await wait(() => window.__spoken.length > 0);
  ok(/^Hi Priya!( I’m Reko\.)? What can I do for you\?$/.test(await lastSaid()), 'Starts with a greeting');

  // ---------- exact amounts in read-backs ----------
  let s = await talk('Paid 1250.75 for electricity by cash');
  ok(/^Ready to record: Payment: 1,250 dirhams and 75 fils\./.test(s), 'The draft says the exact amount, fils included: ' + s.slice(0, 70));
  s = await talk('save'); ok(/^A payment of 1,250 dirhams and 75 fils from Petty Cash to DEWA/.test(s), 'The read-back before saving is exact: ' + s.slice(0, 80));
  await talk('no'); await talk('cancel'); await home();

  // ---------- quick sums ----------
  s = await talk('What’s 5% VAT on 12,400?'); ok(s === '5% VAT on 12,400 is 620, so the total is 13,020.', '5% VAT on 12,400: ' + s);
  s = await talk('12,600 including 5% VAT'); ok(/^12,600 including 5% VAT is 12,000 before tax, plus 600 VAT\.$/.test(s), 'Tax inside a total: ' + s);
  s = await talk('Split 10000 over 3 months'); ok(/^10,000 over 3 months is 3,333\.33 a month, with 3,333\.34 in the last one so it adds up exactly\.$/.test(s), 'Splitting so it adds up: ' + s);
  s = await talk('What’s 1200 plus 350 times 2?'); ok(s === 'That’s 1,900.', 'Plain sums (× before +): ' + s);
  s = await talk('Convert 500 dollars to dirhams'); ok(/^500 dollars is about [\d,.]+ dirhams, using the rate in your books\.$/.test(s), 'Currency uses the rates in the books: ' + s);
  s = await talk('Convert 500 yen to dirhams'); ok(/I don’t have an exchange rate for JPY in your books/.test(s) && /don’t look rates up online/.test(s), 'No rate → says so, never looks online: ' + s);

  // ---------- follow-ups ----------
  s = await talk('What were my sales in November?'); s = await talk('Compare with last year');
  ok(/^Revenue for November 2026 is [\d,]+ dirhams\. That is (up|down) [\d.]+% .* on November 2025/.test(s.replace(/^Revenue: [^.]+\. /, '')), '“Compare with last year” after a month compares the same month last year: ' + s.slice(0, 140));
  s = await talk('And last month?'); ok(/Revenue for last month \(November 2026\)/.test(s), '“And last month?” keeps the subject');

  // ---------- finding entries ----------
  s = await talk('Find the 6,531 bill from November');
  ok(/^I found one: 11 Nov 2026, purchase of 6,531 dirhams/.test(s) && /Say “open it”/.test(s), 'Find by amount and month: ' + s);
  s = await talk('Open it'); let f = await form();
  ok(f && f.type === 'Purchase' && /DEWA/.test(f.led) && /^Opened the purchase of 6,531 dirhams/.test(s), '“Open it” opens that entry: ' + s.slice(0, 60));
  await talk('cancel'); await home();
  s = await talk('Show all payments to DEWA this year');
  ok(/^I found no payments with DEWA — Electricity & Water this year\. But there are 11 purchase bills with DEWA/.test(s), 'Wrong type → it says what it did find: ' + s.slice(0, 140));
  s = await talk('Open the account'); ok(await page.evaluate(() => view === 'ledgers' && window._selectedLedger === 'ae_dewa') && /^Opening DEWA/.test(s), '“Open the account” shows that account');
  s = await talk('Find the 4500 invoice from last week'); ok(/^I found no sales invoices of 4,500 dirhams last week\. Your latest entry is on 30 Nov 2026\.$/.test(s), 'Nothing found → says the latest entry date: ' + s);
  s = await talk('Show sales last month'); ok(!/^I found/.test(s), '“Show sales last month” is still a question for Ask Your Books');

  // ---------- notes ----------
  await home();
  s = await talk('Note on Al Noor: promised to pay by the 25th');
  ok(/^Noted on Al Noor Supermarket LLC: “promised to pay by the 25th”\. I’ll bring it up in your briefing on 25 Dec 2026\./.test(s), 'A note with a date: ' + s);
  s = await talk('Note on Emirates Trading Supplies asked for a new price list');
  ok(/^Noted on Emirates Trading Supplies LLC: “asked for a new price list”\./.test(s), 'A note said without a colon still finds the name: ' + s);
  s = await talk('Read my notes on Al Noor'); ok(/^1 note on Al Noor Supermarket LLC: Promised to pay by the 25th \(by 25 Dec 2026\)\.$/.test(s), 'Reading notes back: ' + s);
  await page.evaluate(() => { window._selectedLedger = state.ledgers.find(l => /Al Noor/.test(l.name)).id; view = 'ledgers'; render(); });
  ok(await page.evaluate(() => /Your notes/.test(document.querySelector('.rbv-notes') ? document.querySelector('.rbv-notes').textContent : '') && /Promised to pay by the 25th/.test(document.querySelector('.rbv-notes').textContent)), 'The note shows on the customer’s account page');
  const cal = await page.evaluate(() => calendarEventsForRange('2026-12-18', '2026-12-31').filter(e => e.type === 'voiceReminder').map(e => e.date + ' ' + e.title));
  ok(cal.some(x => /^2026-12-25 📝 Al Noor Supermarket LLC: Promised/.test(x)), 'A dated note is in the Calendar: ' + JSON.stringify(cal));
  await page.evaluate(() => { const r = rbvNotes(); r[0].due = abToday(); rbvSaveNotes(r); });
  s = await talk('Give me my briefing'); ok(/From your notes: Al Noor Supermarket LLC — promised to pay by the 25th\./.test(s), 'A note due today is in the briefing');

  // ---------- statements ----------
  await page.evaluate(() => { const l = state.ledgers.find(l => /Al Noor/.test(l.name)); l.mobile = '971500000000'; window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
  s = await talk('Send Al Noor their statement');
  const msg = await page.evaluate(() => rbv.msg && rbv.msg.text);
  ok(/^I’ve made Al Noor Supermarket LLC’s statement: \d+ entries, [\d,]+ dirhams.* due\./.test(s) && /nothing is sent until you press send yourself/.test(s), 'A statement is drafted: ' + s.slice(0, 110));
  ok(/^Dear Al Noor Supermarket LLC,/.test(msg) && /statement of account with/.test(msg) && /Balance due: /.test(msg) && /The last 8 of \d+ entries/.test(msg), 'The statement text has the latest lines and the balance');
  ok(await page.evaluate(() => view === 'ledgers'), 'Their account is shown on screen');
  ok(/198,355 dirhams and 50 fils due/.test(s) && await page.evaluate(() => /Say “open WhatsApp”/.test(document.querySelector('#rbvHost').textContent)), 'The balance is said exactly, and the bar shows how to send it');
  s = await talk('Open WhatsApp'); ok(/^https:\/\/wa\.me\/971500000000\?text=Dear%20Al%20Noor/.test(await page.evaluate(() => window.__opened[0] || '')), 'It opens WhatsApp to their number with the statement');

  // ---------- cheques ----------
  await home();
  s = await talk('Record a cheque from Al Noor, 10,000, dated the 30th'); f = await form();
  ok(f && f.type === 'Receipt' && f.date === '2026-12-30' && f.amt === '10000,10000' && /Al Noor/.test(f.led) && /Emirates NBD/.test(f.led), 'A cheque from a customer fills a receipt on the cheque’s date: ' + JSON.stringify(f));
  ok(/I’ve also set a reminder for 30 Dec 2026 to deposit it/.test(s) && await page.evaluate(() => rbvRems().some(r => r.date === '2026-12-30' && /Deposit Al Noor Supermarket LLC’s cheque/.test(r.text))), 'A post-dated cheque gets a reminder: ' + s.slice(-140));
  ok(await page.evaluate(() => !/Say “open WhatsApp”/.test(document.querySelector('#rbvHost').textContent)), 'The send hint goes once the talk moves on');
  await talk('cancel'); await home();
  s = await talk('Gave a cheque to Emirates Trading Supplies for 4,200'); f = await form();
  ok(f && f.type === 'Payment' && f.amt === '4200,4200' && f.date === '2026-12-18', 'A cheque to a supplier fills a payment: ' + JSON.stringify(f));
  await talk('cancel'); await home();

  // ---------- repeating entries ----------
  const nT = await page.evaluate(() => state.recurringTemplates.length);
  s = await talk('Every month on the 1st, record 5000 rent paid by bank');
  ok(/^Every month, starting 1 Jan 2027: a payment of 5,000 dirhams from Emirates NBD — Current A\/c to Office & Warehouse Rent\. It never posts by itself/.test(s) && /Shall I set it up\?$/.test(s), 'A repeating entry is read back first: ' + s);
  s = await talkUntil('yes', /^Done/);
  const tp = await page.evaluate(() => { const t = state.recurringTemplates[state.recurringTemplates.length - 1]; return Object.assign({}, t, { aName: rbvLedgerName(t.ledgerA), bName: rbvLedgerName(t.ledgerB) }); });
  ok(await page.evaluate(() => state.recurringTemplates.length) === nT + 1 && tp.frequency === 'monthly' && tp.nextDueDate === '2027-01-01' && tp.amount === 5000 && tp.autoPost === false && tp.type === 'Payment' && /NBD/.test(tp.aName) && /Rent/.test(tp.bName), 'It is saved as a monthly template that never posts by itself: ' + JSON.stringify(tp).slice(0, 200));
  ok(tp.autoPost === false && tp.frequency === 'monthly' && tp.nextDueDate === '2027-01-01', 'Template: monthly, from 1 Jan 2027, not auto-posted');
  s = await talk('Every week on Friday record 300 fuel from petty cash'); ok(/^Every week on friday, starting 25 Dec 2026: a payment of 300 dirhams from Petty Cash to Motor Vehicle Running/.test(s), 'Weekly on a weekday: ' + s.slice(0, 120));
  s = await talk('no'); ok(/haven’t set it up/.test(s), '“No” leaves it');

  // ---------- day recap ----------
  s = await talk('How did today go?'); ok(/^You haven’t recorded anything today yet\. Customers owe you [\d.,]+ (million )?dirhams in all\. Tomorrow: /.test(s) || /^You haven’t recorded anything today yet\./.test(s), 'The end-of-day recap: ' + s);

  // ---------- screens in other languages ----------
  for(const [ph, v] of [['day book kholo', 'daybook'], ['डे बुक खोलो', 'daybook'], ['افتح التقارير', 'reports'], ['டே புக்கை திற', 'daybook'], ['ڈیش بورڈ کھولو', 'dashboard']]){
    await home(); if(v === 'dashboard') await page.evaluate(() => { view = 'daybook'; render(); });
    s = await talk(ph); ok(await page.evaluate(v => view === v, v) && /^Opening /.test(s), `“${ph}” opens ${v}: ` + s);
  }

  // ---------- private mode ----------
  s = await talk('Private mode'); ok(/^Private mode is on/.test(s) && await page.evaluate(() => rbvPrefs().priv && /Private/.test(document.querySelector('.rbv-h').textContent)), 'Private mode turns on and shows a badge');
  await talk('Who owes me the most?');
  const pv = await page.evaluate(() => window.__spoken[window.__spoken.length - 1]);
  ok(!/\d{2,}/.test(pv.text.replace(/\b20\d\d\b/g, '').replace(/\d+(\.\d+)?%/g, '')) && !/Ajman/.test(pv.text) && /Ajman Retail/.test(pv.shown) && /880,226/.test(pv.shown), 'In private mode amounts and names aren’t spoken, but stay on screen: ' + pv.text.slice(0, 120) + ' / shown: ' + String(pv.shown).slice(0, 120));
  s = await talk('Private mode off'); ok(/^Private mode is off/.test(s) && await page.evaluate(() => !rbvPrefs().priv), '“Private mode off”');

  // ---------- learning from a correction ----------
  await home();
  await talk('Paid 750 by cash');
  s = await talk('To allure supermarket'); ok(/^There’s no account called “Allure Supermarket”/.test(s), 'A misheard name → no such account');
  s = await talk('I meant Al Noor'); f = await form();
  ok(f && /^Al Noor Supermarket LLC/.test(f.led) && /Shall I remember that “allure supermarket” means Al Noor Supermarket LLC/.test(s), '“I meant Al Noor” fixes it and offers to remember: ' + s);
  s = await talk('yes'); ok(/^Got it — when you say “allure supermarket”, I’ll use Al Noor Supermarket LLC\./.test(s), '…and remembers it');
  await talk('cancel'); await home();
  await talk('Paid 100 to allure supermarket by cash'); f = await form();
  ok(f && /^Al Noor Supermarket LLC/.test(f.led), 'Next time the same mishearing goes to the right account: ' + JSON.stringify(f));
  await talk('cancel'); await home();

  // ---------- invoices: share after saving ----------
  await page.evaluate(() => { window.__opened = []; });
  await talk('Invoice Al Noor for 2 LED panels at 320 each'); await talk('save');
  s = await talkUntil('yes', /^Saved/);
  ok(/^Saved\. Say “send it on WhatsApp” or “open email” to share the invoice with Al Noor Supermarket LLC/.test(s) && await page.evaluate(() => /invoice/i.test(rbv.msg.text) && /672/.test(rbv.msg.text)), 'After saving an invoice it offers to share it: ' + s.slice(0, 100));
  s = await talk('Send it on WhatsApp'); ok(/WhatsApp is opening/.test(s) && /^https:\/\/wa\.me\/971500000000/.test(await page.evaluate(() => window.__opened[0] || '')), '“Send it on WhatsApp” opens WhatsApp with the invoice');
  await home();

  // ---------- quick sale ----------
  s = await talk('Quick sale two LED panels, one smart door lock, paid cash');
  const cart = await page.evaluate(() => view === 'pos' && pos ? pos.items.map(l => l.name + 'x' + l.qty).join(', ') : '');
  ok(cart === 'LED Panel 60x60x2, Smart Door Lockx1' && /^Added 2 LED Panel 60x60, 1 Smart Door Lock\. Paid by cash\. Total [\d,]+ dirhams/.test(s), 'A quick sale fills the cart by voice: ' + cart + ' — ' + s.slice(0, 100));
  s = await talk('Add one CCTV camera'); ok(/^Added 1 CCTV IP Camera\./.test(s), 'More items can be added: ' + s.slice(0, 60));
  s = await talk('Remove the CCTV camera'); ok(/^Removed CCTV IP Camera/.test(s), 'Items can be removed');
  s = await talk('Customer gave 2000'); ok(/^Change due: [\d,]+ dirhams/.test(s) && await page.evaluate(() => pos.amountTendered === '2000'), 'Tendered → change due: ' + s.slice(0, 60));
  const nV = await page.evaluate(() => state.vouchers.length);
  s = await talk('Complete the sale'); ok(/^3 items, total [\d,]+ dirhams.*Shall I complete the sale\?$/.test(s), 'It reads the sale back first: ' + s);
  s = await talkUntil('yes', /^Sale/); ok(/^Sale completed/.test(s) && await page.evaluate(n => state.vouchers.length > n, nV), '“Yes” completes the sale: ' + s);
  await page.evaluate(() => { modal = null; render(); });

  // ---------- stock count ----------
  s = await talk('Start a stock count');
  ok(await page.evaluate(() => modal === 'cycleCount' && state.cycleCounts.some(c => c.status === 'open')) && /^Stock count started — 5 of 5 items to count/.test(s), 'A stock count starts on screen: ' + s.slice(0, 70));
  const exp = await page.evaluate(() => { const cc = state.cycleCounts.find(c => c.status === 'open'); return Object.fromEntries(cc.lines.map(l => [state.items.find(i => i.id === l.itemId).name, l.expectedQty])); });
  s = await talk(`LED panel ${exp['LED Panel 60x60'] - 3}`); ok(/^LED Panel 60x60: [\d,]+ — 3 fewer than the books\.$/.test(s), 'Counting an item by voice: ' + s);
  s = await talk(`Smart door lock, ${exp['Smart Door Lock']}`); ok(/^Smart Door Lock: [\d,]+ — matches the books\.$/.test(s), 'A matching count: ' + s);
  s = await talk('What’s left'); ok(/^3 left: /.test(s), '“What’s left”: ' + s);
  s = await talk('Finish the count'); ok(/^1 item differs: LED Panel 60x60 short by 3\. 3 not counted stay as they are\. Shall I post these as stock adjustments\?$/.test(s), 'Finishing reads only the differences: ' + s);
  const nAdj = await page.evaluate(() => state.stockAdjustments.length);
  s = await talkUntil('yes', /^Posted|^Count/); ok(/^Posted — 1 stock adjustment made from the count\.$/.test(s) && await page.evaluate(n => state.stockAdjustments.length === n + 1 && state.stockAdjustments[state.stockAdjustments.length - 1].qty === -3, nAdj), '“Yes” posts one adjustment of −3: ' + s);

  // ---------- bank lines one at a time ----------
  await home();
  await page.evaluate(() => { const b = state.ledgers.find(l => /Emirates NBD/.test(l.name)).id; abR7BankId = b;
    abR7ReconFromLines([{ date: '2026-11-28', amount: 157.5, side: 'out', desc: 'BANK SERVICE CHARGE NOV' }, { date: '2026-11-29', amount: 2400, side: 'out', desc: 'ZED MART OFFICE SUPPLIES' }], b, 'nov.csv'); });
  ok(await wait(() => /^I read the statement: /.test((window.__spoken[window.__spoken.length - 1] || {}).text || '')), 'After the statement is read it offers to go through the lines');
  s = await lastSaid(); ok(/2 need you\. Shall I go through them one at a time\?$/.test(s), 'It says how many need you: ' + s);
  s = await talk('yes'); ok(/^Line 1 of 2: 28 Nov 2026, “BANK SERVICE CHARGE NOV”, money out 157 dirhams and 50 fils\./.test(s), 'Line 1 is read out: ' + s.slice(0, 120));
  s = await talk(/I suggest/.test(s) ? 'yes' : 'That’s bank charges');
  ok(/Ticked\.|ticked\./.test(s) && /^.*Line 2 of 2: 29 Nov 2026, “ZED MART OFFICE SUPPLIES”/.test(s), 'Accepting ticks it and moves on: ' + s.slice(0, 120));
  s = await talk('skip'); ok(/^Skipped\. That’s all of them\. 1 line is ticked on screen — press “Apply selected” to post it\. Nothing is posted until you do\.$/.test(s), 'The end says nothing is posted until “Apply selected”: ' + s);
  ok(await page.evaluate(() => { const r = aiUi.rc.res; return r.fresh.filter(x => x.sel).length + r.near.filter(x => x.sel).length === 1; }), 'Exactly the accepted line is ticked on the review screen');

  // ---------- month-end close ----------
  await home();
  s = await talk('Let’s close November');
  ok(/^Close November 2026: \d of \d done\. Step 1 of \d: Books health check — /.test(s) && /Say “do it”/.test(s), 'The close starts at the first open step: ' + s.slice(0, 120));
  s = await talk('next'); ok(/^Step 2 of \d: Bank reconciled — /.test(s), '“Next” moves on: ' + s.slice(0, 60));
  s = await talk('next'); ok(/^Step 3 of \d: Month-end checklist — /.test(s), s.slice(0, 60));
  s = await talk('do it'); ok(/^Opened/.test(s) && await page.evaluate(() => modal === 'closeChecklist'), '“Do it” opens that step: ' + s);
  await page.evaluate(() => { modal = null; render(); });
  s = await talk('stop'); // ends the voice session
  await wait(() => !rbv.on);

  // ---------- guided lesson ----------
  await require('./harness').talk(page); await wait(() => rbv.on && window.__spoken.length > 0 && rbv.st === 'listening');
  s = await talk('Teach me how to record a purchase');
  ok(/^Let’s learn recording a purchase bill, on the real screen/.test(s) && /Step 1 of 5\. This is the Purchase voucher/.test(s), 'A lesson starts: ' + s.slice(0, 100));
  ok(await page.evaluate(() => view === 'voucher' && vform.type === 'Purchase' && document.querySelector('.rbv-spot') && document.querySelector('.rbv-spot').matches('.vtype-tabs button[data-vtype="Purchase"]')), 'It opens the real screen and highlights the part it talks about');
  s = await talk('next'); ok(/^Step 2 of 5\. First the date/.test(s) && await page.evaluate(() => document.querySelector('.rbv-spot') && document.querySelector('.rbv-spot').matches('input[type="date"]')), 'Step 2 highlights the date');
  await talk('next'); s = await talk('next'); ok(/^Step 4 of 5\./.test(s) && await page.evaluate(() => document.querySelector('.rbv-spot') && document.querySelector('.rbv-spot').id === 'vnarr'), 'Step 4 highlights the note box');
  s = await talk('back'); ok(/^Step 3 of 5\./.test(s), '“Back” goes back');
  await talk('next'); await talk('next'); s = await talk('next');
  ok(/^That’s it — you’ve learned recording a purchase bill/.test(s) && await page.evaluate(() => !document.querySelector('.rbv-spot')), 'The end of the lesson clears the highlight');

  // ---------- dictation into any box ----------
  await talk('stop'); await wait(() => !rbv.on);
  await page.evaluate(() => { vform = null; view = 'voucher'; render(); });
  await page.focus('#vnarr');
  await require('./harness').talk(page);
  ok(await wait(() => /^Dictating into the narration box/.test((window.__spoken[window.__spoken.length - 1] || {}).text || '')), 'Tapping the mic while a box has the cursor starts dictation into it');
  await page.evaluate(() => window.__heard.push('paid office rent for november'));
  ok(await wait(() => document.getElementById('vnarr').value === 'Paid office rent for november' && vform.narration === 'Paid office rent for november'), 'What you say is typed into the box (and the form knows it)');
  await page.evaluate(() => window.__heard.push('cheque number 4471 full stop'));
  ok(await wait(() => document.getElementById('vnarr').value === 'Paid office rent for november cheque number 4471.'), '“Full stop” becomes a full stop');
  await page.evaluate(() => window.__heard.push('delete that'));
  ok(await wait(() => document.getElementById('vnarr').value === 'Paid office rent for november'), '“Delete that” removes the last part');
  s = await talk('done'); ok(/^Done typing/.test(s) && await page.evaluate(() => !rbv.dict), '“Done” stops dictation');

  // ---------- downloaded voices ----------
  await page.evaluate(async () => { const c = await caches.open('transformers-cache'); await c.put('https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/main/onnx/model_q8.onnx', new Response(new Uint8Array(3 * 1048576), { headers: { 'content-length': String(3 * 1048576) } })); rbvSetPref('voice', 'natural'); });
  await page.click('[data-rbv="settings"]'); await page.click('[data-rbv="dl-scan"]');
  ok(await wait(() => /Natural English and Hindi voice — about 3 MB/.test(document.querySelector('.rbv-set').textContent)), 'Settings list what is downloaded, with its size');
  await page.click('[data-rbv="dl-rm:kokoro"]');
  ok(await wait(async () => !(await (await caches.open('transformers-cache')).keys()).length && rbvPrefs().voice === 'device'), 'Remove deletes it and switches back to the device voice');

  // ---------- natural Hindi voice ----------
  const set = await page.evaluate(() => document.querySelector('.rbv-set').textContent);
  ok(/Private mode/.test(set) && /Downloaded voices/.test(set), 'Settings show private mode and downloaded voices');
  await page.evaluate(() => { rbvSetPref('voice', 'natural'); rbvPaint(); });
  const set2 = await page.evaluate(() => document.querySelector('.rbv-set').textContent);
  ok(/Hindi natural voice/.test(set2) && /Kokoro project \(Apache-2\.0\)/.test(set2) && /Arabic and other languages use your device’s voices/.test(set2), 'The Hindi natural voice is offered and credited');
  await page.evaluate(() => { window.__hi = []; window.__rbvKokoro = async () => ({ generate: async () => ({ audio: new Float32Array(10), sampling_rate: 24000 }), tokenizer: (t) => { window.__hi.push(t); return { input_ids: [1, 2, 3] }; }, generate_from_ids: async (ids, o) => { window.__hiV = o.voice; return { audio: new Float32Array(10), sampling_rate: 24000 }; } });
    rbvNat.status = 'off'; rbvNat.loading = null; rbvSetPref('hiNat', true); return rbvNatLoad(); });
  await page.click('[data-rbv="settings-done"]').catch(() => {});
  await page.evaluate(() => { window.__keepT = window.__rbvTts; delete window.__rbvTts; rbvSay('आपके पास ₹5,000 हैं।', 'hi', 'idle'); });
  ok(await wait(() => window.__hi.length > 0), 'A Hindi reply uses the natural Hindi voice');
  const hi = await page.evaluate(() => ({ t: window.__hi[0], v: window.__hiV }));
  ok(/aːpkeː paːs paːntʃ həzaːɾ (ɾʊpjeː|dɪɾhəm)/.test(hi.t) && hi.v === 'hf_beta', 'Hindi is turned into sounds on the device, numbers in Hindi words: ' + JSON.stringify(hi));
  await page.evaluate(() => { window.__rbvTts = window.__keepT; rbvSetPref('hiNat', false); rbvSetPref('voice', 'device'); });

  // ---------- India: lakh and paise read back exactly ----------
  await page.evaluate(() => { rbvEnd(); }); await enter('in'); await page.waitForTimeout(300);
  await require('./harness').talk(page); await wait(() => window.__spoken.length > 0 && rbv.st === 'listening');
  await talk('Paid 152340.50 rent by bank'); s = await talk('save');
  ok(/^A payment of 1 lakh 52 thousand 340 rupees and 50 paise from HDFC Bank - Current A\/c to Office Rent/.test(s), 'India: lakh and paise, exactly: ' + s.slice(0, 100));

  const cap = await page.evaluate(() => abAnswer('What can you do?', null).text);
  ok(/finds entries/.test(cap) && /private mode/.test(cap) && /English, Hindi, Russian/.test(cap) && /teaches you step by step/.test(cap), '“What can you do?” lists the new abilities');
  ok(clean(errors).length === 0, 'No errors: ' + clean(errors).slice(0, 3).join(' | '));
  await browser.close();
  console.log(`\nVoice assistant 4: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
