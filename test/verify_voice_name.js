// The assistant's name: Reko unless the user changes it (⚙️ settings or "call yourself …"), understood at the start of
// a command, and "Answer to my name" — listening for the name while the app is open, only with speech recognition that
// runs on this device. Speech recognition (with the browser's on-device mode) and speech output are stand-ins.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const FAKE = () => {
  window.__heard = []; window.__wakeHeard = []; window.__spoken = []; window.__aiReq = []; window.__srMade = []; window.__installs = 0; window.__localAvail = 'downloadable';
  class FakeSR { constructor(){ this.lang = ''; this.continuous = false; window.__srMade.push(this); }
    static async available(o){ window.__availAsked = o; return window.__localAvail; }
    static async install(o){ window.__installs++; window.__localAvail = 'available'; return true; }
    start(){ this.started = true;
      if(this.continuous && this.processLocally){ // listening for the name
        const tick = () => { if(this._dead) return; if(window.__wakeHeard.length){ const t = window.__wakeHeard.shift(); const r = [{ transcript: t, confidence: 0.8 }]; r.isFinal = true; this.onresult && this.onresult({ resultIndex: 0, results: [r] }); } this._t = setTimeout(tick, 30); };
        this._t = setTimeout(tick, 30); return; }
      const t0 = performance.now(), tick = () => {
        if(this._dead) return;
        if(!window.__heard.length && performance.now() - t0 < 1200){ this._t = setTimeout(tick, 25); return; }
        const t = window.__heard.length ? window.__heard.shift() : '';
        if(t){ const r = [{ transcript: t, confidence: 0.6 }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); }
        this.onend && this.onend(); }; this._t = setTimeout(tick, 30); }
    stop(){} abort(){ this._dead = true; this.aborted = true; clearTimeout(this._t); } }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
  window.__rbvTts = (text, lang) => { window.__spoken.push({ text, lang }); return new Promise(r => setTimeout(r, 20)); };
  window.__rbvAiTest = async body => { window.__aiReq.push(body); return { action: 'clarify', reply: 'Sorry, could you say that again?', lang: 'en', sure: 'high' }; };
};

