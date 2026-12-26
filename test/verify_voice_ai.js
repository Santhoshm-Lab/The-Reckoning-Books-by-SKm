// Voice assistant ✨ AI mode: a cloud AI (Gemini through Firebase AI Logic) works out what was meant, and the
// assistant's own engine does the work. The AI is a stand-in here (window.__rbvAiTest): it records each request and
// answers from a script, so the test checks what is sent, what is never sent, and how each kind of answer is carried out.
// Speech recognition and speech output are stand-ins too (see the first voice test).
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const FAKE = () => {
  window.__heard = []; window.__spoken = []; window.__aiReq = []; window.__aiPlan = {};
  class FakeSR { constructor(){ this.lang = ''; }
    start(){ const t0 = performance.now(), tick = () => {
      if(this._dead) return;
      if(!window.__heard.length && performance.now() - t0 < 1200){ this._t = setTimeout(tick, 25); return; }
      const t = window.__heard.length ? window.__heard.shift() : '';
      if(t){ const r = [{ transcript: t, confidence: 0.6 }, { transcript: t + ' please', confidence: 0.3 }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); }
      this.onend && this.onend(); }; this._t = setTimeout(tick, 30); }
    stop(){} abort(){ this._dead = true; clearTimeout(this._t); } }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
  window.__rbvTts = (text, lang) => { window.__spoken.push({ text, lang }); return new Promise(r => setTimeout(r, 20)); };
  // the stand-in AI: answers from __aiPlan by what the user said
  window.__rbvAiTest = async body => {
    window.__aiReq.push(body); await new Promise(r => setTimeout(r, 30));
    const txt = body.contents[0].parts[0].text, said = (txt.match(/The user said: "([^"]*)"/) || [])[1] || '';
    const p = window.__aiPlan[said];
    if(p === 'throw') throw new Error('network down');
    if(typeof p === 'function') return p(txt);
    return p || { action: 'clarify', reply: 'Sorry, could you say that again?', lang: 'en' };
  };
};

