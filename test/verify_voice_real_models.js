// Loads the REAL on-device voice models inside the real app page (needs network to cdn.jsdelivr.net and
// huggingface.co / *.hf.co; downloads about 63 + 90 + 80 MB). The other voice test uses stand-ins, so run this one
// whenever a library or model version changes: it catches CDN version drift and Content-Security-Policy breaks.
// Usage: node test/verify_voice_real_models.js [piper] [kokoro] [whisper]   (default: all three; whisper also checks the Hindi voice)
// RB_PIPER_LANGS=ta,ur limits the Piper check to some voices (all nine download about 650 MB).
// Behind a proxy, set HTTPS_PROXY and the browser uses it.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..'); const FILE = process.env.RB_FILE || path.join(ROOT, 'index.html');
const MOCK = fs.readFileSync(path.join(__dirname, 'mock-firebase.js'), 'utf8');
const want = process.argv.slice(2).length ? process.argv.slice(2) : ['piper', 'kokoro', 'whisper'];
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };

(async () => {
  const srv = http.createServer((q, r) => { const m = /^\/(app\.[0-9a-f]+\.js)$/.exec(q.url), f = m && path.join(path.dirname(FILE), m[1]); r.writeHead(200, { 'content-type': m ? 'text/javascript' : 'text/html' }); r.end(fs.readFileSync(m && fs.existsSync(f) ? f : FILE)); }).listen(0);
  const port = srv.address().port;
  const browser = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost' } } : {});
  const ctx = await browser.newContext({ timezoneId: 'Asia/Dubai' }); const page = await ctx.newPage(); const csp = [];
  page.on('console', m => { if (/Content Security Policy/i.test(m.text())) csp.push(m.text().slice(0, 200)); });
  await ctx.route('**/*', route => { const u = route.request().url();
    if (/firebase-app-compat/.test(u)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: MOCK });
    if (/gstatic\.com|apis\.google|razorpay|recaptcha|googleapis\.com|google\.com/.test(u)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stub */' });
    return route.continue(); });
  await page.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof renderGateway === 'function' && typeof screen !== 'undefined' && screen !== 'loading', null, { timeout: 60000 });
  await page.evaluate(async () => { localStorage.setItem('reckoningBooksBySKm:tourDone', '1');
    __fsStore.users = { u1: { id: 'u1', name: 'Priya Sharma', username: 'priya', role: 'user', plan: 'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin: false };
    await ensureSkDemoCompany(); await loadCompanies(); const c = companies.find(x => x.id === UAE_DEMO_COMPANY_ID); await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; render(); });
  const rms = a => { let s = 0; for (const v of a) s += v * v; return Math.sqrt(s / a.length); };

  if (want.includes('piper')) {
    console.log('Piper (natural voices for other languages)');
    const only = (process.env.RB_PIPER_LANGS || '').split(',').filter(Boolean);
    const r = await page.evaluate(async only => { try{ const out = {}, seen = [];
      const SAY = { ru: 'Добрый день! У вас пять тысяч рублей.', fr: 'Bonjour ! Vous avez cinq mille euros.', es: '¡Buenos días! Tiene cinco mil euros.',
        ta: 'வணக்கம்! உங்களிடம் பத்தாயிரம் ரூபாய் உள்ளது.', ml: 'നമസ്കാരം! നിങ്ങളുടെ കയ്യിൽ അയ്യായിരം രൂപയുണ്ട്.', te: 'నమస్కారం! మీ దగ్గర ఐదు వేల రూపాయలు ఉన్నాయి.',
        kn: 'ನಮಸ್ಕಾರ! ನಿಮ್ಮ ಬಳಿ ಐದು ಸಾವಿರ ರೂಪಾಯಿ ಇದೆ.', bn: 'নমস্কার! আপনার কাছে পাঁচ হাজার টাকা আছে।', ur: 'السلام علیکم! آپ کے پاس پانچ ہزار روپے ہیں۔' };
      for (const l of Object.keys(RBV_PIPER_VOICES).filter(l => !only.length || only.includes(l))) {
        const sess = await rbvPiperLoad(l); const b = await sess.predict(SAY[l] || 'Hello');
        const d = new DataView(await b.arrayBuffer()); let s = 0, n = 0; for (let i = 44; i + 1 < d.byteLength; i += 2) { const v = d.getInt16(i, true) / 32768; s += v * v; n++; }
        out[l] = { status: rbvPip[l].status, bytes: b.size, rms: Math.sqrt(s / n), own: !seen.includes(sess), voice: sess.voiceId || '', want: RBV_PIPER_VOICES[l][0] }; seen.push(sess); }
      return out; }catch(e){ return { err: String(e && e.stack || e).slice(0, 400) }; } }, only);
    if (r.err) ok(false, 'Piper failed: ' + r.err);
    else for (const [l, x] of Object.entries(r)) {
      ok(x.status === 'ready' && x.bytes > 20000 && x.rms > 0.02, `${l}: ready, ${x.bytes} bytes of audible speech (rms ${x.rms.toFixed(3)})`);
      ok(x.own && (!x.voice || x.voice === x.want), `${l}: its own voice model${x.voice ? ' (' + x.voice + ')' : ''}, not the one loaded before it`); }
  }
  if (want.includes('kokoro') || want.includes('whisper')) {
    console.log('Kokoro (natural English voice)');
    const r = await page.evaluate(async () => { try{ const tts = await rbvNatLoad(); const a = await tts.generate('Open the day book.', { voice: 'af_heart' });
      window.__clip = a; return { status: rbvNat.status, n: a.audio.length, rate: a.sampling_rate, a: Array.from(a.audio.slice(0, 48000)) }; }catch(e){ return { err: String(e && e.stack || e).slice(0, 400) }; } });
    if (r.err) ok(false, 'Kokoro failed: ' + r.err);
    else ok(r.status === 'ready' && r.n > 12000 && rms(r.a) > 0.01, `ready, ${(r.n / r.rate).toFixed(1)} s of audible speech`);
  }
  if (want.includes('whisper')) {
    console.log('Whisper (private listening)');
    const r = await page.evaluate(async () => { try{ const a = window.__clip; if(!a) return { err: 'no clip to listen to' };
      const k = a.sampling_rate / 16000, n = Math.floor(a.audio.length / k), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = a.audio[Math.floor(i * k)];
      const asr = await rbvWhLoad(); const o = await asr(x, { language: 'english', task: 'transcribe' }); view = 'dashboard'; rbvHandle(o.text); return { status: rbvWh.status, text: o.text, view }; }catch(e){ return { err: String(e && e.stack || e).slice(0, 400) }; } });
    if (r.err) ok(false, 'Whisper failed: ' + r.err);
    else ok(r.status === 'ready' && /day ?book/i.test(r.text) && r.view === 'daybook', `heard “${r.text.trim()}” and opened the ${r.view}`);
  }
  if (want.includes('whisper')) {
    console.log('Kokoro Hindi (natural Hindi voice, heard back by Whisper; spoken Hindi and Urdu sound alike, so either script counts)');
    const r = await page.evaluate(async () => { try{ const tts = await rbvNatLoad(); const out = [];
      for (const txt of ['आज की बिक्री 10,000 रुपये है।', 'बैंक में 20,000 रुपये जमा हैं।']) {
        const ph = rbvHiG2P(rbvHiNums(txt)); const { input_ids } = tts.tokenizer(ph, { truncation: true });
        const a = await tts.generate_from_ids(input_ids, { voice: 'hf_beta', speed: 1 });
        const k = a.sampling_rate / 16000, n = Math.floor(a.audio.length / k), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = a.audio[Math.floor(i * k)];
        const asr = await rbvWhLoad(); const o = await asr(x, { language: 'hindi', task: 'transcribe' }); out.push({ txt, ph, heard: o.text, secs: a.audio.length / a.sampling_rate }); }
      return out; }catch(e){ return { err: String(e && e.stack || e).slice(0, 400) }; } });
    if (r.err) ok(false, 'Kokoro Hindi failed: ' + r.err);
    else for (const x of r) ok(x.secs > 1 && /(बिक्री|बैंक|بکری|بینک)/.test(x.heard) && /(हज़ार|हजार|ہزار|000)/.test(x.heard), `said “${x.txt}”, Whisper heard “${x.heard.trim()}”`);
  }
  ok(csp.length === 0, 'No Content-Security-Policy blocks' + (csp.length ? ': ' + csp[0] : ''));
  console.log(`Real voice models: ${pass} passed, ${fail} failed`); await browser.close(); srv.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
