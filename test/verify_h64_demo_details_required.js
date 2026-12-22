// h64 — a demo visitor can never see the books without giving a name and an email.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out64'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
(async () => {
  let { browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 } });
  await page.evaluate(() => { window.__anon = 0; fbAuth.signInAnonymously = async () => { window.__anon++; return { user:{ uid:'anon_' + window.__anon } }; }; try{ localStorage.removeItem('rb_demo_visitor'); }catch(e){} screen='landing'; renderLanding(); });
  await page.waitForTimeout(300);
  // 1. calling the demo sign-in directly, with no details, does nothing but open the window
  await page.evaluate(async () => { RB_DEMO_V.name = ''; RB_DEMO_V.email = ''; await demoLogin(); });
  await page.waitForTimeout(200);
  ok(await page.evaluate(() => window.__anon===0 && !isDemoUser && !currentCompany && !!document.getElementById('rbDemoAsk')), 'without name and email the demo sign-in does not even start — the window opens instead');
  ok(await page.evaluate(() => document.querySelectorAll('.rbd-req').length===2 && /both are required/.test(document.querySelector('.rbd-lead').textContent) && document.getElementById('rbdName').required && document.getElementById('rbdEmail').required), 'both fields are marked required');
  await page.screenshot({ path: OUT + '/t_required.png' });
  // 2. empty, name only, email only, placeholder name — all refused
  const tryIt = (n, e) => page.evaluate(async ([n, e]) => { document.getElementById('rbdName').value = n; document.getElementById('rbdEmail').value = e; document.getElementById('rbdGo').click(); await new Promise(r => setTimeout(r, 250)); return { err:(document.getElementById('rbdErr')||{}).textContent||'', anon:window.__anon, demo:isDemoUser }; }, [n, e]);
  let r = await tryIt('', '');
  ok(/name is required/i.test(r.err) && r.anon===0 && !r.demo, 'no name and no email → “Your name is required”');
  r = await tryIt('Priya Sharma', '');
  ok(/email address is required/i.test(r.err) && r.anon===0 && !r.demo, 'name but no email → “Your email address is required”');
  await page.screenshot({ path: OUT + '/t_email_required.png' });
  r = await tryIt('', 'priya@acmetraders.in');
  ok(/name is required/i.test(r.err) && r.anon===0, 'email but no name → refused');
  r = await tryIt('Demo Viewer', 'priya@acmetraders.in');
  ok(/name is required/i.test(r.err) && r.anon===0, 'the placeholder name “Demo Viewer” is not accepted');
  r = await tryIt('Priya Sharma', 'priya.example.com');
  ok(/valid email/i.test(r.err) && r.anon===0, 'a malformed email is refused');
  // 3. a demo session without details can never open a company's books
  await page.evaluate(async () => { isDemoUser = true; currentUser = { id:'x', name:'Demo Viewer', username:'demo-viewer', role:'user' }; await ensureSkDemoCompany(); await loadCompanies(); const c = companies.find(x => x.id==='co_skdemo'); document.getElementById('rbDemoAsk')?.remove(); await enterCompanyApp(c); });
  await page.waitForTimeout(300);
  ok(await page.evaluate(() => !currentCompany && !!document.getElementById('rbDemoAsk')), 'a demo session with no name/email cannot open the demo company — the window is shown');
  // 4. with both, it opens
  await page.evaluate(() => { isDemoUser = false; currentUser = null; });
  r = await tryIt('Priya Sharma', 'priya@acmetraders.in');
  await page.waitForFunction(() => !document.getElementById('rbDemoAsk'), null, { timeout:20000 }).catch(() => {}); await page.waitForTimeout(400);
  ok(await page.evaluate(() => isDemoUser && currentCompany && currentCompany.id==='co_skdemo' && currentUser.email==='priya@acmetraders.in'), 'with a name and a valid email the demo company opens');
  const errs1 = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  await browser.close();
  // 5. reloading a demo session that has no name/email (e.g. one started before h63) goes back to the window
  ({ browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 },
    initScript:() => { window.__fsStore = { users:{ anon_old:{ id:'anon_old', name:'Demo Viewer', username:'demo-viewer', usernameLower:'demo-viewer', role:'user', plan:'free' } } }; window.__mockUser = { uid:'anon_old', isAnonymous:true, providerData:[] }; },
    waitFor:() => typeof rbDemoAsk==='function' && (!!document.getElementById('rbDemoAsk') || (typeof screen!=='undefined' && screen==='gateway')) }));
  await page.waitForTimeout(500);
  ok(await page.evaluate(() => !!document.getElementById('rbDemoAsk') && !isDemoUser && screen==='landing' && !currentCompany), 'an old demo session without name/email is signed out on reload and asked for the details');
  await page.screenshot({ path: OUT + '/t_restore.png' });
  await browser.close();
  // 6. …and one that has them is restored as usual
  ({ browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 },
    initScript:() => { window.__fsStore = { users:{ anon_ok:{ id:'anon_ok', name:'Priya Sharma', email:'priya@acmetraders.in', username:'demo-viewer', usernameLower:'demo-viewer', role:'user', plan:'free' } } }; window.__mockUser = { uid:'anon_ok', isAnonymous:true, providerData:[] }; },
    waitFor:() => typeof screen!=='undefined' && (screen==='gateway' || !!document.getElementById('rbDemoAsk')) }));
  await page.waitForTimeout(400);
  ok(await page.evaluate(() => screen==='gateway' && isDemoUser && !document.getElementById('rbDemoAsk')), 'a demo session that has name and email is restored normally');
  ok(await page.evaluate(() => (/^h(6[4-9]|[7-9]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h64 or later');
  const errs = [...errs1, ...errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e))];
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h64 demo details required: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