(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, secure: true, ctx:{ timezoneId: 'Asia/Dubai' }, initScript: FAKE });
  await page.clock.setFixedTime(new Date('2026-12-18T10:00:00Z'));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.setItem('rb_ask_voice_ok', '1'); localStorage.removeItem('rb_voice'); localStorage.removeItem('rb_voice_ai_use'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies();
    const c = companies.find(x => x.id === UAE_DEMO_COMPANY_ID); await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; render();
    ['rb_voice_words_', 'rb_voice_rem_', 'rb_voice_notes_', 'rb_voice_ai_log_'].forEach(k => localStorage.removeItem(abCoKey(k))); localStorage.setItem(abCoKey('rb_voice_brief_'), abToday());
    window.isReadOnlyMode = () => false; aiBook().settings.gemini = false; });
  await page.waitForTimeout(300);
  const wait = (fn, arg, t = 6000) => page.waitForFunction(fn, arg, { timeout: t }).then(() => true, () => false);
  const lastSaid = () => page.evaluate(() => (window.__spoken[window.__spoken.length - 1] || {}).text || '');
  const nSaid = () => page.evaluate(() => window.__spoken.length);
  const nReq = () => page.evaluate(() => window.__aiReq.length);
  const lastReq = () => page.evaluate(() => { const b = window.__aiReq[window.__aiReq.length - 1]; return b ? { sys: b.systemInstruction.parts[0].text, user: b.contents[0].parts[0].text, gen: b.generationConfig } : null; });
  const plan = (said, ans) => page.evaluate(([s, a]) => { window.__aiPlan[s] = a; }, [said, ans]);
  const talk = async ph => { const n = await nSaid(); await page.evaluate(p => window.__heard.push(p), ph); await wait(n => window.__spoken.length > n, n); await page.waitForTimeout(60); return lastSaid(); };
  const form = () => page.evaluate(() => vform && view === 'voucher' ? { type: vform.type, amt: vform.entries.map(e => e.dr + e.cr).join(), led: vform.entries.map(e => e.ledgerId ? rbvLedgerName(e.ledgerId) : '').join(' | ') } : null);
  const home = () => page.evaluate(() => { view = 'dashboard'; vform = null; modal = null; render(); });

  await require('./harness').talk(page); await wait(() => window.__spoken.length > 0);
  ok(/^Hi Priya!( I’m Reko\.)? What can I do for you\?$/.test(await lastSaid()), 'Starts with a greeting');

  // ---------- off by default ----------
  await talk('Paid 750 by cash');
  ok(await nReq() === 0 && await page.evaluate(() => !rbvPrefs().ai && !rbvAiOn()), 'AI mode is off by default — nothing is sent');
  await talk('cancel'); await home();

  // ---------- turning it on ----------
  await page.click('[data-rbv="settings"]');
  const set0 = await page.evaluate(() => document.querySelector('.rbv-set').textContent);
  ok(/✨ AI mode — understands any wording, in many languages/.test(set0) && /Your balances, reports and vouchers are never sent/.test(set0) && /still asks before saving anything/.test(set0), 'Settings explain AI mode and what is and isn’t sent');
  await page.check('[data-rbv-pref="ai"]');
  ok(await wait(() => rbvPrefs().ai && aiBook().settings.gemini === true && rbvAiOn()), 'Ticking it asks first, then turns on cloud AI for the company (the AI Accountant switch)');
  ok(await page.evaluate(() => !!document.querySelector('.rbv-ai') && /✨ AI mode: what you say goes to Gemini/.test(document.querySelector('.rbv-foot').textContent)), 'The bar shows a ✨ AI badge and says what is sent');
  const set1 = await page.evaluate(() => document.querySelector('.rbv-set').textContent);
  ok(/Daily limit on this device/.test(set1) && /Your rules for the assistant/.test(set1) && /What the AI understood/.test(set1), 'Its controls: a daily limit, your own rules, and a list of what it understood');
  await page.fill('#rbvAiRules', 'Bank payments go from Emirates NBD unless I say otherwise.');
  await page.click('[data-rbv="ai-rules-save"]');
  ok(await wait(() => aiBook().settings.voiceRules === 'Bank payments go from Emirates NBD unless I say otherwise.'), 'Your rules are saved for the company');
  await page.click('[data-rbv="settings-done"]'); await wait(() => rbv.st === 'listening');

  // ---------- messy speech becomes a clean command ----------
  await plan('uh so I paid like twelve fifty for the electric bill in cash yeah', { action: 'command', command: 'Paid 1250 for electricity by cash', lang: 'en' });
  let s = await talk('uh so I paid like twelve fifty for the electric bill in cash yeah'); let f = await form();
  ok(f && f.type === 'Payment' && f.amt === '1250,1250' && /DEWA/.test(f.led) && /^Ready to record: Payment: 1,250 dirhams/.test(s), 'Rambling speech → the AI’s command → the entry is drafted: ' + s.slice(0, 60));
  ok(await page.evaluate(() => /✨ Understood: Paid 1250 for electricity by cash/.test(document.querySelector('.rbv-ai-as').textContent) && /twelve fifty/.test(document.querySelector('.rbv-you').textContent)), 'The bar shows what you said and what it understood');
  let R = await lastReq();
  ok(/Commands the engine understands/.test(R.sys) && /Never invent amounts/.test(R.sys) && /Bank payments go from Emirates NBD unless I say otherwise\./.test(R.sys), 'The AI gets the command list, the safety rules and your rules');
  ok(/The user said: "uh so I paid like twelve fifty/.test(R.user) && /other guesses: "uh so I paid like twelve fifty .* please"/.test(R.user) && /DEWA/.test(R.user) && /Al Noor Supermarket LLC/.test(R.user) && /LED Panel 60x60/.test(R.user), 'It is sent the words, the other guesses, and account and item names');
  ok(R.gen.responseMimeType === 'application/json' && R.gen.responseSchema && R.gen.responseSchema.properties.action.enum.join() === 'command,reply,clarify', 'It must answer in a fixed JSON shape');
  const n1 = await nReq(); s = await talk('cancel');
  ok(await nReq() === n1, 'Short answers (“cancel”, “yes”, “save”…) stay on the device — instant, nothing sent');
  await home();

  // ---------- other languages ----------
  await plan('बिजली का बिल 900 रुपये बैंक से दिया', { action: 'command', command: 'Paid 900 for electricity by bank', lang: 'hi' });
  await talk('बिजली का बिल 900 रुपये बैंक से दिया'); f = await form();
  ok(f && f.type === 'Payment' && f.amt === '900,900' && /NBD/.test(f.led), 'Hindi speech → an English command → the entry: ' + JSON.stringify(f));
  await talk('cancel'); await home();

  // ---------- questions: answered from the books on the device; figures are never sent ----------
  await plan('mujhe sabse zyada paisa kaun deta hai', { action: 'command', command: 'Who owes me the most?', lang: 'hi' });
  s = await talk('mujhe sabse zyada paisa kaun deta hai');
  ok(/880,2\d\d|880 thousand|Ajman Retail/.test(s), 'A question goes to the app, which answers it from the books: ' + s.slice(0, 80));
  await plan('and how about my sales last month', { action: 'command', command: 'What were my sales last month?', lang: 'en' });
  s = await talk('and how about my sales last month'); R = await lastReq();
  ok(!/880,2\d\d|440,884|198,355/.test(R.user) && /…/.test(R.user) && /Ajman Retail/.test(R.user), 'The assistant’s earlier answers are sent with the amounts blanked out');
  ok(/^Revenue/.test(s) || /sales/i.test(s), 'Follow-up answered: ' + s.slice(0, 60));

  // ---------- a reply, a question back ----------
  await plan('you are really helpful today', { action: 'reply', reply: 'Thank you! Happy to help.', lang: 'en' });
  s = await talk('you are really helpful today'); ok(s === 'Thank you! Happy to help.', 'Small talk gets a short reply');
  await plan('send it to him', { action: 'clarify', reply: 'Send what, and to whom — a payment reminder or a statement?', lang: 'en' });
  s = await talk('send it to him'); ok(/^Send what, and to whom/.test(s), 'When it can’t tell, it asks back');

  // ---------- one more try when the engine can’t follow ----------
  await page.evaluate(() => { window.__aiPlan['put down that noor will call back monday'] = txt => /couldn’t follow your last command/.test(txt) ? { action: 'command', command: 'Note on Al Noor: will call back on Monday', lang: 'en' } : { action: 'command', command: 'Jot noor callback monday', lang: 'en' }; });
  const nr = await nReq();
  s = await talk('put down that noor will call back monday');
  await wait(() => /^Noted on Al Noor/.test((window.__spoken[window.__spoken.length - 1] || {}).text || '')); s = await lastSaid();
  ok(/^Noted on Al Noor Supermarket LLC: “will call back on Monday”/.test(s) && await nReq() === nr + 2, 'If the engine can’t follow the AI’s command, the AI gets one more try: ' + s.slice(0, 70));
  ok(!(await page.evaluate(() => window.__spoken.slice(-3).map(x => x.text).join(' '))).includes('I couldn’t match'), 'The failed first try isn’t spoken');

  // ---------- when the AI can’t be reached ----------
  await plan('go to day book', 'throw');
  s = await talk('go to day book');
  ok(await page.evaluate(() => view === 'daybook') && /^Opening/.test(s) && await page.evaluate(() => /AI mode couldn’t be reached/.test(rbv.note)), 'No connection → the on-device assistant answers, and says so');
  await home();

  // ---------- daily limit ----------
  await page.evaluate(() => { rbvSetPref('aiLimit', 50); localStorage.setItem('rb_voice_ai_use', JSON.stringify({ d: abToday(), n: 50 })); });
  const nl = await nReq(); s = await talk('Open reports');
  ok(await nReq() === nl && await page.evaluate(() => view === 'reports' && /today’s 50 AI requests/.test(rbv.note)), 'At the daily limit it stops sending and the on-device assistant answers');
  await page.evaluate(() => { localStorage.removeItem('rb_voice_ai_use'); rbvSetPref('aiLimit', 200); }); await home();

  // ---------- things that never go to the AI ----------
  const nt = await nReq();
  await talk('When I say the landlord, I mean office rent');
  ok(await nReq() === nt, 'Teaching words stays on the device');
  await page.evaluate(() => { view = 'voucher'; vform = null; render(); });
  await plan('type into the narration box', { action: 'command', command: 'Dictate into the narration', lang: 'en' });
  s = await talk('type into the narration box'); ok(/^Dictating into the narration box/.test(s), 'Dictation is started through the AI…');
  const nd = await nReq();
  await page.evaluate(() => window.__heard.push('paid the office rent for november'));
  ok(await wait(() => document.getElementById('vnarr').value === 'Paid the office rent for november') && await nReq() === nd, '…but what you dictate is typed on the device, never sent');
  await talk('done'); await home();

  // ---------- switching off ----------
  s = await talk('AI mode off'); ok(/^AI mode is off/.test(s) && await page.evaluate(() => !rbvPrefs().ai), '“AI mode off” by voice');
  const no = await nReq(); await talk('Show sales last month'); ok(await nReq() === no, 'Off → nothing is sent');
  s = await talk('AI mode on'); ok(/^AI mode is on/.test(s) && await page.evaluate(() => rbvAiOn()), '“AI mode on” by voice');
  await page.evaluate(() => { aiBook().settings.gemini = false; });
  const nc = await nReq(); await talk('Show sales last month');
  ok(await nReq() === nc, 'If cloud AI is turned off for the company, nothing is sent even with AI mode ticked');
  await page.click('[data-rbv="settings"]');
  ok(await page.evaluate(() => /Cloud AI is off for this company/.test(document.querySelector('.rbv-set').textContent)), 'Settings say why AI mode isn’t working');
  const lg = await page.evaluate(() => document.querySelector('.rbv-set').textContent);
  ok(/“type into the narration box” → Dictate into the narration/.test(lg) && /error: network down/.test(lg) && await page.evaluate(() => rbvAiLog().length >= 8), 'The list shows what the AI understood, newest first, errors included');
  await page.click('[data-rbv="ai-log-clear"]');
  ok(await page.evaluate(() => rbvAiLog().length === 0 && /Nothing yet/.test(document.querySelector('.rbv-set').textContent)), 'The list can be cleared');

  ok(await page.evaluate(() => /✨ AI mode/.test(abAnswer('What can you do?', null).text)), '“What can you do?” mentions AI mode');
  ok(clean(errors).length === 0, 'No errors: ' + clean(errors).slice(0, 3).join(' | '));
  await browser.close();
  console.log(`\nVoice AI mode: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
