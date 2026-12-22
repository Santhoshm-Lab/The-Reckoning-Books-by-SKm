// A company outside India never sees "₹": every voucher type, the parts that refresh by themselves, and every pop-up
// of the newer voucher, Day Book, Ledger, POS and Calendar tools. An Indian company keeps "₹".
const { open } = require('./harness');
const FILE = process.env.RB_FILE || process.argv[2] || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
(async () => {
  await Promise.all([['co_kedemo', 'KSh'], ['co_demo', 'AED'], ['co_usdemo', '\\$|USD'], ['co_skdemo', '₹']].map(async ([id, sym]) => {
    const { browser, page, errors } = await open(FILE);
    const R = await page.evaluate(async ([id, sym]) => {
      const wait = ms => new Promise(r => setTimeout(r, ms)), bad = [], own = {}; try { localStorage.setItem('reckoningBooksBySKm:tourDone', '1'); } catch (e) {}
      const see = (where, el) => { const h = el.innerHTML; if (new RegExp(sym).test(h)) own[where] = 1; const i = h.indexOf('₹'); if (i >= 0) bad.push(where + ': ' + h.slice(Math.max(0, i - 50), i + 20).replace(/\s+/g, ' ')); };
      __fsStore.users = { a1:{ id:'a1', name:'Asha', username:'asha', role:'admin' } }; currentUser = { ...__fsStore.users.a1, isAdmin:true };
      await ensureSkDemoCompany(); await loadCompanies(); await enterCompanyApp(companies.find(c => c.id === id)); modal = null; tourStep = -1; const app = document.getElementById('app');
      for (const t of ['Payment', 'Receipt', 'Sales', 'Purchase', 'Journal', 'Contra', 'Credit Note', 'Debit Note']) { view = 'voucher'; vform = null; render(); document.querySelector(`.vtype-tabs button[data-vtype="${t}"]`)?.click(); await wait(80);
        const amt = [...app.querySelectorAll('input[type=number]')].find(e => /amount/i.test(e.id + e.name + e.className + (e.dataset.f || ''))); if (amt) { amt.value = '1234.5'; amt.dispatchEvent(new Event('input', { bubbles:true })); }
        const dn = app.querySelector('[data-vx-dn]'); if (dn) { dn.value = '3'; dn.dispatchEvent(new Event('input', { bubbles:true })); } await wait(450); see(t, app); }
      for (const v of ['daybook', 'ledgers', 'pos', 'calendar']) { view = v; render(); await wait(200); see(v, app); }
      const last = t => [...state.vouchers].reverse().find(v => v.type === t), sales = last('Sales'), pay = last('Payment');
      const pops = { grid:{ rows:[vxGridRowBlank(null)] }, bulk:{ op:'ledger' }, tally:{ date:pay.date }, memos:{}, peek:{ vid:sales.id }, posday:{ date:sales.date }, calev:{ date:vxToday() }, cheque:{ vid:pay.id }, bills:{ month:sales.date.slice(0, 7) }, ratediff:{ vid:(state.vouchers.find(v => v.type === 'Sales' && (v.items || []).length) || sales).id, rates:{}, lump:'' }, import:{}, recycle:{}, bin:{} }; const shown = [];
      for (const k in pops) { try { vxOpen(k, pops[k]); } catch (e) { bad.push(k + ' ERR ' + e.message); continue; } await wait(60); const el = document.getElementById('vxOverlay'); if (el && el.innerText.trim().length > 30) shown.push(k);
        const n = el && el.querySelector('[data-vx-tl],.vx-rd-rate'); if (n) { n.value = '7'; n.dispatchEvent(new Event('input', { bubbles:true })); await wait(60); } if (el) see(k, el); vxClose(); }
      return { bad, own:Object.keys(own), shown };
    }, [id, sym]);
    if (id === 'co_skdemo') ok(R.own.includes('Payment') && R.own.includes('daybook'), 'an Indian company still sees ₹');
    else { ok(!R.bad.length, `${id}: no ₹ on any voucher type, tool screen or pop-up ` + R.bad.slice(0, 4).join(' | ')); ok(R.own.length >= 6, `${id}: amounts show the company’s own currency on ${R.own.length} of them`); }
    ok(R.shown.length >= 9, `${id}: pop-ups opened: ${R.shown.join(', ')}`); ok(!errors.length, `${id}: no errors ` + errors.slice(0, 2)); await browser.close();
  }));
  console.log(`local currency: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
