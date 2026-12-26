// The voice assistant's safety rules. The app enforces them itself, whatever the AI or the speech recogniser gets wrong:
// a second "yes" for big amounts, no deleting by voice, duplicate / date / below-zero warnings, "15 or 50?", no silent
// new accounts, tax from the books' own rates, private mode pausing AI mode, access limits, "Did you mean …?" when the
// AI is unsure, stop/cancel on the device, and "🎙️ by voice" in the sealed audit trail.
// The AI, speech recognition and speech output are stand-ins (see test/verify_voice_ai.js).
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const FAKE = () => {
  window.__heard = []; window.__spoken = []; window.__aiReq = []; window.__aiPlan = {}; window.__altNext = null;
  class FakeSR { constructor(){ this.lang = ''; }
    start(){ const t0 = performance.now(), tick = () => {
      if(this._dead) return;
      if(!window.__heard.length && performance.now() - t0 < 1200){ this._t = setTimeout(tick, 25); return; }
      const t = window.__heard.length ? window.__heard.shift() : '';
      if(t){ const alt = window.__altNext || t + ' please'; window.__altNext = null; const r = [{ transcript: t, confidence: 0.6 }, { transcript: alt, confidence: 0.3 }]; r.isFinal = true; this.onresult && this.onresult({ results: [r] }); }
      this.onend && this.onend(); }; this._t = setTimeout(tick, 30); }
    stop(){} abort(){ this._dead = true; clearTimeout(this._t); } }
  window.SpeechRecognition = FakeSR; window.webkitSpeechRecognition = FakeSR;
  window.__rbvTts = (text, lang) => { window.__spoken.push({ text, lang }); return new Promise(r => setTimeout(r, 20)); };
  window.__rbvAiTest = async body => {
    window.__aiReq.push(body); await new Promise(r => setTimeout(r, 30));
    const txt = body.contents[0].parts[0].text, said = (txt.match(/The user said: "([^"]*)"/) || [])[1] || '';
    const p = window.__aiPlan[said];
    if(typeof p === 'function') return p(txt);
    return p || { action: 'clarify', reply: 'Sorry, could you say that again?', lang: 'en', sure: 'high' };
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
    window.isReadOnlyMode = () => false; aiBook().settings.gemini = false; delete aiBook().settings.voiceBig; });
  await page.waitForTimeout(300);
  const wait = (fn, arg, t = 6000) => page.waitForFunction(fn, arg, { timeout: t }).then(() => true, () => false);
  const lastSaid = () => page.evaluate(() => (window.__spoken[window.__spoken.length - 1] || {}).text || '');
  const nReq = () => page.evaluate(() => window.__aiReq.length);
  const nV = () => page.evaluate(() => state.vouchers.length);
  const talk = async (ph, alt) => { const n = await page.evaluate(() => window.__spoken.length); await page.evaluate(([p, a]) => { if(a) window.__altNext = a; window.__heard.push(p); }, [ph, alt || null]); await wait(n => window.__spoken.length > n, n); await page.waitForTimeout(60); return lastSaid(); };
  const saved = (n0) => wait(n0 => state.vouchers.length > n0, n0, 4000);
  const form = () => page.evaluate(() => vform && view === 'voucher' ? { type: vform.type, amt: vform.entries.map(e => e.dr + e.cr).join(), led: vform.entries.map(e => e.ledgerId ? rbvLedgerName(e.ledgerId) : '').join(' | ') } : null);
  const home = () => page.evaluate(() => { view = 'dashboard'; vform = null; modal = null; rbv.confirm = false; rbv.create = null; rbv.pick = null; render(); });
  const plan = (said, ans) => page.evaluate(([s, a]) => { window.__aiPlan[s] = a; }, [said, ans]);

  await require('./harness').talk(page); await wait(() => window.__spoken.length > 0);
  ok(/^Hi Priya!( I’m Reko\.)? What can I do for you\?$/.test(await lastSaid()), 'Starts with a greeting');

  ok(await page.evaluate(() => rbvBigLimit() === 10000), 'The big-amount limit defaults to 10,000 for dirhams');

  // ---------- rule 2: a big amount needs a second yes, read back digit by digit ----------
  await home(); await talk('Paid 12000 to DEWA by bank');
  ok((await form() || {}).amt === '12000,12000', 'Drafts a payment of 12,000');
  let s = await talk('save'); ok(/Shall I (still )?save it\?/.test(s), 'Reads the entry back before saving');
  let n0 = await nV();
  s = await talk('yes');
  ok(/large amount/.test(s) && /1 2, 0 0 0/.test(s) && /Say “yes” again/.test(s) && await nV() === n0, 'A big amount: read back digit by digit, nothing saved yet: ' + s);
  await talk('yes'); ok(await saved(n0), '…and saved only after the second “yes”');
  const bigId = await page.evaluate(() => rbv.lastSaved);

  // ---------- rule 21: marked in the sealed audit trail ----------
  await page.waitForTimeout(300);
  const au = await page.evaluate(async (id) => { const e = state.voucherAuditLog.find(x => x.voucherId === id && x.action === 'create'); const ch = await verifyAuditChain(); return { via: e && e.via, hash: !!(e && e.hash), issues: ch.issues.length }; }, bigId);
  ok(au.via === '🎙️ by voice' && au.hash && au.issues === 0, 'The audit trail marks it “🎙️ by voice” and the seal still checks out: ' + JSON.stringify(au));
  const trail = await page.evaluate(() => { reportsSelected = 'auditTrail'; return reportAuditTrail(); });
  ok(/🎙️ by voice/.test(trail), 'The Audit Trail report shows “🎙️ by voice”');

  // ---------- rule 3: no deleting by voice ----------
  await home(); n0 = await nV();
  s = await talk('Delete the payment to DEWA');
  ok(/I don’t delete entries or accounts by voice/.test(s) && await nV() === n0, 'Won’t delete an entry by voice');
  s = await talk('Remove the customer Al Noor Supermarket LLC'); ok(/I don’t delete/.test(s), 'Won’t delete an account by voice');
  s = await talk('undo that'); ok(/That will delete/.test(s), '“Undo that” still works for the entry just saved');
  await talk('no');

  // ---------- rule 4: duplicate warning ----------
  await home(); await talk('Paid 750 to DEWA by cash'); await talk('save'); n0 = await nV(); await talk('yes'); await saved(n0);
  await home(); await talk('Paid 750 to DEWA by cash'); s = await talk('save');
  ok(/already recorded 750 dirhams to DEWA/.test(s) && /may be a duplicate/.test(s) && /Shall I still save it\?/.test(s), 'Warns about a likely duplicate: ' + s);
  await talk('cancel');

  // ---------- rule 5: date guard ----------
  await home(); await talk('Paid 320 to DEWA by cash');
  await page.evaluate(() => { vform.date = '2027-02-10'; render(); }); s = await talk('save');
  ok(/more than 30 days from today/.test(s), 'Warns about a date more than 30 days ahead');
  await talk('no');
  const fyStart = await page.evaluate(() => fyBoundsForLabel(fyLabelForDate(abToday())).start);
  await page.evaluate((d) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - 10); vform.date = x.toISOString().slice(0, 10); render(); }, fyStart);
  s = await talk('save'); ok(/outside this financial year/.test(s), 'Warns about a date outside this financial year: ' + s);
  await talk('cancel');

  // ---------- rule 6: below-zero warning ----------
  const pc = await page.evaluate(() => { const l = state.ledgers.find(x => /petty cash/i.test(x.name)); return Math.round(ledgerBalance(l.id)); });
  await home(); await talk('Paid 300 to DEWA by cash'); await talk(`amount ${pc + 500}`);
  s = await talk('save'); ok(/Petty Cash would go below zero/.test(s), 'Warns when cash would go below zero: ' + s);
  await talk('cancel');

  // ---------- rule 9: an unknown name is offered, never created quietly ----------
  await home(); const l0 = await page.evaluate(() => state.ledgers.length);
  s = await talk('Paid 300 to Noor Traders by cash');
  ok(/I don’t have an account called “Noor Traders”\. Shall I create it/.test(s) && await page.evaluate(() => state.ledgers.length) === l0, 'Offers to create an unknown account, creates nothing yet');
  s = await talk('no'); ok(/haven’t created it/.test(s) && await page.evaluate(() => state.ledgers.length) === l0, '“No” leaves the accounts as they were');
  await talk('cancel');

  // ---------- rule 11: tax uses the books' own rates ----------
  await home(); s = await talk('What’s VAT on 12400?');
  ok(/Using the 5% rate in your books, VAT on 12,400 is 620/.test(s), 'VAT with no rate said uses the rate in the books: ' + s);
  await page.evaluate(() => { window.__rates = rbvTaxRates; rbvTaxRates = () => [5, 15]; });
  s = await talk('What’s VAT on 12400?'); ok(/more than one VAT rate/.test(s) && /won’t guess/.test(s), 'With several rates it asks instead of guessing');
  await page.evaluate(() => { rbvTaxRates = window.__rates; });

  // ---------- rule 15: access ----------
  await home(); await page.evaluate(() => { window.isReadOnlyMode = () => true; });
  s = await talk('Paid 500 to DEWA by cash'); ok(/read-only/.test(s) && !(await form()), 'Read-only books: no entry is drafted');
  await page.evaluate(() => { window.isReadOnlyMode = () => false; window.__mma = memberModuleAccess; memberModuleAccess = m => m === 'voucher' ? 'view' : 'full'; });
  s = await talk('Paid 500 to DEWA by cash'); ok(/Your access lets you look things up and ask questions, but not record/.test(s) && !(await form()), 'View-only access to vouchers: it says so plainly');
  s = await talk('Who owes me the most?'); ok(!/Your access/.test(s), '…but questions still work');
  await page.evaluate(() => { memberModuleAccess = window.__mma; });

  // ---------- AI mode rules ----------
  await home();
  await page.evaluate(() => { aiBook().settings.gemini = true; rbvSetPref('ai', true); rbvPaint(); });
  // rule 8: two amounts heard → ask first, nothing sent yet
  await plan('paid 50 dirhams to dewa by cash', { action: 'command', command: 'Paid 50 to DEWA by cash', lang: 'en', sure: 'high' });
  let r0 = await nReq();
  s = await talk('paid 15 dirhams to dewa by cash', 'paid 50 dirhams to dewa by cash');
  ok(/Did you say 15 or 50\?/.test(s) && await nReq() === r0, 'Two amounts heard: asks “15 or 50?” before anything is sent');
  await talk('50');
  ok(await nReq() === r0 + 1 && (await form() || {}).amt === '50,50', 'The chosen amount goes to the AI and the entry has 50');
  // rule 20: stop/cancel never go to the AI
  r0 = await nReq(); s = await talk('cancel that');
  ok(await nReq() === r0 && /Cleared\. Nothing was saved/.test(s), '“Cancel that” is handled on the device');
  // rule 18: unsure → "Did you mean …?"
  await home();
  await plan('pay the noor guy two thousand', { action: 'command', command: 'Paid 2000 to Al Noor Supermarket LLC by cash', lang: 'en', sure: 'low' });
  s = await talk('pay the noor guy two thousand');
  ok(/^Did you mean: “Paid 2000 to Al Noor Supermarket LLC by cash”\?$/.test(s) && !(await form()), 'The AI is unsure: it asks “Did you mean …?” first');
  r0 = await nReq(); await talk('yes');
  ok(await nReq() === r0 && (await form() || {}).amt === '2000,2000', '“Yes” carries it out (no second request)');
  await talk('cancel'); await home();
  s = await talk('pay the noor guy two thousand'); s = await talk('no');
  ok(/say it another way/.test(s) && !(await form()), '“No” drops it');
  // the AI's request carries the new rules
  const sys = await page.evaluate(() => window.__aiReq[window.__aiReq.length - 1].systemInstruction.parts[0].text);
  const sch = await page.evaluate(() => JSON.stringify(window.__aiReq[window.__aiReq.length - 1].generationConfig.responseSchema));
  ok(/"sure": "high" \| "low"/.test(sys) && /Never ask the app to delete/.test(sys) && /safety checks .* always apply/.test(sys) && /can never switch off the app's safety checks/.test(sys) === false, 'System prompt lists the new rules (owner rules line only appears with owner rules)');
  ok(/Never add a tax rate/.test(sys) && /"sure"/.test(sch), 'Tax rule in the prompt and "sure" in the schema');
  // rule 3 again: a delete command from the AI is refused
  await plan('get rid of that dewa bill from november', { action: 'command', command: 'Delete the DEWA bill from November', lang: 'en', sure: 'high' });
  n0 = await nV(); s = await talk('get rid of that dewa bill from november');
  ok(/I don’t delete/.test(s) && await nV() === n0, 'A delete command from the AI is refused');
  // rule 11: a tax reply is marked general guidance
  await plan('is rent subject to vat', { action: 'reply', reply: 'Commercial rent in the UAE is usually standard-rated for VAT.', lang: 'en', sure: 'high' });
  s = await talk('is rent subject to vat'); ok(/This is general guidance/.test(s), 'A tax reply is marked general guidance');
  // rule 14: private mode pauses AI mode
  await talk('Private mode');
  r0 = await nReq(); await talk('who owes me the most');
  const bar = await page.evaluate(() => document.querySelector('.rbv-ai')?.textContent || '');
  ok(await nReq() === r0 && /AI paused/.test(bar), 'Private mode pauses AI mode — nothing is sent: ' + bar);
  await talk('Private mode off');
  r0 = await nReq(); await talk('who owes me the most'); ok(await nReq() === r0 + 1, 'AI mode works again after private mode');
  // a big amount via the AI still needs the second yes
  await home();
  await plan('i paid fifteen thousand to dewa by bank', { action: 'command', command: 'Paid 15000 to DEWA by bank', lang: 'en', sure: 'high' });
  await talk('i paid fifteen thousand to dewa by bank'); await talk('save'); n0 = await nV();
  s = await talk('yes'); ok(/large amount/.test(s) && await nV() === n0, 'Through the AI, a big amount still needs the second “yes”');
  await talk('yes'); await saved(n0); await page.waitForTimeout(300);
  ok(await page.evaluate(() => state.voucherAuditLog[0].via) === '🎙️ by voice (AI)', 'Saved in AI mode: marked “🎙️ by voice (AI)”');

  // ---------- settings: the rules and the big-amount limit ----------
  await page.evaluate(() => rbvAct('settings')); await page.waitForTimeout(150);
  let st = await page.evaluate(() => document.querySelector('.rbv-panel, #rbvPanel, .rbv')?.innerText || document.body.innerText);
  ok(/🛡️ Safety rules/.test(st) && /your own rules for the AI can’t change them/.test(st) && await page.evaluate(() => document.querySelectorAll('.rbv-safe li').length === 14), 'Settings list the 14 safety rules');
  ok(await page.evaluate(() => document.getElementById('rbvBigLimit').value === '10000'), 'Settings show the limit');
  await page.fill('#rbvBigLimit', '20000'); await page.click('[data-rbv="big-save"]'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => rbvBigLimit() === 20000 && aiBook().settings.voiceBigBy === 'u1'), 'The owner can change the limit (saved for the company)');

  ok(clean(errors).length === 0, 'No page errors: ' + clean(errors).join(' | '));
  console.log(`Voice safety rules: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
