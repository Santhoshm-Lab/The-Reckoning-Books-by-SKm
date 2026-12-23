// Voice assistant: the 🎙️ button on every screen — consent, greeting and the daily briefing, listening, opening screens,
// answering questions out loud, filling in an entry by voice (accounts by name, amount, date, narration, invoice items),
// reading it back and saving only on "yes", "did you mean …?" for unsure amounts, amounts spoken as words, reading the
// screen and tables, hold-to-talk, talking over it, repeat/stop/Esc, the shortcut, settings, the natural voices (Kokoro,
// Piper), private on-device listening, the Android app's speech bridge, languages, read-only books and the phone layout.
// Speech recognition, speech output, the microphone and the two on-device models are stand-ins here (no microphone,
// speakers, WebGPU or network in the test browser); the real libraries are loaded only when the user turns them on.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';

// A stand-in for the browser's speech recognition: each start() takes the next phrase from window.__heard.
const FAKE = () => {
  window.__heard = []; window.__srLangs = []; window.__spoken = []; window.__srCont = [];
  // a phrase is a string, or { t, alts: [...] } when the recogniser also offers other guesses
  class FakeSR { constructor(){ this.lang = ''; }
    // like a real recogniser, waits a while for speech (here: for the test to queue a phrase) before giving up
    start(){ window.__srLangs.push(this.lang); window.__srCont.push(!!this.continuous); const t0 = performance.now(), tick = () => {
      if(this._dead) return;
      if(!window.__heard.length && performance.now() - t0 < 1200){ this._t = setTimeout(tick, 25); return; }
      const t = window.__heard.length ? window.__heard.shift() : '';
      if(t){ const p = typeof t === 'string' ? { t, alts: [] } : t, r = [{ transcript: p.t, confidence: 0.6 }].concat(p.alts.map(a => ({ transcript: a, confidence: 0.3 }))); r.isFinal = true; this.onresult && this.onresult({ results: [r] }); }
      this.onend && this.onend(); }; this._t = setTimeout(tick, 30); }
    stop(){} abort(){ this._dead = true; clearTimeout(this._t); } }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
  window.__rbvTts = (text, lang) => { window.__spoken.push({ text, lang }); return new Promise(r => setTimeout(r, 20)); };
};

