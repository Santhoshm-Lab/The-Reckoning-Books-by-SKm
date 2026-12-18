// h101 — faster first opening (loading screen + offline-first app shell), in-app feedback saved to the Admin Panel,
// phone polish (Android Back button, company-list bottom bar, bigger touch targets), legal pages linked,
// Arabic and Russian wording for the newest UAE / Saudi screens.
const fs = require('fs'), path = require('path');
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
const DIR = path.dirname(FILE);
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  // 1. loading screen + service worker
  ok(/class="loading rb-boot"/.test(html) && /id="rbBootRetry"/.test(html) && /Opening the books…/.test(html), 'Loading screen with progress bar and Try again button is in the page');
  ok(/const RB_I18N_DATA = JSON\.parse\(/.test(html), 'Translation table is parsed as JSON (faster start)');
  const swPath = path.join(DIR, 'service-worker.js');
  if (fs.existsSync(swPath)) {
    const sw = fs.readFileSync(swPath, 'utf8');
    ok(/rb-shell-v5/.test(sw) && /rb-sw-updated/.test(sw) && /no-cache/.test(sw), 'Service worker v5: opens from the saved copy and checks for a new version in the background');
  } else console.log('  (service-worker.js not next to the page — skipped)');
  for (const f of ['privacy.html', 'terms.html', 'refund.html']) {
    const p = path.join(DIR, f);
    if (fs.existsSync(p)) { const t = fs.readFileSync(p, 'utf8'); ok(/<title>/.test(t) && /thereckoningbooks@gmail\.com/.test(t), f + ' present with contact details'); }
    else console.log('  (' + f + ' not next to the page — skipped)');
  }

  const { browser, page, errors } = await open(FILE, { viewport:{ width:412, height:880 } });
  ok(await page.evaluate(() => /^h1\d\d/.test(RB_BUILD) && typeof fbOpen==='function' && typeof rbCloseTopOverlay==='function'), 'Build h101 or later');
  ok(await page.evaluate(() => !document.querySelector('.rb-boot') || document.querySelector('.rb-boot').offsetParent===null), 'Loading screen gone once the app is ready');

  // landing footer links
  await page.evaluate(() => { currentUser = null; screen = 'landing'; renderLanding(); }); await wait(200);
  ok(await page.evaluate(() => ['privacy.html', 'terms.html', 'refund.html'].every(h => document.querySelector('a[href*="' + h + '"]'))), 'Landing page links Privacy, Terms of service and Refund & cancellation');

  // sign in, gateway
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.removeItem('rb_fb_sent'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Ravi Kumar', username:'ravi', role:'user', plan:'free', email:'r@x.com' }, ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } };
    __fsStore.supportTickets = {};
    currentUser = { ...__fsStore.users.u1, isAdmin:false }; await ensureSkDemoCompany(); await loadCompanies(); screen = 'gateway'; renderGateway(); });
  await wait(300);
  const g = await page.evaluate(() => { const b = document.getElementById('rbGwBar'); const r = b && b.getBoundingClientRect(); return { on: !!b && !b.hidden && getComputedStyle(b).display!=='none', n: b ? b.querySelectorAll('[data-rb-gb]').length : 0, bottom: r ? Math.round(innerHeight - r.bottom) : -1, cls: document.body.classList.contains('rb-has-gwbar') }; });
  ok(g.on && g.n===5 && g.bottom <= 2 && g.cls, 'Phone: bottom bar on the company list (Companies · Demo · ＋ · Help · Account)');
  const small = await page.evaluate(() => [...document.querySelectorAll('#app .btn:not(.small)')].filter(b => b.offsetParent && b.getBoundingClientRect().height < 43).length);
  ok(small===0, 'Phone: buttons on the company list are at least 44 px tall (' + small + ' smaller)');
  await page.evaluate(() => document.querySelector('[data-rb-gb="plus"]').click()); await wait(250);
  ok(await page.evaluate(() => companyCreateModalOpen===true), 'Bottom bar ＋ opens New company');
  await page.evaluate(() => { window.__rbAppShell = true; restoreHistorySnapshot({ isRoot:true, screen:'gateway' }); window.__rbAppShell = false; }); await wait(150);
  ok(await page.evaluate(() => companyCreateModalOpen===false && rbBackExitAt===0), 'Back closes the New company window (no exit prompt)');

  // account menu opens from the bottom bar and is not clipped by the top bar on a phone
  await page.click('[data-rb-gb="me"]'); await wait(250);
  ok(await page.evaluate(() => { const d = document.querySelector('.gw-user-dropdown'); if(!d) return false; const r = d.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(r.height / 2, 200)); return !!e && d.contains(e); }), 'Phone: account menu opens from the bottom bar and is fully visible');
  await page.evaluate(() => { userProfileMenuOpen = false; renderGateway(); }); await wait(100);

  // feedback
  await page.evaluate(() => fbOpen('')); await wait(200);
  ok(await page.evaluate(() => !!document.querySelector('#fbRoot [data-fb-star="5"]') && document.querySelectorAll('#fbRoot [data-fb-cat]').length===4), 'Feedback form: 5 stars and 4 topics');
  await page.click('[data-fb-send]'); await wait(150);
  ok(await page.evaluate(() => Object.keys(__fsStore.supportTickets || {}).length===0 && !!fbUi && !fbUi.done), 'Feedback is not sent without a rating, topic and message');
  await page.click('[data-fb-star="4"]'); await page.click('[data-fb-cat="problem"]'); await page.fill('#fbMsg', 'The VAT report took long to load on my phone.'); await page.click('[data-fb-send]'); await wait(400);
  const t = await page.evaluate(() => Object.values(__fsStore.supportTickets || {}).filter(x => x.type==='feedback'));
  ok(t.length===1 && t[0].rating===4 && t[0].category==='problem' && /★★★★☆/.test(t[0].subject) && t[0].userId==='u1' && t[0].context && t[0].context.build, 'Feedback saved as a support ticket with rating, topic and app details');
  ok(await page.evaluate(() => !!fbUi && fbUi.done), 'Thank-you screen shown');
  await page.evaluate(() => fbClose());

  // Back button
  await page.evaluate(() => { window.__rbAppShell = true; fbOpen('idea'); }); await wait(150);
  await page.evaluate(() => restoreHistorySnapshot({ isRoot:true, screen:'gateway' })); await wait(150);
  ok(await page.evaluate(() => !fbUi && screen==='gateway'), 'Back closes the feedback form and stays on the screen');
  await page.evaluate(() => { userProfileMenuOpen = true; renderGateway(); restoreHistorySnapshot({ isRoot:true, screen:'gateway' }); }); await wait(150);
  ok(await page.evaluate(() => !userProfileMenuOpen), 'Back closes an open menu');
  await page.evaluate(() => restoreHistorySnapshot({ isRoot:true, screen:'gateway' })); await wait(250);
  ok(await page.evaluate(() => [...document.querySelectorAll('.toast,[class*="toast"]')].some(e => /Press back again to exit/.test(e.textContent)) && rbBackExitAt > 0), 'App: first Back on the first screen says "Press back again to exit"');
  await page.evaluate(() => { window.__rbAppShell = false; rbBackExitAt = 0; });

  // account menu row + admin summary
  ok(await page.evaluate(() => typeof rbAccountRows!=='function' || /Send feedback/.test(rbAccountRows())), 'Account menu has Send feedback');
  await page.evaluate(async () => { currentUser = { ...__fsStore.users.ad, isAdmin:true }; }); 
  const adm = await page.evaluate(() => { try{ supportTickets = Object.entries(__fsStore.supportTickets || {}).map(([id, v]) => ({ id, ...v })); const h = adminSupportTab(); return typeof h==='string' ? h : (document.querySelector('.fb-admin') ? document.querySelector('.fb-admin').outerHTML : ''); }catch(e){ return 'ERR ' + e.message; } });
  ok(/fb-admin/.test(adm) && /<b>4<\/b>/.test(adm) && /Copy summary/.test(adm), 'Admin Panel support tab shows the feedback summary (average 4)');

  // company app: gateway bar hidden, own bottom nav kept
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_skdemo')))); tourStep = -1; modal = null; render(); }); await wait(300);
  ok(await page.evaluate(() => { const b = document.getElementById('rbGwBar'); return (!b || b.hidden) && !document.body.classList.contains('rb-has-gwbar'); }), 'Company app: company-list bar hidden');
  const india = await page.evaluate(() => rbI18nLook('Send feedback', 'ar'));
  ok(india==='إرسال ملاحظات', 'Arabic for Send feedback');

  // Arabic on the newest Saudi / UAE screens
  const ar = await page.evaluate(() => ({ a: rbI18nLook('GOSI is on basic + housing: SAR 9,000.00 a month.', 'ar'), b: rbI18nLook('Difference', 'ar'), c: rbI18nLook('No unpaid invoices with VAT older than 180 days.', 'ar'), d: rbI18nLook('Cancel', 'ru'), e: rbI18nLook('Your plan: Pro — 12 days left.', 'ar') }));
  ok(/التأمينات/.test(ar.a || '') && /9,000\.00/.test(ar.a || '') && ar.b==='الفرق' && /180/.test(ar.c || '') && ar.d==='Отмена' && /12/.test(ar.e || ''), 'Arabic / Russian lookups incl. amounts and numbers kept: ' + JSON.stringify(ar));
  await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_sademo') || companies[0]))); tourStep = -1; modal = null; rbSetLang('ar'); goToTab('aftax'); afUi.vt = 'x99'; x99Ui.tsub = 'corr'; render(); }); await wait(400);
  const lead = await page.evaluate(() => { const e = document.querySelector('#x99Tax .i98-lead'); return e ? e.textContent.slice(0, 40) : 'none'; });
  ok(/[\u0600-\u06ff]/.test(lead), 'Saudi VAT corrections: long explanation shown in Arabic (' + lead + ')');
  await page.evaluate(() => { rbSetLang('en'); render(); });

  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h101 phone/app: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
