// Landing refresh (Dec 2026): Meet Reko (voice), Ask Your Books explorer, AI Analyst + Financial Health,
// updated hero / nav / What's New / modules / FAQ / meta tags. Run: RB_FILE=/path/index.html node test/verify_landing_dec26.js
const { open } = require('./harness'); const fs = require('fs');
const OUT = process.env.RB_OUT || '/tmp/rb_landing_dec26'; fs.mkdirSync(OUT, { recursive:true });
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const land = (page, k = 'in') => page.evaluate(k => { try{ localStorage.setItem('rb_landing_country', k); localStorage.removeItem('rb_landing_audience'); }catch(e){} landingCountry = null; currentUser = null; screen = 'landing'; renderLanding(); }, k);
(async () => {
  // ---- 1. desktop: structure and copy
  let { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await land(page); await page.waitForTimeout(500);
  const L = await page.evaluate(() => ({
    nav:[...document.querySelectorAll('.landing-nav-links a')].map(a => a.getAttribute('href')),
    mob:[...document.querySelectorAll('.landing-mobile-menu a')].map(a => a.getAttribute('href')),
    ann:document.querySelector('.fx-announce').textContent, annHref:document.querySelector('.fx-announce').getAttribute('href'),
    say:!!document.getElementById('rkSay'), float3:document.querySelector('.fx-float-3').textContent,
    news:[...document.querySelectorAll('#whats-new .lx-new-card h3')].map(h => h.textContent),
    tabs:document.querySelectorAll('[data-mod-tab]').length, voiceTab:!!document.querySelector('[data-mod-tab="voice"]'), askTab:!!document.querySelector('[data-mod-tab="ask"]'),
    faq:[...document.querySelectorAll('.landing-faq-q')].map(q => q.textContent.trim()),
    page:document.querySelector('.landing-page').textContent,
    desc:(document.querySelector('meta[name="description"]')||{}).content || '', og:(document.querySelector('meta[property="og:image"]')||{}).content || '',
    ld:(() => { try{ return JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)['@type']; }catch(e){ return ''; } })(),
  }));
  ok(await page.evaluate(() => ['voice','ask','analyst'].every(id => !!document.getElementById(id))), 'new sections #voice, #ask and #analyst render');
  ok(await page.evaluate(() => { const ids = [...document.querySelectorAll('#voice, #countries, #ask, #analyst, #ai-agents, #modules')].map(e => e.id); return ids.join() === 'voice,countries,ask,analyst,ai-agents,modules'; }), 'page order: voice → countries → ask → … → analyst → AI agents → modules');
  ok(['#voice','#ask','#analyst','#countries'].every(h => L.nav.includes(h)), 'desktop nav links to Voice, Ask AI, Analyst and Countries: ' + L.nav.join(' '));
  ok(['#voice','#ask','#analyst','#countries','#whats-new'].every(h => L.mob.includes(h)), 'phone menu links to the new sections');
  ok(/Meet Reko/.test(L.ann) && /Now in 11 countries/.test(L.ann) && L.annHref === '#voice', 'hero announcement: Meet Reko + Now in 11 countries, links to #voice');
  ok(L.say && /Reko reads it back/.test(L.float3), 'hero has the “Try saying” line and the Reko float card');
  ok(L.news.length === 12 && L.news.some(t => /voucher screen/.test(t)) && L.news.some(t => /Day Book, Ledgers, POS/.test(t)) && L.news.some(t => /by date/.test(t)) && L.news.some(t => /Nothing gets lost/.test(t)) && /Reko/.test(L.news[0]) && L.news.some(t => /Financial Analyst/.test(t)) && L.news.some(t => /Financial Health/.test(t)) && L.news.some(t => /Ask about this/.test(t)), 'What’s New has 12 cards led by Reko: ' + L.news.slice(0, 3).join(' | '));
  ok(L.voiceTab && L.askTab && L.tabs === 12, 'module explorer has Voice Assistant and Ask Your Books & Analyst tabs (12 in all)');
  ok(L.faq.some(q => /really talk to it/.test(q)) && L.faq.some(q => /save a wrong entry/.test(q)) && L.faq.some(q => /AI company/.test(q)), 'FAQ answers the three voice/AI questions');
  ok(!/admin panel|Full Administrator/i.test(L.page), 'no admin-panel wording on the public page');
  ok(!/skm/i.test(L.page) && await page.evaluate(() => document.title === 'The Reckoning Books'), 'the page and the browser tab say “The Reckoning Books” only');
  ok(!/Use the app in 11 languages/.test(L.page) && /12 languages/.test(L.page), 'language claims match the app (3 UI languages; Ask Your Books in 12)');
  ok(/voice assistant/i.test(L.desc) && /og-image\.png$/.test(L.og) && L.ld === 'SoftwareApplication', 'meta description, og:image and JSON-LD are set');
  ok(await page.evaluate(() => { const n = document.querySelector('.landing-stat .n[data-count]') && [...document.querySelectorAll('.landing-stat')].find(s => /AI Features/.test(s.textContent)); return n && +n.querySelector('.n').dataset.count === landingAiCount() && landingAiCount() >= 40; }), 'AI features stat counts the new voice and Ask categories');

  // ---- 2. Reko demo plays, tabs switch
  await page.evaluate(() => document.getElementById('voice').scrollIntoView()); await page.waitForTimeout(4200);
  const R1 = await page.evaluate(() => ({ you:document.querySelectorAll('#rkFeed .rk-msg.you').length, card:document.querySelectorAll('#rkFeed .rk-card').length, txt:document.getElementById('rkFeed').textContent }));
  ok(R1.you >= 1 && R1.card >= 1 && /Record 5,000 rent paid by bank/.test(R1.txt) && /₹5,000/.test(R1.txt), 'Reko demo plays the entry scene with the voucher card in ₹');
  await page.screenshot({ path: OUT + '/voice.png' });
  await page.click('[data-rk-scene="2"]'); await page.waitForTimeout(3200);
  const R2 = await page.evaluate(() => ({ on:document.querySelector('.rk-tab.is-on').dataset.rkScene, txt:document.getElementById('rkFeed').textContent }));
  ok(R2.on === '2' && /Quick sale/.test(R2.txt) && /LED panel × 2/.test(R2.txt), 'clicking “Quick sale” switches the scene: ' + R2.txt.slice(0, 80));
  await page.waitForTimeout(6000);
  ok(await page.evaluate(() => /Change due: ₹350/.test(document.getElementById('rkFeed').textContent)), 'Reko works out the change due');
  await page.evaluate(() => { document.querySelector('#voice .rk-safety').scrollIntoView(); document.querySelector('#rkFeed .rk-msg')?.scrollIntoView(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => document.getElementById('voice').scrollTop === 0 && document.getElementById('rkFeed').scrollTop === 0), 'voice band and chat feed never scroll inside themselves (no blank gap)');

  // ---- 3. Ask Your Books explorer
  await page.evaluate(() => document.getElementById('ask').scrollIntoView()); await page.waitForTimeout(500);
  ok(await page.evaluate(() => /Bright Star Traders/.test(document.getElementById('akAnswer').textContent) && /₹1,24,500/.test(document.getElementById('akAnswer').textContent)), 'Ask explorer opens on “Who owes me the most?”');
  await page.click('[data-ak-cat="1"]'); await page.waitForTimeout(300);
  await page.click('[data-ak-q="1"]'); await page.waitForTimeout(400);
  const A1 = await page.evaluate(() => ({ a:document.getElementById('akAnswer').textContent, fan:!!document.querySelector('#akAnswer .ak-fan svg'), on:document.querySelector('.ak-q-btn.is-on').textContent }));
  ok(/run out of cash/.test(A1.a) && /1,000 simulated futures/.test(A1.a) && A1.fan, 'Plan ahead → cash risk shows the fan chart');
  let allQs = 0, emptyViz = [];
  const cats = await page.evaluate(() => akCats().map(c => c.qs.length));
  for (let c = 0; c < cats.length; c++) {
    await page.click(`[data-ak-cat="${c}"]`); await page.waitForTimeout(80);
    for (let q = 0; q < cats[c]; q++) {
      await page.click(`[data-ak-q="${q}"]`); await page.waitForTimeout(40);
      const v = await page.evaluate(() => document.querySelector('#akAnswer .ak-viz').innerHTML.trim().length);
      allQs++; if (!v) emptyViz.push(c + ':' + q);
    }
  }
  ok(allQs >= 25 && emptyViz.length === 0, `every sample question (${allQs}) has a visual answer` + (emptyViz.length ? ' — empty: ' + emptyViz.join(',') : ''));
  await page.click('[data-ak-cat="0"]'); await page.waitForTimeout(200);
  await page.screenshot({ path: OUT + '/ask.png' });

  // ---- 4. AI Analyst: what-if sliders, Ask about this, Financial Health
  await page.evaluate(() => document.getElementById('analyst').scrollIntoView()); await page.waitForTimeout(600);
  const W0 = await page.evaluate(() => document.getElementById('wiOut').textContent);
  ok(/Profit goes up by/.test(W0), 'what-if starts with a worked example: ' + W0.match(/Profit goes[^.]*/)?.[0]);
  await page.evaluate(() => { const p = document.getElementById('wiP'); p.value = '-10'; p.dispatchEvent(new Event('input', { bubbles:true })); const v = document.getElementById('wiV'); v.value = '-20'; v.dispatchEvent(new Event('input', { bubbles:true })); });
  const W1 = await page.evaluate(() => ({ t:document.getElementById('wiOut').textContent, o:document.getElementById('wiPo').textContent }));
  ok(/Profit goes down by/.test(W1.t) && W1.o === '-10%', 'moving the sliders down turns profit down');
  ok(await page.evaluate(() => { const r = anWhatIfCalc(10, 0, 0); return Math.round(r.profit - r.base) === 1200000; }), 'what-if maths: +10% price on 1.2Cr revenue adds 12L profit');
  await page.click('[data-aat="0"]'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !document.getElementById('aatExp0').hidden && document.querySelector('[data-aat="0"]').getAttribute('aria-expanded') === 'true'), '“Ask about this” opens its explanation');
  await page.evaluate(() => document.getElementById('fhCard').scrollIntoView({ block:'center' })); await page.waitForTimeout(4200);
  ok(await page.evaluate(() => document.querySelectorAll('#fhCard .fh-b.ok').length === 5 && document.getElementById('fhStreak').textContent === '7'), 'Financial Health: all five checks turn green and the streak counts to 7');
  ok(await page.evaluate(() => /GST Ready/.test(document.getElementById('fhCard').textContent)), 'India shows “GST Ready”');
  await page.screenshot({ path: OUT + '/analyst.png' });

  // ---- 5. country switch refreshes the new sections
  await page.evaluate(() => lxSetCountry('ae')); await page.waitForTimeout(500);
  const U = await page.evaluate(() => ({ a:document.getElementById('akAnswer').textContent, fh:document.getElementById('fhCard').textContent, wi:document.getElementById('wiOut').textContent, vis:[...document.querySelectorAll('#voice .reveal, #ask .reveal, #analyst .reveal')].every(e => e.classList.contains('in-view')) }));
  ok(/AED/.test(U.a) && /VAT Ready/.test(U.fh) && /AED/.test(U.wi), 'switching to the UAE shows AED amounts and “VAT Ready”');
  ok(U.vis, 'refreshed sections stay visible (no stuck scroll-reveal)');
  await page.evaluate(() => lxSetCountry('us')); await page.waitForTimeout(300);
  ok(await page.evaluate(() => /Sales Tax Ready/.test(document.getElementById('fhCard').textContent) && /\$/.test(document.getElementById('akAnswer').textContent)), 'USA: dollars and “Sales Tax Ready”');
  // leaving the landing page stops the timers
  await page.evaluate(() => { screen = 'login'; document.getElementById('app').innerHTML = '<div></div>'; }); await page.waitForTimeout(3500);
  ok(await page.evaluate(() => rkTimers.length === 0 && rkSayTimer === null), 'leaving the landing page stops the demo timers');
  ok(clean(errors).length === 0, 'desktop: no errors ' + clean(errors).slice(0, 2).join(' | '));
  await browser.close();

  // ---- 6. dark theme
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } }));
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await land(page);
  await page.evaluate(() => document.querySelectorAll('.reveal,.reveal-stagger').forEach(e => e.classList.add('in-view')));
  await page.evaluate(() => document.getElementById('ask').scrollIntoView()); await page.waitForTimeout(500);
  ok(await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.ak-answer')).backgroundColor; return c !== 'rgb(255, 255, 255)'; }), 'dark theme: answer card uses the dark surface');
  await page.screenshot({ path: OUT + '/ask_dark.png' });
  ok(clean(errors).length === 0, 'dark: no errors');
  await browser.close();

  // ---- 7. phone
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:390, height:844 }, ctx:{ isMobile:true, hasTouch:true } }));
  await land(page); await page.evaluate(() => document.querySelectorAll('.reveal,.reveal-stagger').forEach(e => e.classList.add('in-view'))); await page.waitForTimeout(400);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'phone: no sideways scroll');
  const wide = await page.evaluate(() => ['voice','ask','analyst','everyday','whats-new'].flatMap(id => [...document.getElementById(id).querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1) && !e.closest('.rk-langs') && !e.classList.contains('rk-glow'); }).slice(0, 2).map(e => id + ':' + e.className)));
  ok(wide.length === 0, 'phone: nothing in the new sections spills off screen ' + wide.join(' '));
  for (const id of ['voice','ask','analyst','everyday']) { await page.evaluate(id => document.getElementById(id).scrollIntoView(), id); await page.waitForTimeout(id === 'voice' ? 3500 : 500); await page.screenshot({ path: `${OUT}/phone_${id}.png` }); }
  ok(clean(errors).length === 0, 'phone: no errors');
  await browser.close();

  // ---- 8. reduced motion: finished states, no typing
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1280, height:900 }, ctx:{ reducedMotion:'reduce' } }));
  await land(page); await page.evaluate(() => document.getElementById('voice').scrollIntoView()); await page.waitForTimeout(700);
  ok(await page.evaluate(() => document.querySelectorAll('#rkFeed .rk-stamp').length === 1 && !document.querySelector('.rk-caret')), 'reduced motion: the whole conversation shows at once');
  ok(clean(errors).length === 0, 'reduced motion: no errors');
  await browser.close();

  // ---- 9. Everyday work: voucher screen, Day Book, POS, Calendar, safety net, rules by date
  ({ browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } }));
  await land(page); await page.evaluate(() => document.getElementById('everyday').scrollIntoView());
  await page.waitForFunction(() => [...document.querySelectorAll('#everyday .an-card')].every(c => +getComputedStyle(c).opacity > .99), null, { timeout:8000 }).catch(() => {}); // fade-in finished
  const E0 = await page.evaluate(() => { const e = document.getElementById('everyday'); return { t:e.innerText, cards:e.querySelectorAll('.an-card').length, vis:[...e.querySelectorAll('.an-card')].every(c => +getComputedStyle(c).opacity > .9 && c.getBoundingClientRect().width > 100), menu:!!document.querySelector('.landing-mobile-menu a[href="#everyday"]'), mods:LANDING_MODULE_CATEGORIES.flatMap(c => c.modules.map(m => m.name)) }; });
  ok(E0.cards === 6 && E0.vis && E0.menu, 'Everyday work: six visible cards, linked from the phone menu');
  ok(['See it before you save it','Nothing gets lost','Day Book & Ledgers','POS that keeps up','A Calendar that looks ahead','switched on by date'].every(x => E0.t.includes(x)), 'it covers vouchers, safety net, Day Book, Ledgers, POS, Calendar and rules by date');
  ok(/IGST \(Amendment\) Bill, 2026/.test(E0.t) && await page.evaluate(() => { const li = [...document.querySelectorAll('.ev-line-up li')].find(x => /IGST/.test(x.textContent)); return (li.querySelector('.ev-pill').textContent === 'Proposed') === (IGST26.status === 'proposed'); }), 'the IGST Bill is shown as proposed for as long as the app treats it as proposed');
  ok(['Last Rates & Voucher Preview','Grid Entry & Bulk Import','Bill Matching & Cheque Printing','Recycle Bin & Filing Lock','Exports & SEZ'].every(n => E0.mods.includes(n)), 'module explorer lists the newer features');
  ok(/₹1,24,500 → ₹1,29,810/.test(E0.t) && /\+ ₹810/.test(E0.t) && /\+ ₹1,260/.test(E0.t), 'sample sale adds up: 10 × ₹450 + 18% GST = ₹5,310; profit ₹1,260');
  await page.click('[data-ev-rate="3"]');
  const E1 = await page.evaluate(() => ({ t:document.getElementById('evVoucher').innerText, on:document.activeElement.dataset.evRate }));
  ok(/24% above the last rate/.test(E1.t) && /₹6,584\.4/.test(await page.evaluate(() => lxMoney(evSale(3).total))) && E1.on === '3', 'an unusual rate is flagged, the figures follow, and keyboard focus stays on the chip');
  await page.evaluate(() => lxSetCountry('ae')); await page.waitForTimeout(300);
  const E2 = await page.evaluate(() => document.getElementById('everyday').innerText);
  ok(/VAT to pay/.test(E2) && /AED/.test(E2) && !/UPI/.test(E2), 'switching to the UAE shows AED and VAT, without UPI');
  ok(clean(errors).length === 0, 'everyday: no errors ' + clean(errors).slice(0, 2).join(' | '));
  await browser.close();

  console.log(`landing dec26: ${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})();