(async () => {
  const net = [];
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, ctx:{ timezoneId: 'Asia/Dubai' }, initScript: FAKE });
  page.on('request', r => { if(/huggingface|kokoro|transformers|hf\.co/.test(r.url())) net.push(r.url()); });
  await page.clock.setFixedTime(new Date(TODAY + 'T10:00:00Z'));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.removeItem('rb_ask_voice_ok'); localStorage.removeItem('rb_voice'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies();
    const c = companies.find(x => x.id === UAE_DEMO_COMPANY_ID); qaMessages = []; qaCtx = null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; render(); });
  await page.waitForTimeout(400);
  const wait = (fn, arg, t = 6000) => page.waitForFunction(fn, arg, { timeout: t }).then(() => true, () => false);
  const say = async (...ph) => { await page.evaluate(p => { window.__heard.push(...p); }, ph); };
  const spoken = () => page.evaluate(() => window.__spoken.map(x => x.text));
  const lastSaid = () => page.evaluate(() => (window.__spoken[window.__spoken.length - 1] || {}).text || '');
  const nSaid = () => page.evaluate(() => window.__spoken.length);
  const waitSaid = async n => wait(n => window.__spoken.length > n, n);

  // ---------- the button and the first-time consent ----------
  const fab = await page.evaluate(() => { const b = document.getElementById('rbvFab'), q = document.getElementById('qaFab'), d = document.getElementById('diFab'); const r = x => x && x.getBoundingClientRect();
    const rb = r(b), rq = r(q), rd = r(d); const over = (a, c) => a && c && !(a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top);
    return { has: !!b, label: b && b.getAttribute('aria-label'), overQ: over(rb, rq), overD: over(rb, rd), right: rb && Math.round(window.innerWidth - rb.right) }; });
  ok(fab.has && /Voice assistant/.test(fab.label) && !fab.overQ && !fab.overD, 'The 🎙️ voice button is on screen beside Ask Your Books and Data Interchange, not on top of them: ' + JSON.stringify(fab));
  await page.click('#rbvFab');
  const cons = await page.evaluate(() => ({ bar: !!document.querySelector('.rbv-bar'), txt: (document.querySelector('.rbv-consent') || {}).textContent || '', listening: rbv.st }));
  ok(cons.bar && /Google’s or Microsoft’s/.test(cons.txt) && /never leave this device/.test(cons.txt) && /private listening/.test(cons.txt) && cons.listening !== 'listening', 'First use explains where browser speech goes before listening, and offers private listening');
  ok((await spoken()).length === 0, 'Nothing is said or heard before the user agrees');
  await say('Open the balance sheet');
  await page.click('[data-rbv="consent-yes"]');
  ok(await waitSaid(1), 'Agreeing starts the assistant');
  ok(/^Good afternoon Priya!( I’m Reko\.)? Would you like your briefing\?$/.test((await spoken())[0]), 'The first time today it greets by name and time of day, and offers the briefing: ' + (await spoken())[0]);
  ok(await page.evaluate(() => localStorage.getItem('rb_ask_voice_ok') === '1'), 'The choice is remembered (same consent as Ask Your Books voice)');

  // ---------- opening screens ----------
  ok(await wait(() => view === 'reports' && reportsSelected === 'balanceSheet'), '“Open the balance sheet” opens the Balance Sheet');
  ok(/^Opening Balance Sheet\.$/.test(await lastSaid()), 'and says so (asking for something else skips the briefing): ' + await lastSaid());
  let n = await nSaid(); await say('Go to day book'); ok(await wait(() => view === 'daybook'), '“Go to day book” opens the Day Book'); await waitSaid(n);
  n = await nSaid(); await say('Take me to payroll'); ok(await wait(() => view === 'payroll'), '“Take me to payroll” opens Payroll (screens beyond Ask Your Books’ own list)'); await waitSaid(n);
  ok(/Opening Payroll/.test(await lastSaid()), 'says Opening Payroll: ' + await lastSaid());
  n = await nSaid(); await say('Open a new journal voucher'); ok(await wait(() => view === 'voucher' && vform && vform.type === 'Journal'), '“Open a new journal voucher” opens a blank Journal'); await waitSaid(n);
  await page.evaluate(() => { view = 'dashboard'; vform = null; render(); });

  // ---------- questions, answered out loud with the card on screen ----------
  n = await nSaid(); await say('Who owes me the most?');
  ok(await waitSaid(n), 'A question gets a spoken answer');
  const qa = await page.evaluate(() => ({ open: qaOpen, panel: !!document.getElementById('qaPanel'), q: (qaMessages.find(m => m.role === 'user') || {}).content, a: (qaMessages[qaMessages.length - 1] || {}).ans }));
  const said1 = await lastSaid();
  ok(qa.open && qa.panel && qa.q === 'Who owes me the most?' && qa.a, 'The answer card is shown in Ask Your Books');
  ok(/Al Noor|owe|receivable/i.test(said1) && said1.length <= 420 && !/\*\*|[\u{1F300}-\u{1FAFF}]/u.test(said1), 'The spoken version is short, plain and has no markup or emoji: ' + said1);
  ok(await wait(() => rbv.st === 'listening'), 'It listens again after answering (a conversation, not one question)');
  n = await nSaid(); await say('repeat'); await waitSaid(n); ok(await lastSaid() === said1, '“Repeat” says the last answer again');
  n = await nSaid(); await say('How is my business doing?'); ok(await waitSaid(n) && (await lastSaid()).length > 20, 'A follow-up question is answered too: ' + (await lastSaid()).slice(0, 120));

  // ---------- an entry by voice, saved only on "save" ----------
  await page.evaluate(() => { window.__ro = window.isReadOnlyMode; window.isReadOnlyMode = () => false; }); // the shared demo books are read-only
  const before = await page.evaluate(() => state.vouchers.length);
  n = await nSaid(); await say('Paid 5000 by bank');
  ok(await waitSaid(n), 'Recording a payment gets a reply');
  const d1 = await page.evaluate(() => ({ view, type: vform && vform.type, amt: vform && vform.entries.map(e => e.dr + e.cr), draft: rbv.draft, qa: qaOpen, n: state.vouchers.length }));
  ok(d1.view === 'voucher' && d1.type === 'Payment' && d1.amt.join() === '5000,5000' && d1.draft, 'It opens the voucher form filled in: ' + JSON.stringify(d1));
  ok(d1.n === before, 'Nothing is saved yet');
  const dsaid = await lastSaid();
  ok(/filled in the form/.test(dsaid) && /One account is still empty — say “to …” or “from …”/.test(dsaid) && /Say “save” when it’s right/.test(dsaid) && !/couldn’t tell/.test(dsaid), 'It says the form is filled in, which account is still missing and how to fill it: ' + dsaid);
  ok(/5,000 dirhams/.test(dsaid), 'Amounts are spoken as words in the company’s currency (UAE → dirhams)');
  ok(await page.evaluate(() => /Say “to …” \/ “from …”/.test((document.querySelector('.rbv-bar') || {}).textContent || '')), 'The bar shows what can be said to fill it in');
  n = await nSaid(); await say('save'); await waitSaid(n);
  ok(/^It can’t be saved yet: /.test(await lastSaid()) && await page.evaluate(() => state.vouchers.length) === before, '“Save” with an account missing says what is missing and saves nothing: ' + await lastSaid());
  // accounts by name
  n = await nSaid(); await say('To office rent'); await waitSaid(n);
  const rent = await page.evaluate(() => { const l = state.ledgers.find(x => x.name === 'Office & Warehouse Rent'); const e = vform.entries.find(x => x.dr > 0); return e && e.ledgerId === l.id; });
  ok(rent && /^Paid to: Office & Warehouse Rent\.$/.test(await lastSaid()), '“To office rent” puts Office & Warehouse Rent on the paid-to line: ' + await lastSaid());
  n = await nSaid(); await say('From petty cash'); await waitSaid(n);
  ok(await page.evaluate(() => { const l = state.ledgers.find(x => x.name === 'Petty Cash'); const e = vform.entries.find(x => x.cr > 0); return e && e.ledgerId === l.id; }) && /^Paid from: Petty Cash\.$/.test(await lastSaid()), '“From petty cash” puts Petty Cash on the paid-from line');
  n = await nSaid(); await say('To emirates'); await waitSaid(n);
  ok(/^Which one: /.test(await lastSaid()) && /Emirates Trading Supplies LLC/.test(await lastSaid()), 'A name that fits several accounts → it asks which one: ' + await lastSaid());
  n = await nSaid(); await say('the first one'); await waitSaid(n);
  ok(/^Paid to: Emirates Trading Supplies LLC\.$/.test(await lastSaid()), '“The first one” picks it: ' + await lastSaid());
  n = await nSaid(); await say('To office rent'); await waitSaid(n);
  n = await nSaid(); await say('To flux capacitor'); await waitSaid(n);
  ok(/^There’s no account called “Flux Capacitor”\. Shall I create it under Indirect Expenses\?/.test(await lastSaid()) && await page.evaluate(() => !state.ledgers.some(l => /flux/i.test(l.name))), 'An unknown name offers to create the account (an expense, as it is a payment) and creates nothing yet: ' + await lastSaid());
  n = await nSaid(); await say('no'); await waitSaid(n);
  ok(/haven’t created it/.test(await lastSaid()) && await page.evaluate(() => !state.ledgers.some(l => /flux/i.test(l.name)) && rbv.create === null), '“No” creates nothing');
  n = await nSaid(); await say('Amount 6,000'); await waitSaid(n);
  ok(await page.evaluate(() => vform.entries.map(e => e.dr + e.cr).join() === '6000,6000'), '“Amount 6,000” changes both lines');
  ok(/Amount set to 6,000/.test(await lastSaid()), 'and reads it back: ' + await lastSaid());
  n = await nSaid(); await say('Narration office rent for December'); await waitSaid(n);
  ok(await page.evaluate(() => vform.narration === 'Office rent for December'), '“Narration …” sets the narration');
  n = await nSaid(); await say('Date yesterday'); await waitSaid(n);
  ok(await page.evaluate(() => vform.date === '2026-12-17') && /17 Dec 2026/.test(await lastSaid()), '“Date yesterday” sets the date: ' + await lastSaid());
  n = await nSaid(); await say('Date 5th of December'); await waitSaid(n);
  ok(await page.evaluate(() => vform.date === '2026-12-05'), '“Date 5th of December” works too');
  n = await nSaid(); await say('Date banana'); await waitSaid(n);
  ok(/didn’t catch the date/.test(await lastSaid()) && await page.evaluate(() => vform.date === '2026-12-05'), 'A date it can’t read changes nothing and says so');
  ok(await page.evaluate(() => state.vouchers.length) === before, 'Still nothing saved after the changes');
  // read back, then only "yes" saves
  n = await nSaid(); await say('save'); await waitSaid(n);
  const rb1 = await lastSaid();
  ok(/^A payment of 6,000 dirhams from Petty Cash to Office & Warehouse Rent, dated 5 Dec 2026, for “Office rent for December”\. Shall I save it\?$/.test(rb1), '“Save” first reads the whole entry back and asks: ' + rb1);
  ok(await page.evaluate(() => state.vouchers.length) === before && await page.evaluate(() => /Say “yes” to save/.test(document.querySelector('.rbv-bar').textContent)), 'Nothing is saved while it asks, and the bar says “yes” saves');
  n = await nSaid(); await say('no'); await waitSaid(n);
  ok(/Okay, not saved/.test(await lastSaid()) && await page.evaluate(() => state.vouchers.length) === before, '“No” keeps editing and saves nothing');
  n = await nSaid(); await say('save'); await waitSaid(n); n = await nSaid(); await say('yes'); await waitSaid(n);
  const sv = await page.evaluate(() => state.vouchers.length);
  ok(sv === before + 1 && /^Saved/.test(await lastSaid()), '“Save” → read back → “yes” saves exactly once: ' + await lastSaid() + ' (' + (sv - before) + ' saved)');
  ok(await page.evaluate(() => state.vouchers.some(v => v.narration === 'Office rent for December' && v.date === '2026-12-05' && v.entries.some(e => e.dr === 6000))), 'The saved entry has what was said');
  // an unsure amount → "did you mean …?"
  n = await nSaid(); await say({ t: 'Paid 15000 rent by bank', alts: ['Paid 50000 rent by bank'] }); await waitSaid(n);
  ok(/^Did you mean 15,000 or 50,000\?$/.test(await lastSaid()), 'When the recogniser wasn’t sure of an amount it asks: ' + await lastSaid());
  ok(await page.evaluate(() => state.vouchers.length) === sv, 'and nothing happens until the user answers');
  n = await nSaid(); await say('the second one'); await waitSaid(n);
  ok(await wait(() => view === 'voucher' && vform && vform.entries[0].dr === 50000), '“The second one” uses 50,000');
  n = await nSaid(); await say('cancel'); await waitSaid(n);
  // more items on an invoice started by voice
  n = await nSaid(); await say('Invoice Al Noor 10 LED panels'); await waitSaid(n);
  const inv1 = await page.evaluate(() => ({ t: vform && vform.type, amt: vform.entries.reduce((s, e) => s + (e.dr || 0), 0), items: (vform.appliedItems || []).length }));
  ok(inv1.t === 'Sales' && inv1.items === 1 && /add 5 LED panels/.test(await lastSaid()), 'An invoice by voice opens filled in, and says items can be added: ' + JSON.stringify(inv1));
  n = await nSaid(); await say('Add 5 smart door locks'); await waitSaid(n);
  const inv2 = await page.evaluate(() => ({ amt: vform.entries.reduce((s, e) => s + (e.dr || 0), 0), items: (vform.appliedItems || []).map(i => i.name || i.itemName || '').join('|') }));
  ok(inv2.amt > inv1.amt && /Added\. The invoice total is now [\d,.]+ dirhams\./.test(await lastSaid()), '“Add 5 smart door locks” adds the item and says the new total: ' + await lastSaid() + ' ' + JSON.stringify(inv2));
  n = await nSaid(); await say('save'); await waitSaid(n);
  ok(/^A sales invoice to Al Noor Supermarket LLC for [\d,.]+ (thousand )?dirhams, dated .*Shall I save it\?$/.test(await lastSaid()), 'Saving an invoice reads it back too: ' + await lastSaid());
  n = await nSaid(); await say('no'); await waitSaid(n);
  // cancel clears without saving
  n = await nSaid(); await say('Paid 750 electricity by cash'); await waitSaid(n);
  const nb = await page.evaluate(() => state.vouchers.length);
  n = await nSaid(); await say('cancel'); await waitSaid(n);
  ok(/Nothing was saved/.test(await lastSaid()) && await page.evaluate(() => state.vouchers.length) === nb && await page.evaluate(() => !rbv.draft), '“Cancel” clears the form and saves nothing');
  await page.evaluate(() => { window.isReadOnlyMode = window.__ro; });
  n = await nSaid(); await say('Paid 900 rent by bank'); await waitSaid(n);
  ok(/read-only/.test(await lastSaid()) && await page.evaluate(() => !rbv.draft), 'Read-only books: it says it can’t fill in an entry there: ' + await lastSaid());

  // ---------- stop, silence, shortcut and Esc ----------
  n = await nSaid(); await say('stop'); await waitSaid(n);
  ok(await wait(() => !rbv.on && !document.querySelector('.rbv-bar')), '“Stop” ends the session and closes the bar');
  ok(/Tap the microphone/.test(await lastSaid()), 'and says how to come back');
  await page.keyboard.press('Control+Shift+Space');
  ok(await wait(() => rbv.on && rbv.st === 'listening'), 'Ctrl+Shift+Space starts it again (no second greeting)');
  ok(await wait(() => rbv.on && rbv.st === 'idle', null, 8000), 'Two silences in a row → it pauses instead of listening forever');
  ok(await page.evaluate(() => /Paused/.test(document.querySelector('.rbv-st').textContent)), 'and shows “Paused — tap the orb to talk”');
  await say('Open the dashboard'); await page.$eval('.rbv-orb', b => b.click());
  ok(await wait(() => view === 'dashboard' && rbv.st === 'listening'), 'Tapping the orb listens again');
  await page.evaluate(() => { window.__rbvTtsSlow = window.__rbvTts; window.__rbvTts = (t) => { window.__spoken.push({ text: t }); return new Promise(r => { window.__stopSpeak = r; }); }; });
  await say('What is my cash position?');
  ok(await wait(() => rbv.st === 'speaking'), 'Speaking state while the answer is read out');
  await page.$eval('.rbv-orb', b => b.click()); await page.evaluate(() => window.__stopSpeak && window.__stopSpeak());
  ok(await wait(() => rbv.st === 'listening' || rbv.st === 'idle'), 'Tapping the orb while it speaks interrupts it and listens');
  await page.evaluate(() => { window.__rbvTts = window.__rbvTtsSlow; });

  // ---------- reading the screen and tables, and the briefing ----------
  await wait(() => rbv.st === 'listening' || rbv.st === 'idle'); await page.evaluate(() => { qaOpen = false; view = 'dashboard'; render(); if(rbv.st === 'idle') rbvListen(); });
  n = await nSaid(); await say('What am I looking at?'); await waitSaid(n);
  const scr = await lastSaid();
  ok(/^This is the Dashboard screen\./.test(scr) && /\d/.test(scr) && /dirhams/.test(scr), '“What am I looking at?” names the screen and reads its main figures: ' + scr.slice(0, 220));
  n = await nSaid(); await say('Top 5 customers by sales'); await waitSaid(n);
  n = await nSaid(); await say('Read me the top 3'); await waitSaid(n);
  const t1 = (await lastSaid()).replace(/[“”]/g, '');
  ok(/^Top customers by sales\. \d+ rows?\. 1\. [^.]+.* 2\. .* 3\. /.test(t1) && /more — say next to continue\.$/.test(t1) && !/ 4\. /.test(t1), '“Read me the top 3” reads three rows of the answer’s table: ' + t1.slice(0, 220));
  n = await nSaid(); await say('next'); await waitSaid(n);
  ok(/^4\. /.test(await lastSaid()), '“Next” carries on from row 4: ' + (await lastSaid()).slice(0, 120));
  n = await nSaid(); await say('Close the panel'); await waitSaid(n);
  n = await nSaid(); await say('Go to day book'); await waitSaid(n);
  n = await nSaid(); await say('Read the table'); await waitSaid(n);
  ok(/^\d+ rows?\. 1\. /.test(await lastSaid()), 'With Ask Your Books closed it reads the table on the screen: ' + (await lastSaid()).slice(0, 160));
  n = await nSaid(); await say('Give me my briefing'); await waitSaid(n);
  const br = await lastSaid();
  ok(/^Cash and bank: [\d.,]+ (million |thousand )?dirhams\. Sales in the last 7 days: /.test(br) && /overdue/.test(br) && /supplier bill|No supplier bills/.test(br) && /Ask me about any of these\.$/.test(br), '“Give me my briefing” covers cash, sales, overdue invoices and bills due this week: ' + br.slice(0, 260));
  await page.keyboard.press('Escape');
  ok(await wait(() => !rbv.on), 'Esc ends the session');
  // the first session of the day offers the briefing; "yes" reads it
  await page.evaluate(() => { localStorage.removeItem(rbvBriefKey()); rbv.greeted = false; });
  await say('yes'); n = await nSaid(); await page.click('#rbvFab');
  ok(await wait(n => window.__spoken.slice(n).some(x => /^Cash and bank/.test(x.text)), n), 'Saying “yes” to the offered briefing reads it');
  ok(await page.evaluate(() => !rbvBriefDue()), 'and it is offered only once a day');
  await page.keyboard.press('Escape'); await wait(() => !rbv.on);

  // ---------- hold to talk ----------
  await say('Open the day book'); await page.evaluate(() => { view = 'dashboard'; render(); window.__srCont = []; });
  n = await nSaid();
  const fb = await page.locator('#rbvFab').boundingBox();
  await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2); await page.mouse.down(); await page.waitForTimeout(700);
  ok(await wait(() => view === 'daybook'), 'Holding the button listens straight away — no greeting — and acts on what was said');
  await page.mouse.up(); await waitSaid(n);
  ok(await page.evaluate(() => window.__srCont[0] === true), 'While held, the recogniser keeps listening until the button is let go');
  ok(await page.evaluate(() => rbv.on && !rbv.hold) && /^Opening Day Book\.$/.test(await lastSaid()), 'Letting go doesn’t also count as a tap: ' + await lastSaid());
  await page.keyboard.press('Escape'); await wait(() => !rbv.on);
  ok(clean(errors).length === 0, 'No errors so far: ' + clean(errors).slice(0, 3).join(' | '));
  ok(net.length === 0, 'With the default settings nothing is downloaded from model or library sites: ' + net.slice(0, 2).join(' '));

  // ---------- settings: natural voice (stand-in Kokoro) ----------
  await page.click('#rbvFab'); await wait(() => rbv.st === 'listening');
  await page.click('[data-rbv="settings"]');
  const st = await page.evaluate(() => ({ txt: document.querySelector('.rbv-set').textContent, st: rbv.st }));
  ok(/Natural voice/.test(st.txt) && /90 MB/.test(st.txt) && /Private listening/.test(st.txt) && /150 MB/.test(st.txt) && /Ctrl\+Shift\+Space/.test(st.txt) && st.st === 'idle', 'Settings show both on-device options with their sizes, and stop listening meanwhile');
  await page.evaluate(() => { window.__gen = []; window.__rbvKokoro = async (model, prog) => { window.__kModel = model; prog({ status: 'progress', file: 'model.onnx', loaded: 45e6, total: 90e6 }); await new Promise(r => setTimeout(r, 150)); prog({ status: 'progress', file: 'model.onnx', loaded: 90e6, total: 90e6 });
    return { generate: async (t, o) => { window.__gen.push({ t, voice: o.voice, speed: o.speed }); return { audio: new Float32Array(2400), sampling_rate: 24000 }; } }; }; });
  await page.check('input[data-rbv-pref="voice"][value="natural"]');
  ok(await wait(() => /Downloading… 50%/.test((document.querySelector('[data-rbv-note="nat"]') || {}).textContent || '')), 'Turning on the natural voice downloads it with progress shown');
  ok(await wait(() => rbvNat.status === 'ready' && /Ready on this device/.test(document.querySelector('[data-rbv-note="nat"]').textContent)), 'then says it is ready on this device');
  ok(await page.evaluate(() => window.__kModel === 'onnx-community/Kokoro-82M-v1.0-ONNX'), 'The Kokoro model is the one asked for');
  await page.selectOption('select[data-rbv-pref="natVoice"]', 'bf_emma'); await page.selectOption('select[data-rbv-pref="speed"]', '1.15');
  ok(await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('rb_voice')); return p.voice === 'natural' && p.natVoice === 'bf_emma' && p.speed === 1.15; }), 'Voice and speed choices are saved');
  await page.evaluate(() => { window.__rbvTtsKeep = window.__rbvTts; delete window.__rbvTts; window.speechSynthesis && (window.__ssCalls = 0); });
  await page.click('[data-rbv="sample"]');
  ok(await wait(() => window.__gen.length >= 2), 'Play a sample speaks with the natural voice, a sentence at a time');
  const g = await page.evaluate(() => window.__gen);
  ok(g.every(x => x.voice === 'bf_emma' && x.speed === 1.15) && /^Hi!/.test(g[0].t), 'using the chosen voice and speed: ' + JSON.stringify(g[0]));
  ok(await wait(() => rbv.st === 'idle'), 'The sample doesn’t start listening by itself');
  const pt = await page.evaluate(() => document.querySelector('.rbv-set').textContent);
  ok(!/Arabic —/.test(pt) && /Russian — Denis/.test(pt) && /French — Siwis/.test(pt) && /Spanish — Davefx/.test(pt) && /Download \(63 MB\)/.test(pt) && /Arabic and other languages use your device’s voices/.test(pt) && /CC-BY 4\.0/.test(pt), 'Natural voices for Russian, French and Spanish are offered (licence-clean, French credited), each downloaded only on request');
  await page.evaluate(() => { window.__pp = []; window.__rbvPiper = async (id, prog) => { window.__pv = id; prog({ url: 'voice.onnx', loaded: 20e6, total: 63e6 }); await new Promise(r => setTimeout(r, 200));
    return { predict: async t => { window.__pp.push(t); return new Blob([new Uint8Array(64)], { type: 'audio/wav' }); } }; }; });
  await page.click('[data-rbv="piper:ru"]');
  ok(await wait(() => /Downloading… 32%/.test((document.querySelector('[data-rbv-note="pip-ru"]') || {}).textContent || '')), 'Downloading the Russian voice shows progress');
  ok(await wait(() => rbvPip.ru && rbvPip.ru.status === 'ready') && await page.evaluate(() => window.__pv === 'ru_RU-denis-medium' && rbvPrefs().piper.ru === true), 'then it is ready and remembered');
  await page.evaluate(() => { window.__pp = []; rbvSay('Добрый день. У вас хороший остаток денег.', 'ru', 'idle'); });
  ok(await wait(() => window.__pp.length >= 1), 'A Russian answer is spoken with the Russian natural voice');
  await page.evaluate(() => { window.__pp = []; window.__ssSpoke = 0; const o = window.speechSynthesis.speak.bind(window.speechSynthesis); window.speechSynthesis.speak = u => { window.__ssSpoke++; }; rbvSay('नमस्ते', 'hi', 'idle'); rbvSay('مرحبا بك', 'ar', 'idle'); });
  await page.waitForTimeout(900);
  ok(await page.evaluate(() => window.__pp.length === 0), 'Hindi and Arabic have no licence-clean natural voice, so they use device voices');
  await page.evaluate(() => { window.__rbvTts = window.__rbvTtsKeep; });

  // ---------- private on-device listening (stand-in Whisper + microphone) ----------
  await page.evaluate(() => { window.__wOpts = []; window.__rbvWhisper = async (model, prog) => { window.__wModel = model; prog({ status: 'progress', file: 'encoder.onnx', loaded: 1, total: 2 }); return async (audio, opts) => { window.__wOpts.push(opts); window.__wLen = audio.length; return { text: (window.__wText.shift() || '') }; }; };
    window.__wText = [' Open the day book. ', ' [BLANK_AUDIO] ', '']; window.__rbvMic = async () => new Float32Array(16000); });
  await page.evaluate(() => { window.__srBefore = window.__srLangs.length; });
  await page.check('input[data-rbv-pref="listen"][value="device"]');
  ok(await wait(() => rbvWh.status === 'ready'), 'Turning on private listening loads the on-device speech model');
  ok(await page.evaluate(() => window.__wModel === 'onnx-community/whisper-base'), 'Whisper base is the model asked for');
  n = await nSaid(); await page.click('[data-rbv="settings-done"]');
  ok(await wait(() => view === 'daybook'), 'Speech heard on the device is understood: “Open the day book”');
  ok(await page.evaluate(() => window.__wLen === 16000 && !('language' in window.__wOpts[0])), 'The 16 kHz recording goes to the model; language is detected when set to “same as the app”');
  ok(await page.evaluate(() => /Listening on this device/.test(document.querySelector('.rbv-foot').textContent)), 'The bar says listening happens on this device');
  ok(await wait(() => rbv.st === 'idle', null, 4000), 'Silence (“[BLANK_AUDIO]”) is ignored and it pauses after two');
  ok(await page.evaluate(() => window.__srLangs.length === window.__srBefore), 'Browser speech recognition isn’t used while private listening is on');
  ok(await page.evaluate(() => /Talk over me to interrupt/.test(rbvSettingsHtml()) && /headphones/.test(rbvSettingsHtml())), 'With private listening, settings offer “Talk over me to interrupt” (best with headphones)');
  await page.evaluate(() => { rbvSetPref('barge', true); window.__rbvVad = cb => { window.__barge = cb; }; window.__wText = ['Open the dashboard']; window.__rbvTtsSlow = window.__rbvTts;
    window.__rbvTts = t => { window.__spoken.push({ text: t }); return new Promise(r => { window.__stopSpeak = r; }); }; rbvSay('Here is a long answer that keeps going and going.', 'en'); });
  ok(await wait(() => typeof window.__barge === 'function' && rbv.st === 'speaking'), 'While it speaks it watches for the user starting to talk');
  await page.evaluate(() => window.__barge());
  ok(await wait(() => view === 'dashboard'), 'Talking over it stops the answer and what was said is acted on');
  await page.evaluate(() => { window.__rbvTts = window.__rbvTtsSlow; window.__stopSpeak && window.__stopSpeak(); rbvSetPref('barge', false); delete window.__rbvVad; });

  // ---------- language ----------
  await page.evaluate(() => { rbvSetPref('listen', 'browser'); rbvSetPref('lang', 'hi'); window.__srLangs = []; });
  await page.$eval('.rbv-orb', b => b.click());
  ok(await wait(() => window.__srLangs.length > 0 && window.__srLangs[0] === 'hi-IN'), 'Choosing Hindi listens in Hindi (hi-IN)');
  await page.evaluate(() => { rbvSetPref('lang', 'auto'); }); await page.keyboard.press('Escape');

  // ---------- the Android app's own speech recognition ----------
  await page.evaluate(() => { localStorage.removeItem('rb_ask_voice_ok'); window.__nat = []; window.__natSay = ['Open the balance sheet']; window.__srBefore = window.__srLangs.length;
    window.RBNative = { micStatus: () => 'granted', requestMic(){}, speechStop(){}, speechCancel(){},
      speechStart(lang, cont){ window.__nat.push([lang, cont]); const ph = window.__natSay.shift();
        setTimeout(() => window.rbvNativeSpeech && window.rbvNativeSpeech(JSON.stringify({ type: 'partial', text: 'open the' })), 20);
        setTimeout(() => window.rbvNativeSpeech && window.rbvNativeSpeech(ph ? { type: 'final', text: ph, alts: [] } : { type: 'error', error: 'no-match' }), 90); } }; });
  await page.click('#rbvFab');
  ok(await page.evaluate(() => /phone’s speech service/.test((document.querySelector('.rbv-consent') || {}).textContent || '')), 'In the Android app the consent names the phone’s speech service');
  await page.click('[data-rbv="consent-yes"]');
  ok(await wait(() => view === 'reports' && reportsSelected === 'balanceSheet'), 'and it listens through the phone’s own speech recognition');
  ok(await page.evaluate(() => window.__nat.length > 0 && window.__srLangs.length === window.__srBefore && /Your phone turns speech into text/.test(document.querySelector('.rbv-foot').textContent)), 'not the browser’s, and the bar says so');
  ok(await page.evaluate(() => /Phone speech recognition/.test(rbvSettingsHtml())), 'Settings call it “Phone speech recognition”');
  await page.keyboard.press('Escape'); await page.evaluate(() => { delete window.RBNative; localStorage.setItem('rb_ask_voice_ok', '1'); });

  // ---------- capabilities ----------
  const cap = await page.evaluate(() => abAnswer('What can you do?', null).text);
  ok(/Voice assistant/.test(cap) && /Ctrl\+Shift\+Space/.test(cap) && /reads entries back before saving/.test(cap) && /hold the button to talk/.test(cap), '“What can you do?” mentions the voice assistant and its new abilities');
  ok(clean(errors).length === 0, 'No errors: ' + clean(errors).slice(0, 3).join(' | '));
  ok(net.length === 0, 'The stand-ins were used — no real model download was attempted in the test: ' + net.slice(0, 2).join(' '));
  await browser.close();

  // ---------- phone layout ----------
  const m = await open(FILE, { viewport:{ width:390, height:844 }, ctx:{ timezoneId: 'Asia/Dubai', isMobile: true, hasTouch: true }, initScript: FAKE });
  await m.page.clock.setFixedTime(new Date(TODAY + 'T10:00:00Z'));
  await m.page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.setItem('rb_ask_voice_ok', '1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies(); const c = companies.find(x => x.id === 'co_skdemo'); await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; render(); });
  await m.page.waitForTimeout(400);
  const mw = await m.page.evaluate(() => [rbvClean('You have **₹13,41,34,940.00** in cash'), rbvClean('₹5.39 L due'), rbvClean('Profit ₹2.26 Cr, down −₹29.96 L'), rbvClean('A fee of ₹250.50'), rbvClean('Margin 11.7% on 3 items')]);
  ok(mw[0] === 'You have 13.41 crore rupees in cash' && mw[1] === '5.39 lakh rupees due' && mw[2] === 'Profit 2.26 crore rupees, down minus 29.96 lakh rupees' && mw[3] === 'A fee of 250.5 rupees' && mw[4] === 'Margin 11.7% on 3 items', 'India: amounts are spoken in crore and lakh rupees: ' + JSON.stringify(mw));
  ok(await m.page.evaluate(() => ['rbvFab', 'qaFab', 'diFab'].every(i => getComputedStyle(document.getElementById(i)).display === 'none')), 'Phone: the round buttons wait behind one button');
  await m.page.click('#rbHelpFab'); await m.page.waitForTimeout(150);
  const mf = await m.page.evaluate(() => { const r = id => { const e = document.getElementById(id); if(!e) return null; const b = e.getBoundingClientRect(); return b.width ? b : null; };
    const a = r('rbvFab'), q = r('qaFab'), d = r('diFab'), bn = document.querySelector('.rb-bnav'), bb = bn && bn.getBoundingClientRect(); const over = (x, y) => x && y && !(x.right <= y.left || y.right <= x.left || x.bottom <= y.top || y.bottom <= x.top);
    return { a: a && [Math.round(a.left), Math.round(a.top), Math.round(a.width)], over: over(a, q) || over(a, d) || (bb && bb.height ? over(a, bb) : false), sw: document.documentElement.scrollWidth }; });
  ok(mf.a && mf.a[2] === 44 && !mf.over && mf.sw <= 390, 'Phone: a 44px voice button that doesn’t cover the other buttons or the bottom bar, no sideways scroll: ' + JSON.stringify(mf));
  await m.page.evaluate(() => { window.__heard.push('Who owes me the most?'); });
  await m.page.click('#rbvFab');
  await m.page.waitForFunction(() => window.__spoken.length >= 2, null, { timeout: 6000 }).catch(() => {});
  const mb = await m.page.evaluate(() => { const b = document.querySelector('.rbv-bar').getBoundingClientRect(); const hid = id => { const e = document.getElementById(id); return !e || getComputedStyle(e).display === 'none'; };
    return { l: Math.round(b.left), r: Math.round(b.right), t: Math.round(b.top), bt: Math.round(b.bottom), fabsHidden: hid('qaFab') && hid('diFab') && hid('rbvFab'), sw: document.documentElement.scrollWidth, said: window.__spoken.length }; });
  ok(mb.l >= 0 && mb.r <= 390 && mb.t >= 0 && mb.bt <= 844 && mb.sw <= 390, 'Phone: the voice bar fits the screen: ' + JSON.stringify(mb));
  ok(mb.fabsHidden && mb.said >= 2, 'Phone: the round buttons step aside while the bar is open, and the answer is spoken');
  await m.page.screenshot({ path: process.env.SHOT_DIR ? process.env.SHOT_DIR + '/voice_phone.png' : '/dev/null' }).catch(() => {});
  ok(clean(m.errors).length === 0, 'Phone: no errors: ' + clean(m.errors).slice(0, 3).join(' | '));
  await m.browser.close();

  console.log(`\nVoice assistant: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
