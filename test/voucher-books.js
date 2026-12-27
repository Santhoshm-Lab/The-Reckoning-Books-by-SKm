// A small company with a few ledgers, and helpers to fill in the voucher form and to read what is really stored.
// Used by the verify_h142_*.js files.
const { open } = require('./harness');
const TYPES = ['Payment', 'Receipt', 'Contra', 'Journal', 'Sales', 'Purchase', 'Credit Note', 'Debit Note'];
async function books(file, opts = {}) {
  const r = await open(file, { secure: true, ...opts }); r.page.setDefaultTimeout(6000);
  await prepare(r.page); return r;
}
async function prepare(page) { // again after the page was loaded again
  await page.evaluate(() => {
    window.said = []; toast = (o => function (m) { said.push(String(m)); return o.apply(this, arguments); })(toast);
    window.wait = ms => new Promise(r => setTimeout(r, ms));
    window.LED = () => { const L = (id, name, group, x) => ({ id, name, group, opening: 0, ...x }); return [L('l_cash', 'Cash', 'cash', { opening: 50000 }), L('l_bank', 'Bank Account', 'bank', { opening: 500000 }), L('l_cap', 'Capital Account', 'cap', { opening: -550000 }), L('l_rent', 'Office Rent', 'iexp'), L('l_sale', 'Sales Account', 'sales'), L('l_purc', 'Purchase Account', 'purch'), L('l_cust', 'Customer One', 'sundeb'), L('l_supp', 'Supplier One', 'sundcr')]; };
    window.V = (id, amt, x) => ({ id, date: '2026-12-10', type: 'Payment', narration: 'Entry ' + id, entries: [{ ledgerId: 'l_rent', dr: amt, cr: 0 }, { ledgerId: 'l_bank', dr: 0, cr: amt }], createdAt: '2026-12-10T05:00:00.000Z', ...x });
    // both companies as new, the first one open
    window.fresh = async (o = {}) => {
      window.__fsLag = 0; window.__fsDeny = null; window.__fsOffline = false; window.__fsHold = false; try { localStorage.removeItem('rb_unsaved'); } catch (e) { }
      __fsStore.users = { u1: { id: 'u1', name: 'Asha', username: 'asha', role: 'user', plan: 'paid', planExpiry: '2099-01-01' } }; currentUser = { ...__fsStore.users.u1, ...(o.user || {}) };
      const co = (id, name, x) => ({ id, name, ownerId: 'u1', country: 'India', fyStart: '2026-04-01', booksFrom: '2026-04-01', currencySymbol: '₹', ledgers: LED(), vouchers: [], ...x });
      __fsStore.companies = { co1: co('co1', 'Demo Trading Co.', { vouchers: [V('old1', 1000)], ...(o.co || {}) }), co2: co('co2', 'Second Trading Co.', { vouchers: [V('two1', 700)] }) };
      companies = []; await loadCompanies(); await go('co1'); said.length = 0;
    };
    window.go = async id => { await enterCompanyApp(companies.find(c => c.id === id)); try { tourStep = -1; mtOpen = false; } catch (e) { } modal = null; screen = 'app'; };
    // what the database holds, read through the app's own reader (unpacks packed lists)
    window.db1 = async (id = 'co1') => { const d = (await db.collection('companies').doc(id).get()).data(); d.vouchers = d.vouchers || []; d.pendingVouchers = d.pendingVouchers || []; d.voucherAuditLog = d.voucherAuditLog || []; return d; };
    window.quiet = async f => { const l = window.__fsLag; window.__fsLag = 0; try { return await f(); } finally { window.__fsLag = l; } };
    window.sums = v => [v.entries.reduce((s, e) => s + (+e.dr || 0), 0), v.entries.reduce((s, e) => s + (+e.cr || 0), 0)];
    window.tb = list => Math.round(list.reduce((s, v) => { const [d, c] = sums(v); return s + d - c; }, 0) * 100) / 100;
    window.fill = (type, amt, x) => { vform = { type, mode: 'double', date: '2026-12-20', narration: 'Typed ' + type, entries: [{ ledgerId: 'l_rent', dr: amt, cr: 0, side: 'dr' }, { ledgerId: 'l_bank', dr: 0, cr: amt, side: 'cr' }], gst: { party: '', taxableLedger: '', amount: '', rate: 18, supply: 'intra', items: [] }, ...(x || {}) }; tourStep = -1; modal = null; view = 'voucher'; render(); };
    // someone types another amount: through the box when the form shows one, otherwise as the calculator does
    window.retype = amt => { const el = document.querySelector('.e-dr[data-i="0"]'); if (el) { el.value = String(amt); el.dispatchEvent(new Event('input', { bubbles: true })); } if (vform && vform.entries && vform.entries[0]) vform.entries[0].dr = amt; const n = document.getElementById('vnarr'); if (n) { n.value = 'Changed while saving'; n.dispatchEvent(new Event('input', { bubbles: true })); } };
    window.hit = () => { const b = document.getElementById('saveVoucher'); if (b) b.click(); };
    window.btn = () => { const b = document.getElementById('saveVoucher'); return b ? { t: b.textContent.trim(), off: b.disabled } : null; };
    window.glad = () => said.filter(x => /✓|saved|posted|updated|submitted|approved|done|deleted|completed/i.test(x) && !/not saved|could ?n[o’']t|not posted|nothing was|still|unsaved|before it is saved/i.test(x));
    // reopen the company from the database, as after closing and opening the app
    window.reopen = async (id = 'co1') => { window.__fsLag = 0; companies = []; await loadCompanies(); await go(id); return state.vouchers; };
    window.trail = async (id = 'co1') => (await db1(id)).voucherAuditLog;
    window.sync = () => { const e = document.getElementById('sidebarSyncStatus'); return e ? e.textContent.trim() : ''; };
    window.note = () => { const e = document.getElementById('vIssues'); return e ? e.textContent.trim() : ''; };
    window.until = async (f, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { let x; try { x = await f(); } catch (e) { } if (x) return x; await wait(40); } return false; };
  });
}
// the same, with twice(run, look): an action while the database refuses, then once more while it answers
async function refusing(file, opts) {
  const b = await books(file, opts);
  await b.page.evaluate(() => {
    window.no = () => { __fsDeny = (op, p) => op === 'write' && p === 'companies/co1'; }; window.yes = () => { __fsDeny = null; };
    // run an action refused, then allowed; what the books, the database and the messages say after each
    window.twice = async (run, look) => {
      const at = async () => { const d = await db1(); return { mem: state.vouchers.map(v => sums(v)[0]), st: d.vouchers.map(v => sums(v)[0]), log: d.voucherAuditLog.map(e => e.action), more: look ? await look(d) : null }; };
      const start = JSON.stringify([state.vouchers.map(v => sums(v)[0]), look ? await look(await db1()) : null]);
      no(); said.length = 0; try { await run(); } catch (e) { if (!e || !e.rbSave) throw e; } await wait(500); const a = await at(); a.same = JSON.stringify([a.mem, a.more]) === start; a.glad = glad(); a.said = said.slice(); a.log2 = (state.voucherAuditLog || []).length;
      yes(); said.length = 0; try { await run(); } catch (e) { if (!e || !e.rbSave) throw e; } await wait(400); await until(async () => (await db1()).voucherAuditLog.length, 700); const b = await at(); b.glad = glad().length; return { a, b, start };
    };
  });
  return b;
}
const clean = r => r.a.same && !r.a.glad.length && r.a.said.some(x => /not saved/i.test(x)) && !r.a.log.length && !r.a.log2;
function counter() { let pass = 0, fail = 0; const bad = []; return { ok: (c, m, x) => { if (typeof c === 'function') try { c = c(); } catch (e) { c = false; } if (c) pass++; else { fail++; bad.push(m); } console.log((c ? '  ok   ' : '  FAIL ') + m + (c || x === undefined ? '' : '  ' + JSON.stringify(x).slice(0, 400))); }, end: errs => { if (errs.length) { fail++; console.log('  FAIL page errors', JSON.stringify(errs.slice(0, 6)).slice(0, 900)); } console.log(`${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0; } }; }
module.exports = { prepare, books, refusing, clean, counter, TYPES };