(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, secure: true, ctx:{ timezoneId: 'Asia/Dubai' }, initScript: FAKE });
  await page.clock.setFixedTime(new Date('2026-12-18T10:00:00Z'));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.setItem('rb_ask_voice_ok', '1'); localStorage.removeItem('rb_voice'); localStorage.removeItem('rb_voice_intro'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies();
    const c = companies.find(x => x.id === UAE_DEMO_COMPANY_ID); await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; render();
    localStorage.setItem(abCoKey('rb_voice_brief_'), abToday()); window.isReadOnlyMode = () => false; aiBook().settings.gemini = false; });
  await page.waitForTimeout(300);
  const wait = (fn, arg, t = 6000) => page.waitForFunction(fn, arg, { timeout: t }).then(() => true, () => false);
  const lastSaid = () => page.evaluate(() => (window.__spoken[window.__spoken.length - 1] || {}).text || '');
  const nSaid = () => page.evaluate(() => window.__spoken.length);
  const talk = async ph => { const n = await nSaid(); await page.evaluate(p => window.__heard.push(p), ph); await wait(n => window.__spoken.length > n, n); await page.waitForTimeout(60); return lastSaid(); };
  const head = () => page.evaluate(() => document.querySelector('.rbv-h b')?.textContent || '');
  const wakeRec = () => page.evaluate(() => { const r = rbvWake.rec; return r ? { local: r.processLocally === true, cont: r.continuous === true, started: !!r.started } : null; });

  // ---------- the name ----------
  ok(await page.evaluate(() => rbvName() === 'Reko' && /Voice assistant Reko/.test(document.getElementById('rbvFab').getAttribute('aria-label'))), 'Called Reko unless changed; the button says so');
  await require('./harness').talk(page); await wait(() => window.__spoken.length > 0);
  ok(/^Hi Priya! I’m Reko\. What can I do for you\?$/.test(await lastSaid()), 'The first greeting introduces itself: ' + await lastSaid());
  ok(/^\s*Reko/.test(await head()), 'The bar shows the name: ' + await head());
  await page.evaluate(() => { rbvEnd(); rbv.greeted = false; }); await page.waitForTimeout(400); await require('./harness').talk(page); await wait(() => window.__spoken.length > 1);
  ok(/^Hi Priya! What can I do for you\?$/.test(await lastSaid()), 'Only once — the next greeting is the usual one');
  let s = await talk('What’s your name?'); ok(/^I’m Reko, your assistant in The Reckoning Books/.test(s) && /“Reko, show today’s sales”/.test(s), '“What’s your name?” → I’m Reko');
  s = await talk('Reko, what’s 5% VAT on 12400?'); ok(/620/.test(s), 'A command that starts with the name works: ' + s);
  s = await talk('hey Rico what’s 5% VAT on 100'); ok(/\b5\b/.test(s) && /105/.test(s), 'A near spelling from the recogniser (“Rico”) works too: ' + s);
  s = await talk('Reko'); ok(/^Yes Priya\? I’m listening\.$/.test(s), 'Just the name → “Yes Priya? I’m listening.”');
  s = await talk('Call yourself Alexa'); ok(/I can’t use “Alexa”/.test(s) && /other voice assistants/.test(s) && await page.evaluate(() => rbvName() === 'Reko'), 'Names of other voice assistants are refused');
  s = await talk('Call yourself save'); ok(/is a command|That word is a command/.test(s), 'A command word is refused as a name');
  s = await talk('Call yourself maya'); ok(/^Okay — from now on I’m Maya\./.test(s) && await page.evaluate(() => rbvName() === 'Maya'), 'Renamed by voice: Maya');
  ok(/^\s*Maya/.test(await head()), 'The bar shows the new name');
  s = await talk('Maya, what’s 5% VAT on 200?'); ok(/210/.test(s), 'The new name works at the start of a command');
  ok(await page.evaluate(() => !rbvNameStrip('Reko show sales').named), 'The old name no longer counts');

  // ---------- settings ----------
  await page.evaluate(() => rbvAct('settings')); await page.waitForTimeout(150);
  let st = await page.evaluate(() => document.querySelector('.rbv-set')?.innerText || '');
  ok(/🏷️ My name/.test(st) && await page.evaluate(() => document.getElementById('rbvName').value === 'Maya'), 'Settings show “My name” with the current name');
  await page.fill('#rbvName', 'A'); await page.click('[data-rbv="name-save"]'); await page.waitForTimeout(100);
  ok(await page.evaluate(() => rbvName() === 'Maya'), 'A one-letter name isn’t saved');
  await page.fill('#rbvName', 'nila'); await page.click('[data-rbv="name-save"]'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => rbvName() === 'Nila' && rbvPrefs().name === 'Nila'), 'Saved from settings: Nila');

  // ---------- answer to my name ----------
  ok(await page.evaluate(() => { const c = document.querySelector('[data-rbv-pref="wake"]'); return c && !c.disabled && !c.checked; }), '“Answer to my name” is offered, off by default');
  st = await page.evaluate(() => document.querySelector('.rbv-set')?.innerText || '');
  ok(/runs on this device; nothing is sent while I wait/.test(st), 'It explains the listening runs on the device');
  await page.click('[data-rbv-pref="wake"]'); await wait(() => rbvWake.state === 'available');
  ok(await page.evaluate(() => window.__installs === 1 && window.__availAsked && window.__availAsked.processLocally === true && rbvPrefs().wake === true), 'Turning it on asks the browser for its on-device speech pack');
  await page.evaluate(() => rbvEnd()); await wait(() => !!rbvWake.rec && rbvWake.rec.started);
  let w = await wakeRec(); ok(w && w.local && w.cont, 'Closed: it listens for the name, on the device only: ' + JSON.stringify(w));
  ok(await page.evaluate(() => document.getElementById('rekoBtn').classList.contains('is-wake') && /Listening on this device for “Nila”/.test(document.getElementById('rekoBtn').title)), 'The button shows it is listening for “Nila”');
  let n = await nSaid();
  await page.evaluate(() => window.__wakeHeard.push('who owes me the most')); await page.waitForTimeout(500);
  ok(await page.evaluate(() => !rbv.on) && await nSaid() === n, 'Speech without the name is ignored');
  await page.evaluate(() => window.__wakeHeard.push('Nila what’s 5% VAT on 1000')); await wait(n => window.__spoken.length > n, n);
  ok(await page.evaluate(() => rbv.on && !rbvWake.rec) && /1,050|1050/.test(await lastSaid()), '“Nila, …” wakes it and the command is done: ' + await lastSaid());
  await page.evaluate(() => rbvEnd()); await wait(() => !!rbvWake.rec && rbvWake.rec.started);
  n = await nSaid(); await page.evaluate(() => window.__wakeHeard.push('hey nila')); await wait(n => window.__spoken.length > n, n);
  ok(/^Yes Priya\? What can I do for you\?$/.test(await lastSaid()), 'Just “hey Nila” → “Yes Priya? What can I do for you?”');
  await page.evaluate(() => rbvEnd()); await wait(() => !!rbvWake.rec && rbvWake.rec.started);
  // pauses when the tab is hidden
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(200); ok(await page.evaluate(() => !rbvWake.rec), 'Pauses while the tab is hidden');
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok(await wait(() => !!rbvWake.rec), '…and listens again when the tab is back');
  // another microphone use in the app comes first
  await page.evaluate(() => { const R = new SpeechRecognition(); window.__other = R; R.start(); });
  ok(await page.evaluate(() => !rbvWake.rec && window.__srMade.some(r => r.processLocally && r.aborted)), 'Steps aside when another part of the app uses the microphone');
  await page.evaluate(() => { window.__other.abort(); render(); }); await wait(() => !!rbvWake.rec);
  // a blocked microphone turns it off with a clear note
  await page.evaluate(() => rbvWake.rec.onerror({ error: 'not-allowed' }));
  ok(await page.evaluate(() => !rbvPrefs().wake && !rbvWake.rec && /microphone is blocked/.test(rbv.note)), 'A blocked microphone turns it off and says why');
  // a browser without on-device speech: not offered
  await page.evaluate(() => { window.__localAvail = 'unavailable'; rbvWake.state = 'unknown'; rbv.note = ''; rbvStart(); }); await page.waitForTimeout(300);
  await page.evaluate(() => rbvAct('settings')); await page.waitForTimeout(300); await page.evaluate(() => rbvPaint()); await page.waitForTimeout(100);
  st = await page.evaluate(() => document.querySelector('.rbv-set')?.innerText || '');
  ok(await page.evaluate(() => document.querySelector('[data-rbv-pref="wake"]').disabled) && /can’t recognise speech on this device/.test(st), 'Without on-device speech it isn’t offered, and says why');

  // ---------- AI mode knows the name, and the name isn't sent as part of the words ----------
  await page.evaluate(() => { rbvAct('settings'); aiBook().settings.gemini = true; rbvSetPref('ai', true); rbvPaint(); });
  await page.evaluate(() => { if(!rbv.on) rbvStart(); else if(rbv.st !== 'listening') rbvListen(); }); await page.waitForTimeout(200);
  await talk('Nila jot down that noor will call monday');
  const req = await page.evaluate(() => { const b = window.__aiReq[window.__aiReq.length - 1]; return b ? { sys: b.systemInstruction.parts[0].text, user: b.contents[0].parts[0].text } : null; });
  ok(req && /Your name, as the user calls you, is Nila\./.test(req.sys) && /The user said: "jot down that noor will call monday"/.test(req.user), 'The AI is told the name, and gets the words without it: ' + JSON.stringify(req && { u: req.user.slice(-120), n: (req.sys.match(/Your name[^.]*\./)||[''])[0] }) + ' on=' + await page.evaluate(() => [rbv.on, rbvAiOn(), rbv.st, window.__aiReq.length].join()));

  // capabilities
  const cap = await page.evaluate(() => { try{ return JSON.stringify(abHCapabilities()); }catch(e){ return ''; } });
  ok(/Answer to my name/.test(cap) && /Reko unless you change it/.test(cap), '“What can you do?” mentions the name');
  ok(clean(errors).length === 0, 'No page errors: ' + clean(errors).join(' | '));
  console.log(`Voice assistant name: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
