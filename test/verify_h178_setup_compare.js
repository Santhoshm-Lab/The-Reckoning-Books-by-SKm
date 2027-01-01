// h178: setting up a company step by step, and comparing periods.
// Usage: node test/verify_h178_setup_compare.js [path-to-index.html]
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.argv[2], { viewport: { width: 1280, height: 900 } }), { page: p, eq, done } = k;
  const st = n => p.evaluate(x => lwSteps().find(s => s.k === x).st, n), go = n => p.evaluate(x => { if (!lwW) lwStart(x); else { lwW.k = x; lwW.say = null; lwW.tried = false; lwWDraw(); } }, n), fill = async o => { for (const [a, v] of Object.entries(o)) { const s = `#lww_${a}`; if (await p.evaluate(q => document.querySelector(q).tagName === 'SELECT', s)) await p.selectOption(s, v); else await p.fill(s, v); } }, save = async () => { await p.click('[data-lwwx="save"]'); await p.waitForFunction(() => lwW && !lwW.busy); await p.waitForTimeout(40); }, say = () => p.evaluate(() => (document.querySelector('.lw-say') || {}).innerText || ''), is = (m, want, got) => eq(m, want, x => x, got);
  await p.evaluate(async () => { await shop([], []); });
  await p.evaluate(() => lwStart());
  await eq('the window opens with the steps and one is current', [true, 1], () => [document.querySelectorAll('.lw-su nav button').length >= 9, document.querySelectorAll('.lw-su [aria-current="step"]').length]);
  await eq('each step has its state in words, not only a colour', true, () => [...document.querySelectorAll('.lw-su nav button')].every(b => /Done|Not complete|Wrong|Not started|Not needed/.test(b.innerText)));
  // --- the company
  await go('co'); await fill({ name: '', gstin: '33AAACS1234A1Y9', pan: 'ABC', pincode: '12', email: 'a b' });
  await save();
  await eq('wrong fields are marked and nothing is stored', [5, true, 'Look at the fields marked in red.'], () => [document.querySelectorAll('.lw-su [aria-invalid]').length, !!currentCompany.name, document.querySelector('.lw-say').innerText]);
  await eq('the first wrong field has the focus and its reason is tied to it', true, () => { const a = document.activeElement; return a.getAttribute('aria-invalid') === 'true' && !!document.getElementById(a.getAttribute('aria-describedby')); });
  await p.evaluate(() => { window.own = currentCompany.ownerId; window.rol = currentUser.role; currentCompany.ownerId = 'x'; currentUser.role = 'user'; }); await fill({ name: 'Sample Shop', gstin: '', pan: '', pincode: '600001', email: 'shop@example.com', address: '1 Test Street', state: 'Tamil Nadu' }); await save();
  is('only the owner changes the company', 'Only the owner can change this.', await say());
  await p.evaluate(() => { currentCompany.ownerId = currentUser.id; window.__fsDeny = () => true; }); await save();
  is('a refused save says so and keeps what was typed', [true, '1 Test Street'], [/^Not saved/.test(await say()), await p.inputValue('#lww_address')]);
  await eq('... and the company is as before', true, () => currentCompany.address !== '1 Test Street');
  await p.evaluate(() => { window.__fsDeny = null; }); await save();
  is('the next try is stored', ['Saved', 'ok'], [await say(), await st('co')]);
  await eq('the company has the new address', ['Sample Shop', '1 Test Street', '600001'], () => [currentCompany.name, currentCompany.address, currentCompany.pincode]);
  await fill({ gstin: '29AAACS1234A1Z3' }); await eq('a number of another state is wrong here', true, () => { const e = lwWErr('co', lwWV('co')); return !!e.gstin; }); 
  await eq('the last letter of a GSTIN is worked out', [true, false, true], () => [lwGstEnd('27AAPFU0939F1ZV'), lwGstEnd('27AAPFU0939F1ZW'), lwGstEnd('')]); await p.evaluate(() => { delete lwW.v.co; lwWDraw(); });
  // --- a person
  if (await p.evaluate(() => deskAllowed('payroll'))) {
    await go('emp'); await fill({ name: 'Mala Test', joinDate: '2026-12-01', basic: '=1+1' }); await save();
    await eq('a formula is not a pay', [true, 0], () => [!!document.querySelector('#lww_basic[aria-invalid]'), state.employees.length]);
    await eq('what is typed about a person is not kept on the device', false, () => JSON.stringify({ ...localStorage }).includes('Mala Test'));
    await fill({ basic: '20,000', hra: '5000' }); await save();
    await eq('the person is stored with the pay and without invented deductions', [1, 20000, 5000, 0, 0, 0], () => { const e = state.employees[0], s = e.salary; return [state.employees.length, s.basic, s.hra, s.pf, s.esi, s.tds]; });
    is('the form is empty for the next person', '', await p.inputValue('#lww_name'));
    await p.evaluate(() => { window.__fsDeny = () => true; }); await fill({ name: 'Second', joinDate: '2026-12-01', basic: '100' }); await save();
    await eq('a refused person is not in the list', 1, () => state.employees.length); await p.evaluate(() => { window.__fsDeny = null; });
  }
  // --- an item
  await go('item'); await fill({ name: 'Blue pen', unit: 'Nos', rate: '10', oq: '5' }); await save();
  await eq('a quantity needs its cost', true, () => !!document.querySelector('#lww_or[aria-invalid]'));
  await fill({ or: '4' }); await save();
  await eq('the item is stored; an unknown tax rate stays unknown', [5, 4, false], () => { const i = state.items.find(x => x.name === 'Blue pen'); return [i.openingQty, i.openingRate, 'gstRate' in i]; });
  await fill({ name: 'blue PEN', unit: 'Nos' }); await save(); await eq('the same name is not stored twice', 1, () => state.items.filter(x => /^blue pen$/i.test(x.name)).length);
  // --- opening balances
  await p.evaluate(() => { delete lwW.v.item; }); await p.evaluate(() => { state.ledgers.forEach(l => { l.opening = 0; }); rbDataVersion++; }); await go('open');
  const put = async (id, side, v) => { await p.fill(`#lwo_${side}_${id}`, v); await p.waitForTimeout(450); };
  await put('l_bank', 'd', '50000'); is('one side alone can not be stored', true, await p.isDisabled('[data-lwwx="save"]'));
  await eq('the difference is shown with its side', true, () => /Credit is missing/.test(document.getElementById('lwOs').innerText));
  await put('l_supp', 'c', '30000'); await put('l_cash', 'd', '-5'); await eq('still not equal', true, () => document.querySelector('[data-lwwx="save"]').disabled); await eq('a minus moves to the other side', ['', '5'], () => ['d', 'c'].map(s => document.getElementById('lwo_' + s + '_l_cash').value)); await put('l_cash', 'c', '');
  await p.evaluate(() => { xpShut(true); }); await p.evaluate(() => lwStart()); await p.waitForTimeout(60);
  is('closed and opened again: the same step and what was typed', ['open', '50000', '30000'], [await p.evaluate(() => lwW.k), await p.inputValue('#lwo_d_l_bank'), await p.inputValue('#lwo_c_l_supp')]);
  await put('l_supp', 'c', '50000'); await p.evaluate(() => { window.__fsDeny = () => true; }); await save();
  await eq('refused: no ledger has changed', [0, 0], () => ['l_bank', 'l_supp'].map(i => ledgerOf(i).opening || 0)); await p.evaluate(() => { window.__fsDeny = null; }); await save();
  await eq('stored when both sides agree', [50000, -50000, 0], () => [ledgerOf('l_bank').opening, ledgerOf('l_supp').opening, lwOpenSum().d]);
  await p.evaluate(() => { ledgerOf('l_bank').opening = 50001; rbDataVersion++; lwWDraw(); }); is('openings that do not agree are called wrong', 'bad', await st('open')); await p.evaluate(() => { ledgerOf('l_bank').opening = 50000; rbDataVersion++; lwWDraw(); });
  // --- skip
  await go('mfg'); await p.click('[data-lwwx="skip"]'); await p.waitForTimeout(80); is('a step that is not needed', 'skip', await st('mfg')); await p.click('[data-lwwx="skip"]'); await p.waitForTimeout(80); is('... and needed after all', 'none', await st('mfg'));
  await eq('a wrong step can not be hidden by skipping', true, () => { const g = gvB(); g.su = { ...(g.su || {}), open: '2026-12-01' }; ledgerOf('l_bank').opening = 1; rbDataVersion++; const s = lwSteps().find(x => x.k === 'open').st; ledgerOf('l_bank').opening = 50000; rbDataVersion++; delete g.su.open; return s === 'bad'; });
  await p.evaluate(() => xpShut(true));
  // --- comparing: two small years with amounts that can be added in the head
  await p.evaluate(async () => { await shop([], [REC('2025-11-10', 1000), PAY('2025-11-12', 200)].filter(Boolean)); state.vouchers.length = 0; const J = (id, d, dr, cr, a) => state.vouchers.push({ id, type: 'Journal', date: d, narration: id, entries: [{ ledgerId: dr, dr: a, cr: 0 }, { ledgerId: cr, dr: 0, cr: a }] });
    J('a', '2025-11-10', 'l_bank', 'l_sale', 1000); J('b', '2025-11-12', 'l_rent', 'l_bank', 200); J('c', '2026-11-10', 'l_cust', 'l_sale', 1500); J('d', '2026-11-12', 'l_rent', 'l_bank', 200); J('e', '2026-12-05', 'l_bank', 'l_sale', 700); J('f', '2026-10-05', 'l_rent', 'l_bank', 100); state.ledgers.forEach(l => { l.opening = 0; }); rbDataVersion++; });
  const cmp = (r, o) => p.evaluate(([a, b]) => { if (!lwC) lwCmp(a, b); else { Object.assign(lwC, { r: a }, b); lwCDraw(); } const T = lwCT(); return Object.fromEntries(T.rows.filter(x => x.lv === 0 || x.id || x.own || x.k === '~').map(x => [x.k, [...x.c, x.d === undefined ? null : x.d, x.p == null ? x.why || null : Math.round(x.p * 10) / 10]])); }, [r, o]);
  let R = await cmp('pl', { how: 'cust', a: '2026-11-01', b: '2026-11-30', c: '2025-11-01', d: '2025-11-30' });
  is('profit of November against November before', [1300, 800, 500, 62.5], R.np); is('income', [1500, 1000, 500, 50], R.ti); is('no change is 0%', [200, 200, 0, 0], R.xl_rent || R.te);
  R = await cmp('pl', { how: 'cust', a: '2026-12-01', b: '2026-12-31', c: '2026-10-01', d: '2026-10-31' });
  is('from a loss to a profit there is no percentage', [700, -100, 800, 'neg'], R.np); is('from nothing there is no percentage', [700, 0, 700, 'new'], R.ti);
  await eq('the reason is written, not only left out', true, () => /No percentage/.test(document.querySelector('.lw-ct').innerText) && /Nothing before/.test(document.querySelector('.lw-ct').innerText));
  R = await cmp('pl', { how: 'mom', per: 'month', n: 3 }); is('three months side by side', [700, 1300, -100], R.np.slice(0, 3));
  await eq('a month that is not over is called so', true, () => lwCT().note.some(n => /not over yet/.test(n)));
  R = await cmp('cust', { how: 'cust', a: '2026-11-01', b: '2026-11-30', c: '2025-11-01', d: '2025-11-30' }); is('sales by customer, and sales without a name apart', [[1500, 0, 1500, 'new'], [0, 1000, -1000, -100], [1500, 1000, 500, 50]], [R.l_cust, R['~'], R.t]);
  R = await cmp('tb', { how: 'cust', a: '2026-04-01', b: '2026-12-31', c: '2025-04-01', d: '2026-03-31' }); is('the bank balance at the end of each period', [1200, 800, 400, 50], R.l_bank);
  await eq('the balance sheet is equal on both sides in both periods', [0, 0], () => { lwC.r = 'bs'; lwCDraw(); const T = lwCT(), v = k2 => T.rows.find(r => r.k === k2).c; return v('ta').map((x, i) => r2(x - v('tl')[i])); });
  await eq('each statement shows the same profit as the report itself', true, () => ['2026-11-01', '2026-12-01'].every(a => { const b = aiMonthEnd(a.slice(0, 7)), P = { from: a, to: b }; return lwCL('pl', P).find(x => x.k === 'np').v === r2(scheduleIIIProfitLossData(a, b).profitBeforeTax); }));
  await eq('the file has a heading, each line, plain numbers and no formula', [true, true, true], () => { ledgerOf('l_rent').name = '=HYPERLINK("x")'; rbDataVersion++; lwC.r = 'tb'; lwCDraw(); let F; const o = downloadCSV; downloadCSV = (h, r, n) => { F = { h, r, n }; }; document.querySelector('[data-lwcx="csv"]').click(); downloadCSV = o; ledgerOf('l_rent').name = 'Rent'; return [F.h.length === F.r[0].length && /\.csv$/.test(F.n), !F.r.some(r => /^[=+@]/.test(String(r[0]))), F.r.every(r => /^-?\d+\.\d\d$/.test(r[1]))]; });
  await eq('comparing changes nothing in the books', 6, () => state.vouchers.length);
  await eq('a ledger opens from its line', ['ledgers', true], () => { lwC.r = 'tb'; lwCDraw(); document.querySelector('[data-lwcl="l_bank"]').click(); return [view, !document.getElementById('xp-lwcmp') && !lwC]; });
  await eq('without the right to see reports it does not open', true, () => { const o = deskAllowed; deskAllowed = q => q !== 'reports' && o(q); lwCmp('pl'); const r = !lwC; deskAllowed = o; return r; });
  // the refused saves above are written to the console on purpose
  const other = k.errors.filter(e => !/insufficient permissions|permission-denied/.test(e)); k.errors.splice(0, k.errors.length, ...other);
  for (const w of [320, 390]) { await p.setViewportSize({ width: w, height: 844 }); await eq(`phone, ${w} px, largest text: no step of the start help is wider than the screen`, [], async () => { xpSet({ ts: 1.3 }); const o = []; for (const s of lwSteps().map(x => x.k)) { xpShut(true); lwStart(s); await new Promise(r => setTimeout(r, 200)); const b = document.querySelector('#xpWin #xpB'); if (!b || b.scrollWidth > b.clientWidth + 1) o.push(s + (b ? ' ' + b.scrollWidth + '/' + b.clientWidth : ' not open')); } xpShut(true); xpSet({ ts: 1 }); return o; }); }
  await done();
})().catch(e => { console.error(e); process.exit(1); });
