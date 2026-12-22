// Cash tally and "Count the notes": every country counts its own notes and coins, coins below 1 add up exactly,
// counts are saved and come back, and counts saved from the old Indian list are still shown.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const WANT = { co_skdemo:['500,200,100,50,20,10,5,2,1', '₹500'], co_demo:['1000,500,200,100,50,20,10,5,1,0.5,0.25,other', 'AED 1,000'], co_kedemo:['1000,500,200,100,50,40,20,10,5,1,0.5,other', 'KSh 1,000'], co_bwdemo:['200,100,50,20,10,5,2,1,0.5,0.25,0.1,0.05,other', 'P 200'],
  co_ghdemo:['200,100,50,20,10,5,2,1,0.5,0.2,0.1,other', '200'], co_usdemo:['100,50,20,10,5,2,1,0.5,0.25,0.1,0.05,0.01,other', '$100'], co_ukdemo:['50,20,10,5,2,1,0.5,0.2,0.1,0.05,0.02,0.01,other', '£50'], co_iedemo:['500,200,100,50,20,10,5,2,1,0.5,0.2,0.1,0.05,0.02,0.01,other', '€500'],
  co_ukstdemo:['50,20,10,5,2,1,0.5,0.2,0.1,0.05,0.02,0.01,other', '£50'], co_iestdemo:['500,200,100,50,20,10,5,2,1,0.5,0.2,0.1,0.05,0.02,0.01,other', '€500'], co_rudemo:['5000,2000,1000,500,200,100,50,10,5,2,1,other', '5,000'], co_sademo:['500,200,100,50,10,5,2,1,0.5,0.25,0.1,0.05,other', '500'], co_ngdemo:['1000,500,200,100,50,20,10,5,2,1,0.5,other', '1,000'] };
(async () => {
  const { browser, page, errors } = await open(FILE);
  const R = await page.evaluate(async WANT => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), out = {}; try { localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); } catch (e) {}
    __fsStore.users = { a1:{ id:'a1', name:'Asha', username:'asha', role:'admin' } }; currentUser = { ...__fsStore.users.a1, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); out.all = SHARED_DEMO_COMPANY_IDS.filter(id => !WANT[id]);
    const put = (k, v) => { const e = document.querySelector(`#vxOverlay [data-vx-tl="${k}"]`); e.value = v; e.dispatchEvent(new Event('input', { bubbles:true })); };
    for (const id in WANT) { await enterCompanyApp(companies.find(c => c.id === id)); modal = null; tourStep = -1; const o = out[id] = {}, date = '2026-12-22';
      const cash = () => (state.ledgers.find(l => bucketOf(l) === 'cash') || {}).id; vxOpen('tally', { date }); const boxes = () => [...document.querySelectorAll('#vxOverlay [data-vx-tl]')];
      o.keys = boxes().map(e => e.dataset.vxTl).join(); o.first = boxes()[0].previousElementSibling.textContent; o.fit = boxes().every(e => { const a = e.getBoundingClientRect(), b = e.closest('.vx-ov-card').getBoundingClientRect(); return a.width >= 50 && a.right <= b.right; });
      let want = 0; boxes().forEach(e => { const k = e.dataset.vxTl; put(k, k === 'other' ? '12.34' : '3'); want += k === 'other' ? 1234 : Math.round(+k * 100) * 3; }); o.sum = document.getElementById('vxTallySum').textContent; o.want = fmt(want / 100);
      document.querySelector('#vxOverlay [data-vx-ov="tallySave"]').click(); await wait(120); vxClose(); const s = state.vEntry.tallies[date + '|' + cash()]; o.saved = s && Math.round(s.total * 100) === want; vxOpen('tally', { date }); o.back = boxes().every(e => e.value === (e.dataset.vxTl === 'other' ? '12.34' : '3')); vxClose(); o.stored = !!(__fsStore.companies[id].vEntry && Object.keys(__fsStore.companies[id].vEntry.tallies).length);
      const L = state.ledgers.find(l => bucketOf(l) === 'cash'); view = 'voucher'; vform = null; render(); document.querySelector('.vtype-tabs button[data-vtype="Payment"]')?.click(); await wait(60); if (vform.single) { vform.mode = 'single'; vform.single.ledgerA = L.id; vform.single.ledgerB = L.id; render(); }
      o.form = [...document.querySelectorAll('[data-vx-dn]')].map(e => e.dataset.vxDn).join(); }
    // recount with one box cleared, save, open the company again
    await enterCompanyApp(companies.find(c => c.id === 'co_usdemo')); vxOpen('tally', { date:'2026-12-22' }); put('100', ''); document.querySelector('#vxOverlay [data-vx-ov="tallySave"]').click(); await wait(120); vxClose();
    await enterCompanyApp(companies.find(c => c.id === 'co_usdemo')); vxOpen('tally', { date:'2026-12-22' }); out.cleared = [document.querySelector('#vxOverlay [data-vx-tl="100"]').value, document.querySelector('#vxOverlay [data-vx-tl="50"]').value, document.getElementById('vxTallySum').textContent.includes('279.07')]; vxClose();
    // a Kenyan count saved from the old Indian list (it had a "2" box)
    await enterCompanyApp(companies.find(c => c.id === 'co_kedemo')); const cash = state.ledgers.find(l => bucketOf(l) === 'cash').id; vxStore(); vx2().tallies['2026-12-01|' + cash] = { counts:{ 500:2, 2:4 }, total:1008, book:0, diff:1008, at:new Date().toISOString(), by:'Asha' };
    vxOpen('tally', { date:'2026-12-01' }); out.old = [document.querySelector('#vxOverlay [data-vx-tl="2"]')?.value, /1,008\.00/.test(document.getElementById('vxTallySum').textContent)]; vxClose();
    const keep = currentCompany; currentCompany = { ...keep, id:'x', country:'Singapore', currencyFormalName:'QAR', currencySymbol:'QR', sharedDemo:undefined }; out.any = vxDenomGrid('t', {}).match(/data-t="[^"]+"/g).length; out.anyOther = /data-t="other"/.test(vxDenomGrid('t', {})); currentCompany = keep; return out;
  }, WANT);
  ok(!R.all.length, 'every demo country is covered ' + R.all);
  for (const id in WANT) { const o = R[id], [keys, first] = WANT[id]; ok(o.keys === keys && o.first.includes(first), `${id}: ${o.first} … ${o.keys}`); ok(o.sum.includes(o.want) && o.saved && o.back && o.stored, `${id}: adds up to ${o.want}, saves and comes back`); ok(o.form === keys && o.fit, `${id}: same list on a cash voucher, and it fits the window`); }
  ok(R.cleared[0] === '' && R.cleared[1] === '3' && R.cleared[2], 'a box cleared in a recount stays cleared after reopening the company ' + R.cleared);
  ok(R.old[0] === '4' && R.old[1], 'a count saved from the old list still shows and still totals the same'); ok(R.any === 11 && R.anyOther, 'a currency without its own list gets common values plus “other”');
  ok(!errors.length, 'no errors ' + errors.slice(0, 2)); await browser.close();
  console.log(`cash notes: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
