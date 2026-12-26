// Voice assistant, round 3: several entries in one sentence, undo / change the last entry, creating a missing account
// (with spelling), reminders in the Calendar and the briefing, payment-reminder messages, reading a scanned bill back,
// entries said in Hinglish / Hindi / Tamil / Arabic / Urdu, words and shortcuts the user teaches, the new natural voices,
// and comfort controls (slower, faster, bigger text, screen-reader mode, focus after opening a screen).
// Speech recognition, speech output, the scanner's text reader and the voice models are stand-ins (see the first voice test).
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';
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
  window.__rbvTts = (text, lang) => { window.__spoken.push({ text, lang, rate: typeof rbvRate === 'function' ? rbvRate() : 1, shown: typeof rbv !== 'undefined' ? rbv.said : '' }); return new Promise(r => setTimeout(r, 20)); };
};

(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, ctx:{ timezoneId: 'Asia/Dubai' }, initScript: FAKE });
  await page.clock.setFixedTime(new Date(TODAY + 'T10:00:00Z'));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.setItem('rb_ask_voice_ok', '1'); localStorage.removeItem('rb_voice'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies();
    const c = companies.find(x => x.id === UAE_DEMO_COMPANY_ID); qaMessages = []; qaCtx = null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; render();
    localStorage.removeItem(abCoKey('rb_voice_words_')); localStorage.removeItem(abCoKey('rb_voice_rem_')); localStorage.setItem(abCoKey('rb_voice_brief_'), abToday()); });
  await page.waitForTimeout(400);
  await page.evaluate(() => { window.__ro = window.isReadOnlyMode; window.isReadOnlyMode = () => false; }); // the shared demo books are read-only
  const wait = (fn, arg, t = 6000) => page.waitForFunction(fn, arg, { timeout: t }).then(() => true, () => false);
  const say = async (...ph) => { await page.evaluate(p => { window.__heard.push(...p); }, ph); };
  const lastSaid = () => page.evaluate(() => (window.__spoken[window.__spoken.length - 1] || {}).text || '');
  const nSaid = () => page.evaluate(() => window.__spoken.length);
  const waitSaid = async n => wait(n => window.__spoken.length > n, n);
  const talk = async ph => { const n = await nSaid(); await say(ph); await waitSaid(n); await page.waitForTimeout(60); return lastSaid(); };
  const nV = () => page.evaluate(() => state.vouchers.length);
  const form = () => page.evaluate(() => vform && view === 'voucher' ? { type: vform.type, id: vform.id || '', amt: vform.entries.map(e => e.dr + e.cr).join(), led: vform.entries.map(e => e.ledgerId ? rbvLedgerName(e.ledgerId) : '').join(' | '), nar: vform.narration } : null);
  const lid = name => page.evaluate(n => (state.ledgers.find(l => l.name === n) || {}).id, name);

  await require('./harness').talk(page);
  ok(await waitSaid(0) && /^Hi Priya!( I’m Reko\.)? What can I do for you\?$/.test(await lastSaid()), 'Starts with a greeting: ' + await lastSaid());

  // ---------- several entries in one sentence ----------
  const v0 = await nV();
  let s = await talk('Record 5000 rent by bank and 2000 electricity from petty cash');
  let f = await form();
  ok(/^I heard 2 entries — I’ll do them one at a time\. First: “Record 5000 rent by bank”\./.test(s) && /1 more entry after this one — say “skip”/.test(s), 'Two entries in one sentence: it says so and starts with the first: ' + s);
  ok(f && f.type === 'Payment' && f.amt === '5000,5000' && f.led === 'Office & Warehouse Rent | Emirates NBD — Current A/c', 'The first entry is filled in (rent from the bank): ' + JSON.stringify(f));
  ok(await page.evaluate(() => /1 more to come/.test(document.querySelector('.rbv-bar').textContent)), 'The bar says one more entry is to come');
  s = await talk('save'); ok(/^A payment of 5,000 dirhams from Emirates NBD — Current A\/c to Office & Warehouse Rent/.test(s), 'Each entry is read back before saving: ' + s);
  s = await talk('yes'); await wait(() => window.__spoken.length && /Next:/.test(window.__spoken[window.__spoken.length - 1].text));
  s = await lastSaid(); f = await form();
  ok(await nV() === v0 + 1 && /^Saved\. Next: “Record 2000 electricity from petty cash”\./.test(s), 'Saving the first moves straight on to the next: ' + s);
  ok(f && f.amt === '2000,2000' && f.led === 'DEWA — Electricity & Water | Petty Cash', 'The second entry is filled in (electricity from petty cash): ' + JSON.stringify(f));
  await talk('save'); s = await talk('yes'); await wait(() => /Saved\./.test((window.__spoken[window.__spoken.length - 1] || {}).text || ''));
  ok(await nV() === v0 + 2 && /Saved\. Say “undo that” if it was a mistake/.test(await lastSaid()), 'Both are saved, and it offers “undo that”: ' + await lastSaid());

  // ---------- undo, bring it back, change the last entry ----------
  s = await talk('Undo that');
  ok(/^That will delete the payment of 2,000 dirhams to DEWA — Electricity & Water, dated 18 Dec 2026\. Shall I delete it\?$/.test(s) && await nV() === v0 + 2, '“Undo that” says exactly what it would delete and asks first: ' + s);
  s = await talk('no'); ok(/kept it/.test(s) && await nV() === v0 + 2, '“No” keeps it');
  await talk('Undo that'); s = await talk('yes'); await wait(() => /^Deleted/.test((window.__spoken[window.__spoken.length - 1] || {}).text || ''));
  s = await lastSaid(); ok(/^Deleted the payment of 2,000 dirhams/.test(s) && /bring it back/.test(s) && await nV() === v0 + 1, '“Yes” deletes it and offers to bring it back: ' + s);
  s = await talk('Bring it back'); await wait(() => /Restored/.test((window.__spoken[window.__spoken.length - 1] || {}).text || ''));
  ok(await nV() === v0 + 2 && /Restored/.test(await lastSaid()), '“Bring it back” restores it');
  s = await talk('Undo that'); ok(/only undo an entry I saved for you in this session/.test(s), 'After a restore there is nothing more to undo by voice: ' + s);
  await page.evaluate(() => { view = 'dashboard'; vform = null; render(); });
  // change the last saved entry — save a fresh one first
  await talk('Paid 900 for internet by bank'); await talk('save'); await talk('yes'); await wait(() => /Saved\./.test((window.__spoken[window.__spoken.length - 1] || {}).text || ''));
  const lastId = await page.evaluate(() => rbv.lastSaved), n3 = await nV();
  s = await talk('Change the last entry amount to 950'); f = await form();
  ok(f && f.id === lastId && f.amt === '950,950' && /^Amount set to 950\. A payment of 950 dirhams/.test(s) && /Shall I save it\?$/.test(s), '“Change the last entry amount to 950” opens it, changes it and reads it back: ' + s);
  await talk('yes'); await wait(() => /Changes saved/.test((window.__spoken[window.__spoken.length - 1] || {}).text || ''));
  ok(await nV() === n3 && await page.evaluate(id => state.vouchers.find(v => v.id === id).entries.every(e => (e.dr || e.cr) === 950), lastId) && /^Changes saved/.test(await lastSaid()), 'Saving changes the same entry — no new one: ' + await lastSaid());

  // ---------- a missing account: create it, with spelling and another group ----------
  await page.evaluate(() => { view = 'dashboard'; vform = null; render(); });
  await talk('Paid 750 by cash');
  s = await talk('To flux capacitor'); ok(/^There’s no account called “Flux Capacitor”\. Shall I create it under Indirect Expenses\?/.test(s), 'An unknown account → it offers to create it, as an expense for a payment: ' + s);
  s = await talk('Spell it'); ok(/say the letters one by one/.test(s), '“Spell it” asks for the letters');
  s = await talk('F L U X space C A P'); ok(/^“Flux Cap” — shall I create it under Indirect Expenses\?$/.test(s), 'Spelled letters become the name: ' + s);
  s = await talk('Under direct expenses');
  const fc = await page.evaluate(() => { const l = state.ledgers.find(x => x.name === 'Flux Cap'); const e = vform.entries.find(x => x.dr > 0); return l && { group: l.group, on: e.ledgerId === l.id }; });
  ok(fc && fc.group === 'dexp' && fc.on && /^Created “Flux Cap” under Direct Expenses\. Paid to: Flux Cap\.$/.test(s), '“Under direct expenses” creates it in that group and puts it on the entry: ' + s + ' ' + JSON.stringify(fc));
  await talk('cancel');
  s = await talk('Create a supplier called Gulf Packaging LLC');
  ok(/^Shall I create “Gulf Packaging LLC” under Sundry Creditors\?/.test(s), 'Creating a supplier from anywhere asks first, keeping the capitals as said: ' + s);
  s = await talk('yes'); const gp = await page.evaluate(() => state.ledgers.find(x => x.name === 'Gulf Packaging LLC'));
  ok(gp && gp.group === 'sundcr' && gp.partyType === 'supplier' && /^Created “Gulf Packaging LLC” under Sundry Creditors\.$/.test(s), '…and creates it as a supplier: ' + s);
  s = await talk('Create a customer called Al Noor Supermarket LLC'); ok(/^There’s already an account called Al Noor Supermarket LLC\.$/.test(s), 'It won’t create a duplicate: ' + s);

  // ---------- reminders ----------
  s = await talk('Remind me to call Al Noor on Monday');
  ok(/^Okay — I’ll remind you to call Al Noor on 21 Dec 2026\. You’ll see it in your Calendar and your daily briefing\.$/.test(s), '“Remind me to call Al Noor on Monday” sets it for the coming Monday: ' + s);
  s = await talk('Remind me to check the stock'); ok(/^When should I remind you to check the stock\?/.test(s), 'Without a day, it asks when');
  s = await talk('tomorrow'); ok(/remind you to check the stock tomorrow/.test(s), '…and “tomorrow” sets it: ' + s);
  await talk('Remind me to pay DEWA today');
  const cal = await page.evaluate(() => calendarEventsForRange('2026-12-18', '2026-12-31').filter(e => e.type === 'voiceReminder').map(e => e.date + ' ' + e.title + ' ' + calEventIcon(e.type)));
  ok(cal.length === 3 && cal.some(x => /2026-12-21 ⏰ Call Al Noor ⏰/.test(x)), 'Reminders show in the Calendar: ' + JSON.stringify(cal));
  s = await talk('What are my reminders?'); ok(/^You have 3 reminders: pay DEWA \(today\); check the stock \(tomorrow\); call Al Noor \(21 Dec 2026\)\.$/.test(s), 'It reads the reminders in date order: ' + s);
  s = await talk('Delete the reminder to check the stock'); ok(/^Removed the reminder to check the stock\.$/.test(s) && await page.evaluate(() => rbvRems().length === 2), 'A reminder can be removed by voice: ' + s);
  s = await talk('Give me my briefing'); ok(/Your reminder: pay DEWA \(today\)\./.test(s), 'Today’s reminders are in the briefing: ' + s.slice(-160));

  // ---------- a payment reminder message ----------
  await page.evaluate(() => { window.__opened = []; window.open = u => { window.__opened.push(u); return {}; }; });
  s = await talk('Send Al Noor a payment reminder');
  ok(/I’ve drafted the message on screen\. Say “open WhatsApp”, “open email” or “copy it” — nothing is sent until you press send yourself\./.test(s) && await page.evaluate(() => !!(rbv.msg && rbv.msg.text)), 'A payment reminder is drafted and it says how to send it: ' + s);
  s = await talk('Open WhatsApp'); const wa = await page.evaluate(() => window.__opened[0] || '');
  ok(/^https:\/\/wa\.me\/[^?]*\?text=/.test(wa) && /Al%20Noor/.test(wa) && /press send there/.test(s), '“Open WhatsApp” opens WhatsApp with the message, and the user sends it: ' + wa.slice(0, 60));
  s = await talk('Copy it'); ok(/^Copied the message/.test(s), '“Copy it” copies the message');

  // ---------- a scanned bill, read back and fixed by voice ----------
  await page.evaluate(() => { view = 'dashboard'; vform = null; qaOpen = false; render(); });
  s = await talk('Scan this bill');
  ok(await page.evaluate(() => modal === 'ocrScan' && rbv.scan && rbv.scan.step === 'wait') && /bill scanner is open/.test(s) && /read on this device/.test(s), '“Scan this bill” opens the scanner and says what to do: ' + s);
  ok(await wait(() => rbv.st === 'idle'), 'It waits quietly while the photo is taken');
  const dewa = await lid('DEWA — Electricity & Water'); let n = await nSaid();
  await page.evaluate(id => { ocrScanState = { status: 'done', fileName: 'bill.jpg', extracted: { amount: '1240', date: '2026-12-12', vendorText: 'DEWA', vendorLedgerId: id } }; render(); rbvAfterScan(); }, dewa);
  await waitSaid(n); s = await lastSaid();
  ok(/^I read the bill\. Supplier: DEWA — Electricity & Water\. Amount: 1,240 dirhams\. Date: 12 Dec 2026\. Is that right\?$/.test(s), 'When the photo is read, it says what it found: ' + s);
  s = await talk('Amount 1,300'); ok(/^Amount: 1,300 dirhams\./.test(s) && await page.evaluate(() => Number(ocrScanState.extracted.amount) === 1300), 'A wrong amount is fixed by voice: ' + s.slice(0, 60));
  s = await talk('yes'); f = await form();
  ok(f && f.type === 'Payment' && f.amt === '1300,1300' && /^DEWA — Electricity & Water \| $/.test(f.led) && /^Drafted a payment of 1,300 dirhams to DEWA/.test(s) && /“from bank” or “from cash”/.test(s), '“Yes” drafts the payment and asks how it was paid: ' + s + ' ' + JSON.stringify(f));
  s = await talk('From bank'); ok(/^Paid from: Emirates NBD/.test(s), '…and the paid-from account is set by voice');
  await talk('cancel');
  await talk('Scan a receipt'); n = await nSaid();
  await page.evaluate(() => { ocrScanState = { status: 'done', fileName: 'r.jpg', extracted: { amount: '', date: '', vendorText: 'Zed Mart', vendorLedgerId: '' } }; render(); rbvAfterScan(); });
  await waitSaid(n); s = await lastSaid();
  ok(/Supplier read as “Zed Mart”, which doesn’t match any account\. I couldn’t find the amount\. No date — I’ll use today\. Tell me what’s missing/.test(s), 'Missing details are named: ' + s);
  s = await talk('Supplier Zed Mart'); ok(/^There’s no account called “Zed Mart”\. Shall I create it under Sundry Creditors\?/.test(s), 'A new supplier can be created from the scan: ' + s);
  s = await talk('yes'); ok(/^Created “Zed Mart” under Sundry Creditors\. Supplier: Zed Mart\./.test(s) && await page.evaluate(() => ocrScanState.extracted.vendorLedgerId === state.ledgers.find(l => l.name === 'Zed Mart').id), '…and it goes on the scan: ' + s);
  s = await talk('yes'); ok(/still need the amount/.test(s), 'It won’t draft without an amount');
  s = await talk('Close the scanner'); ok(/Closed the scanner/.test(s) && await page.evaluate(() => modal === null && !rbv.scan), '“Close the scanner” closes it');

  // ---------- entries in other languages ----------
  for(const [ph, lab] of [['5000 rent diya bank se', 'Hinglish'], ['5000 किराया बैंक से दिया', 'Hindi'], ['வங்கியிலிருந்து 5000 வாடகை கொடுத்தேன்', 'Tamil'], ['دفعت 5000 إيجار من البنك', 'Arabic'], ['بینک سے 5000 کرایہ ادا کیا', 'Urdu']]){
    await page.evaluate(() => { view = 'dashboard'; vform = null; render(); });
    s = await talk(ph); f = await form();
    ok(f && f.type === 'Payment' && f.amt === '5000,5000' && f.led === 'Office & Warehouse Rent | Emirates NBD — Current A/c', `${lab}: “${ph}” fills in rent paid from the bank: ` + JSON.stringify(f));
    await talk('cancel');
  }

  // ---------- words and shortcuts ----------
  s = await talk('When I say the landlord, I mean office rent'); ok(/^Got it — when you say “the landlord”, I’ll use Office & Warehouse Rent\.$/.test(s), 'Teaching a name for an account: ' + s);
  await page.evaluate(() => { view = 'dashboard'; vform = null; render(); });
  await talk('Paid 3000 to the landlord by bank'); f = await form();
  ok(f && f.amt === '3000,3000' && /^Office & Warehouse Rent/.test(f.led), '“Paid 3000 to the landlord” uses that account: ' + JSON.stringify(f));
  await talk('cancel');
  await talk('Say DEWA as dewa'); s = await page.evaluate(() => window.__spoken[window.__spoken.length - 1].shown);
  ok(/I’ll say “DEWA” like this: dewa/.test(s), 'Teaching how to say a word: ' + s);
  s = await talk('Who is DEWA?'); const pr = await page.evaluate(() => window.__spoken[window.__spoken.length - 1]);
  ok(/DEWA/.test(pr.shown) && !/DEWA/.test(pr.text) && /dewa/.test(pr.text), 'Only the sound changes — the screen still shows the real name: ' + JSON.stringify(pr).slice(0, 200));
  s = await talk('When I say daily close, open the day book and read the table');
  ok(/^Okay — when you say “daily close”, I’ll open the day book, then read the table\.$/.test(s), 'Teaching a shortcut: ' + s);
  await page.evaluate(() => { view = 'dashboard'; render(); });
  s = await talk('Daily close');
  ok(await page.evaluate(() => view === 'daybook') && /^Opening Day Book\. /.test(s) && s.length > 40, 'The shortcut runs its steps and says them in one reply: ' + s.slice(0, 120));
  s = await talk('When I say money check, open the dashboard and who owes me the most');
  s = await talk('Money check'); await wait(() => (window.__spoken[window.__spoken.length - 1] || {}).text.length > 40);
  s = await lastSaid(); ok(await page.evaluate(() => view === 'dashboard') && /^Opening Dashboard\. .*(Al Noor|owe)/i.test(s), 'A shortcut can end with a question: ' + s.slice(0, 120));
  s = await talk('What words have you learned?'); ok(/“the landlord” means Office & Warehouse Rent/.test(s) && /“daily close”/.test(s) && /1 word/.test(s), 'It lists what it learned: ' + s);
  s = await talk('Forget the landlord'); ok(/^Forgotten: “the landlord”\.$/.test(s) && await page.evaluate(() => !rbvWords().alias['the landlord']), '“Forget …” removes it: ' + s);
  await page.click('[data-rbv="settings"]');
  const st = await page.evaluate(() => document.querySelector('.rbv-set').textContent);
  ok(/Your words & shortcuts/.test(st) && /daily close/.test(st) && /Reminders/.test(st) && /Call Al Noor/.test(st), 'Settings list the shortcuts, words and reminders');
  await page.click('[data-rbv^="forget:cuts:daily"]');
  ok(await page.evaluate(() => !rbvWords().cuts['daily close'] && !/daily close/.test(document.querySelector('.rbv-set').textContent)), 'A shortcut can be removed in settings');

  // ---------- the new natural voices ----------
  await page.check('input[data-rbv-pref="voice"][value="natural"]').catch(() => {});
  await page.evaluate(() => { window.__rbvKokoro = async () => ({ generate: async () => ({ audio: new Float32Array(10), sampling_rate: 24000 }) }); rbvPaint(); });
  const pt = await page.evaluate(() => document.querySelector('.rbv-set').textContent);
  ok(['Russian — Denis', 'French — Siwis', 'Spanish — Davefx', 'Tamil', 'Malayalam', 'Telugu — Padmavathi', 'Kannada', 'Bengali', 'Urdu — Fasih'].every(x => pt.includes(x)) && /Download \(77 MB\)/.test(pt) && /Arabic and other languages use your device’s voices/.test(pt), 'Natural voices are offered for Russian, French, Spanish, Tamil, Malayalam, Telugu, Kannada, Bengali and Urdu');
  ok(/CC-BY-SA 4\.0/.test(pt) && /IndicVoices-R/.test(pt) && /SIWIS/.test(pt) && /MIT/.test(pt), 'Each voice’s data is credited');
  await page.evaluate(() => { window.__pp = []; window.__rbvPiper = async (id, prog) => { window.__pv = id; prog({ url: 'v.onnx', loaded: 10, total: 77 }); return { predict: async t => { window.__pp.push(t); return new Blob([new Uint8Array(64)], { type: 'audio/wav' }); } }; }; });
  await page.click('[data-rbv="piper:ta"]');
  ok(await wait(() => rbvPip.ta && rbvPip.ta.status === 'ready') && await page.evaluate(() => window.__pv === 'ta_IN-google-medium' && rbvPrefs().piper.ta === true), 'The Tamil voice downloads and is remembered');
  await page.evaluate(() => { delete window.__rbvTtsKeep; window.__rbvTtsKeep = window.__rbvTts; delete window.__rbvTts; rbvSay('வணக்கம்', 'ta', 'idle'); });
  ok(await wait(() => window.__pp.length >= 1), 'A Tamil answer is spoken with the Tamil natural voice');
  await page.evaluate(() => { window.__rbvTts = window.__rbvTtsKeep; rbvSetPref('voice', 'device'); });
  await page.click('[data-rbv="settings-done"]').catch(() => {});
  await page.waitForTimeout(200);

  // ---------- comfort ----------
  s = await talk('Speak slower'); ok(/slower/.test(s) && await page.evaluate(() => rbvPrefs().speed === 0.9), '“Speak slower” slows the voice');
  await talk('Speak slower'); s = await talk('Speak slower'); ok(/slowest/.test(s) && await page.evaluate(() => rbvPrefs().speed === 0.8), 'It stops at the slowest speed');
  s = await talk('Normal speed'); ok(await page.evaluate(() => rbvPrefs().speed === 1), '“Normal speed” resets it');
  const before = await lastSaid(); n = await nSaid(); await say('Repeat that slower'); await waitSaid(n);
  const rs = await page.evaluate(() => window.__spoken[window.__spoken.length - 1]);
  ok(rs.text === before && Math.abs(rs.rate - 0.8) < 0.01, '“Repeat that slower” says it again, slower, once: ' + JSON.stringify(rs));
  await talk('What am I looking at?'); ok(await page.evaluate(() => Math.abs(window.__spoken[window.__spoken.length - 1].rate - 1) < 0.01), '…and the next reply is back to normal speed');
  s = await talk('Bigger text'); ok(await page.evaluate(() => rbvPrefs().big && document.querySelector('.rbv-bar').classList.contains('rbv-big')), '“Bigger text” makes the bar easier to read');
  await talk('Normal text');
  await talk('Go to day book');
  ok(await wait(() => { const a = document.activeElement, m = document.getElementById('mainContent'); return view === 'daybook' && m && (a === m || m.contains(a)) && /^H[12]$|^DIV$/.test(a.tagName); }), 'Opening a screen by voice moves the keyboard focus to it (for screen readers)');
  await page.evaluate(() => { rbvSetPref('sr', true); window.__keepT = window.__rbvTts; delete window.__rbvTts; window.__ssCalls = 0; const ss = window.speechSynthesis; if(ss) ss.speak = () => { window.__ssCalls++; }; rbvSay('Here is a reply for the screen reader.', 'en', 'idle'); });
  ok(await page.evaluate(() => { const me = document.querySelector('.rbv-me'); return me && me.getAttribute('aria-live') === 'assertive' && /screen reader/.test(me.textContent); }) && await wait(() => rbv.st === 'idle', null, 6000) && await page.evaluate(() => window.__ssCalls === 0), 'Screen-reader mode: it stays quiet and the reply is announced from the page');
  await page.evaluate(() => { rbvSetPref('sr', false); window.__rbvTts = window.__keepT; });

  // ---------- what it can do ----------
  const cap = await page.evaluate(() => abAnswer('What can you do?', null).text);
  ok(/undoes the last entry/.test(cap) && /sets reminders/.test(cap) && /Hinglish, Hindi, Tamil and Arabic/.test(cap) && /Tamil, Malayalam, Telugu, Kannada, Bengali, Urdu/.test(cap), '“What can you do?” describes the new voice abilities');
  ok(clean(errors).length === 0, 'No errors: ' + clean(errors).slice(0, 3).join(' | '));
  await browser.close();
  console.log(`\nVoice assistant 3: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
