// h57 — App Check on with a Fraud Defense (reCAPTCHA Enterprise) site key.
const { open } = require('./harness'); const fs = require('fs');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const html = require('./harness').sourceOf(process.env.RB_FILE || '/home/claude/rb/index.html');
ok(/const RB_APPCHECK_SITE_KEY = '6Lfr4kAuAAAAAJxlaE8xhEDPBPvjJsD1ZZM7Dr_j';/.test(html), 'the site key is set');
ok(/new P\(RB_APPCHECK_SITE_KEY\)/.test(html) && /ReCaptchaEnterpriseProvider/.test(html), 'uses the Fraud Defense (Enterprise) provider, not the retired v3 one');
ok(/script-src[^;]*https:\/\/www\.google\.com/.test(html) && /script-src[^;]*https:\/\/www\.gstatic\.com/.test(html) && /frame-src[^;]*https:\/\/www\.google\.com/.test(html), 'the security policy allows the Fraud Defense script and frame');
(async () => {
  const { browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1200, height:800 } });
  const r = await page.evaluate(() => {
    const got = {};
    firebase.appCheck = function(){}; firebase.appCheck.ReCaptchaEnterpriseProvider = function(k){ this.key = k; this.kind = 'enterprise'; };
    const okRun = rbAppCheckFor({ appCheck: () => ({ activate: (p, auto) => { got.p = p; got.auto = auto; } }) });
    return { okRun, key: got.p && got.p.key, kind: got.p && got.p.kind, auto: got.auto, ai: aiAppCheckOn() };
  });
  ok(r.okRun && r.kind==='enterprise' && r.key==='6Lfr4kAuAAAAAJxlaE8xhEDPBPvjJsD1ZZM7Dr_j' && r.auto===true, 'App Check starts with the Enterprise provider and auto-refresh: ' + JSON.stringify(r));
  ok(r.ai, 'the AI Accountant now allows the Gemini switch');
  const r2 = await page.evaluate(() => { delete firebase.appCheck.ReCaptchaEnterpriseProvider; return rbAppCheckFor({ appCheck: () => ({ activate: () => { throw new Error('should not run'); } }) }); });
  ok(r2 === false, 'if the provider is missing, the app carries on without App Check (no crash)');
  ok(await page.evaluate(() => /h5[7-9]|h[6-9]\d|h1\d\d/.test(RB_BUILD)), 'version h57 or later');
  ok(errors.length === 0, 'no errors ' + errors.join(' | '));
  await browser.close();
  console.log(`h57 App Check: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
