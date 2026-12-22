// h104 — no ₹ outside India on the voucher-entry panels that refresh in place (bills a payment clears, cash notes,
// impact preview…) and on the dashboard money-flow tooltips; an Indian company still shows ₹.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 } });
  await page.clock.setFixedTime(new Date('2026-12-18T10:00:00Z'));
  page.on('dialog', d => d.accept().catch(() => {}));
  await page.evaluate(async () => { __fsStore.users = { a1:{ id:'a1', name:'Administrator', username:'admin', role:'admin', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.a1, isAdmin:true };
    await ensureSkDemoCompany(); try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){} await loadFeatureFlags(); await loadCompanies(); });
  const scan = async (co, views) => {
    await page.evaluate(async co => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id===co)))); tourStep = -1; modal = null; render(); }, co);
    const hits = [];
    for (const v of views) {
      await page.evaluate(v => { const [vw, t] = v.split(':'); view = vw; if (vw==='voucher') vform = null; render(); if (t) document.querySelector(`.vtype-tabs button[data-vtype="${t}"]`)?.click(); try{ if (typeof vxRefreshMatch==='function') vxRefreshMatch(); }catch(e){} }, v);
      await page.waitForTimeout(300);
      const has = await page.evaluate(() => document.body.innerHTML.replace(/<script[\s\S]*?<\/script>/g, '').includes('₹'));
      if (has) hits.push(v);
    }
    return hits;
  };
  const V = ['voucher:Payment', 'voucher:Receipt', 'voucher:Sales', 'daybook', 'ledgers', 'pos', 'calendar', 'dashboard'];
  for (const co of ['co_kedemo', 'co_demo', 'co_usdemo', 'co_ukdemo', 'co_sademo', 'co_ghdemo']) {
    const h = await scan(co, V);
    ok(h.length === 0, `${co}: no ₹ on ${V.length} screens` + (h.length ? ' — found on ' + h.join(', ') : ''));
  }
  const ind = await page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id==='co_skdemo')))); view = 'voucher'; vform = null; render(); document.querySelector('.vtype-tabs button[data-vtype="Payment"]')?.click(); return document.getElementById('app').innerHTML.includes('₹'); });
  ok(ind, 'India still shows ₹');
  ok(clean(errors).length === 0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h104 no ₹ abroad: ${pass} passed, ${fail} failed`); await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
