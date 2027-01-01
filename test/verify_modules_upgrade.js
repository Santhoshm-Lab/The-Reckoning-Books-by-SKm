// Modules upgrade (Dec 2026): Day Book (filters, sort, group by day, quick look, duplicate, export, saved views),
// Ledgers (type chips, pins, hide-zero, richer statement, export / print / WhatsApp, month by month, open bills),
// POS (item-wise GST, bill discount, round off, split payment, UPI QR, returns, day summary, shortcuts) and
// Calendar (own events and holidays, done ticks, year view, day amounts, 30-day cash forecast).
const { open, press } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 } });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies();
    await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_skdemo')))); tourStep = -1; modal = null;
    currentCompany.lockDate = null; currentCompany.approvalSettings = { enabled:false, threshold:0, types:[] };
    window.__printed = []; printHTMLDocument = html => { window.__printed.push(html); };
    window.__dl = []; vxDownload = (name, text) => { window.__dl.push({ name, text }); };
    window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; };
  });
  const go = async (fn, arg) => { await page.evaluate(fn, arg); await sleep(120); };
  const change = async (sel, val) => { await page.evaluate(([s, v]) => { const el = document.querySelector(s); el.value = v; el.dispatchEvent(new Event('change', { bubbles:true })); }, [sel, val]); await sleep(150); };
  const balanced = v => Math.abs(v.entries.reduce((s, e) => s + (Number(e.dr) || 0) - (Number(e.cr) || 0), 0)) < 0.005;

  // ================= DAY BOOK =================
  await go(() => { view = 'daybook'; daybookTypeFilter = ''; daybookDateFilter = ''; daybookSearchQuery = ''; render(); });
  ok(await page.$('[data-mx-db="filters"]') && await page.$('#mxDbSort') && await page.$('[data-mx-db="group"]'), 'Day Book toolbar has Filters, Sort, Group by day and Export');
  await press(page, '[data-mx-db="filters"]'); await sleep(150);
  ok(await page.$('#mxDbFilters') !== null, 'Filters button opens the filter panel');
  await change('#mxDbFrom', '2026-08-01'); await change('#mxDbTo', '2026-08-31');
  let d = await page.evaluate(() => ({ line: document.querySelector('.results-line').textContent, want: state.vouchers.filter(v => v.date >= '2026-08-01' && v.date <= '2026-08-31').length, cnt: mxDbActiveCount() }));
  ok(d.line.includes(`of ${d.want} voucher`) && d.cnt===2, `Date range keeps only August's ${d.want} vouchers`);
  await change('#mxDbMin', '1000000');
  d = await page.evaluate(() => { const l = mxDbCurrentList(); return { n: l.length, big: l.every(v => voucherAmount(v) >= 1000000), want: state.vouchers.filter(v => v.date >= '2026-08-01' && v.date <= '2026-08-31' && voucherAmount(v) >= 1000000).length }; });
  ok(d.n===d.want && d.big && d.n > 0, `Amount filter keeps ${d.want} vouchers of ₹10 lakh or more`);
  await change('#mxDbLedger', 'sk_sundeb1');
  d = await page.evaluate(() => mxDbCurrentList().every(v => v.entries.some(e => e.ledgerId==='sk_sundeb1')) && mxDbCurrentList().length > 0);
  ok(d, 'Ledger filter keeps only vouchers that touch Rahul Enterprises');
  await change('#mxDbLedger', ''); await change('#mxDbMin', '');
  await change('#mxDbSort', 'amt-desc');
  d = await page.evaluate(() => { const l = mxDbCurrentList(); return l.every((v, i) => !i || voucherAmount(l[i - 1]) >= voucherAmount(v)); });
  ok(d, 'Sort by amount puts the biggest voucher first');
  await change('#mxDbSort', 'new');
  await press(page, '[data-mx-db="group"]'); await sleep(200);
  d = await page.evaluate(() => ({ rows: document.querySelectorAll('tr.mx-dayrow').length, first: (document.querySelector('tr.mx-dayrow') || {}).textContent || '', sort: mxDbSort() }));
  ok(d.rows > 3 && /Aug/.test(d.first) && d.sort==='date-desc', `Group by day adds ${d.rows} day headings, newest date first`);
  await go(() => render());
  ok(await page.evaluate(() => document.querySelectorAll('tr.mx-dayrow').length) === d.rows, 'Day headings come back after a re-render (no duplicates)');
  // saved views
  await page.evaluate(() => { window.prompt = () => 'August book'; });
  await press(page, '[data-mx-db="saveView"]'); await sleep(150);
  await press(page, '[data-mx-db="clear"]'); await sleep(150);
  ok(await page.evaluate(() => mxDbActiveCount()) === 0, 'Clear filters resets them');
  await press(page, '[data-mx-db-view="0"]'); await sleep(150);
  ok(await page.evaluate(() => mxDb.from==='2026-08-01' && mxDb.to==='2026-08-31'), 'A saved view brings the August filter back');
  // export
  await press(page, '.mx-menu > summary'); await press(page, '[data-mx-db="csv"]'); await sleep(100);
  d = await page.evaluate(() => { const f = window.__dl.slice(-1)[0]; return { name: f.name, lines: f.text.split('\r\n').length, head: f.text.split('\r\n')[0], want: mxDbCurrentList().length }; });
  ok(/^DayBook_/.test(d.name) && d.lines===d.want + 1 && /Voucher No\./.test(d.head), `CSV export has a header and ${d.want} rows`);
  await press(page, '.mx-menu > summary'); await press(page, '[data-mx-db="print"]'); await sleep(100);
  ok(await page.evaluate(() => /Day Book — FY|Day Book — .*to/.test(window.__printed.slice(-1)[0] || '')), 'Print builds a Day Book report naming the filters');
  // quick look
  const peekId = await page.evaluate(() => document.querySelector('[data-mx-peek]').dataset.mxPeek);
  await press(page, `[data-mx-peek="${peekId}"]`); await sleep(150);
  d = await page.evaluate(id => { const v = state.vouchers.find(x => x.id===id); const t = document.getElementById('vxOverlay').textContent; return v.entries.every(e => t.includes(ledgerOf(e.ledgerId).name)) && t.includes(fmt(voucherAmount(v))); }, peekId);
  ok(d, 'Quick look shows every ledger and the amount');
  // duplicate a plain payment
  const payId = await page.evaluate(() => state.vouchers.filter(v => v.type==='Payment' && v.date < '2026-09-01').slice(-1)[0].id);
  await go(id => { vxOpen('peek', { vid: id }); }, payId);
  await press(page, '[data-mx-peek-act="dup"]'); await sleep(200);
  d = await page.evaluate(id => { const v = state.vouchers.find(x => x.id===id); return { view, noId: !vform.id, date: vform.date, type: vform.type, same: vform.type===v.type }; }, payId);
  ok(d.view==='voucher' && d.noId && d.date===await page.evaluate(() => vxToday()) && d.same, 'Duplicate opens a copy dated today, not linked to the original');
  // delete from quick look goes through the normal delete (to the recycle bin)
  const before = await page.evaluate(() => state.vouchers.length);
  await go(id => { vform = null; view = 'daybook'; mxDb = { from:'', to:'', min:'', max:'', ledger:'', open:false }; render(); vxOpen('peek', { vid: id }); }, payId);
  await press(page, '[data-mx-peek-act="delete"]'); await sleep(900);
  d = await page.evaluate(id => ({ gone: !state.vouchers.some(v => v.id===id), n: state.vouchers.length }), payId);
  ok(d.gone && d.n===before - 1, 'Delete in the quick look removes the voucher through the normal delete');

  // ================= LEDGERS =================
  await go(() => { mxLocalSet('dbGroup', false); view = 'ledgers'; window._selectedLedger = 'sk_sundeb1'; ledgerStmtRange = 'all'; ledgerStmtQuery = ''; render(); });
  ok(await page.$$eval('[data-mx-led-cat]', e => e.length) === 7, 'Ledger list has 7 type chips');
  await press(page, '[data-mx-led-cat="party"]'); await sleep(150);
  d = await page.evaluate(() => { const rows = Array.from(document.querySelectorAll('.ledgers-left [data-select-ledger]')); const vis = rows.filter(r => !r.classList.contains('mx-hidden')); return { vis: vis.length, allParty: vis.every(r => vxIsParty(ledgerOf(r.dataset.selectLedger))), flex: getComputedStyle(vis[0]).display }; });
  ok(d.vis > 0 && d.allParty && d.flex==='flex', `Parties chip shows only the ${d.vis} party ledgers (rows keep their layout)`);
  await press(page, '[data-mx-led-cat="all"]'); await sleep(150);
  await press(page, '#mxHideZero'); await sleep(150);
  d = await page.evaluate(() => Array.from(document.querySelectorAll('.ledgers-left [data-select-ledger]')).filter(r => !r.classList.contains('mx-hidden')).every(r => Math.abs(ledgerBalance(r.dataset.selectLedger)) >= 0.005 || r.classList.contains('selected')));
  ok(d, 'Hide zero hides ledgers with no balance');
  await press(page, '#mxHideZero'); await sleep(150);
  await press(page, '[data-mx-pin="sk_iexp_rent"]'); await sleep(200);
  d = await page.evaluate(() => ({ first: document.querySelector('.ledgers-left [data-select-ledger]').dataset.selectLedger, sel: window._selectedLedger, on: document.querySelector('[data-mx-pin="sk_iexp_rent"]').classList.contains('on') }));
  ok(d.first==='sk_iexp_rent' && d.on && d.sel==='sk_sundeb1', 'Pinning Office Rent moves it to the top without opening it');
  // statement
  d = await page.evaluate(() => { const st = mxLedStmtData('sk_sundeb1'); return { closing: st.closing, bal: ledgerBalance('sk_sundeb1'), txt: document.querySelector('.mx-kpis').textContent, balF: fmt(Math.abs(ledgerBalance('sk_sundeb1'))), cols: Array.from(document.querySelectorAll('.mx-stmt tr:first-child th')).map(t => t.textContent) }; });
  ok(Math.abs(d.closing - d.bal) < 0.01 && d.txt.includes(d.balF), 'Statement closing balance equals the ledger balance');
  ok(d.cols.join('|')==='Date|Particulars|Voucher|Debit|Credit|Balance', 'Statement shows Date, Particulars, Voucher, Debit, Credit, Balance');
  ok(await page.evaluate(() => /Sales Account|HDFC Bank/.test(document.querySelector('.mx-contra').textContent)), 'Particulars name the other ledger, not just the narration');
  await press(page, '[data-stmt-range="custom"]'); await sleep(150);
  await change('#mxStmtFrom', '2026-08-01'); await change('#mxStmtTo', '2026-08-31');
  d = await page.evaluate(() => { const st = mxLedStmtData('sk_sundeb1'); const lines = mxLedLines('sk_sundeb1'); const prior = lines.filter(x => x.date < '2026-08-01'); return { inAug: st.rows.every(x => x.date.startsWith('2026-08')), n: st.rows.length, open: st.open, want: prior[prior.length - 1].run, bf: document.querySelector('.mx-bf').textContent }; });
  ok(d.inAug && d.n > 0 && Math.abs(d.open - d.want) < 0.01 && /brought forward/.test(d.bf), 'Custom range shows August only, with the balance brought forward');
  await press(page, '[data-mx-led="csv"]'); await sleep(100);
  d = await page.evaluate(() => { const f = window.__dl.slice(-1)[0]; const ls = f.text.split('\r\n'); const st = mxLedStmtData('sk_sundeb1'); return { name: f.name, rows: ls.length, want: st.rows.length + 3, last: ls[ls.length - 1], close: r2(Math.abs(st.closing)).toFixed(2) }; });
  ok(/Rahul Enterprises/.test(d.name) && d.rows===d.want && d.last.includes(d.close), 'Statement CSV has opening, every entry and the closing balance');
  await press(page, '[data-mx-led="print"]'); await sleep(100);
  ok(await page.evaluate(() => /Statement of account — Rahul Enterprises/.test(window.__printed.slice(-1)[0])), 'Print builds a statement of account');
  await page.evaluate(() => { ledgerOf('sk_sundeb1').mobile = '9876543210'; });
  await press(page, '[data-mx-led="wa"]'); await sleep(100);
  d = await page.evaluate(() => decodeURIComponent(window.__opened.slice(-1)[0] || ''));
  ok(/^https:\/\/wa\.me\/919876543210\?text=Dear Rahul Enterprises,/.test(d) && /receivable from you/.test(d) && /₹[\d,]+\.\d\d/.test(d), 'WhatsApp opens the party number with the balance');
  await press(page, '.mx-stmt-row'); await sleep(150);
  ok(await page.evaluate(() => vxOv && vxOv.tab==='peek' && !!document.getElementById('vxOverlay')), 'Clicking a statement line opens the voucher quick look');
  await go(() => vxClose());
  // month by month
  await press(page, '[data-mx-led-tab="month"]'); await sleep(150);
  d = await page.evaluate(() => ({ bars: document.querySelectorAll('.mx-led-chart rect').length, rows: document.querySelectorAll('[data-mx-led-month]').length, last: mxLedMonths('sk_sundeb1').slice(-1)[0].close, bal: ledgerBalance('sk_sundeb1') }));
  ok(d.bars > 1 && d.bars===d.rows && Math.abs(d.last - d.bal) < 0.01, `Month by month shows ${d.bars} months with a chart; the last closing equals the balance`);
  await press(page, '[data-mx-led-month="2026-07"]'); await sleep(150);
  ok(await page.evaluate(() => mxLed.tab==='stmt' && ledgerStmtRange==='custom' && mxLed.from==='2026-07-01' && mxLed.to==='2026-07-31'), 'Clicking a month opens that month\'s statement');
  // open bills
  await go(() => { window._selectedLedger = 'sk_sundcr1'; mxLed.tab = 'bills'; render(); });
  d = await page.evaluate(() => { const want = r2(vxOpenBills('sk_sundcr1').reduce((s, b) => s + b.open, 0)); return { want, wantF: fmt(want), txt: document.querySelector('.mx-ageing').textContent }; });
  ok(d.want > 0 && d.txt.includes(d.wantF) && /Over 90/.test(d.txt), `Open bills shows ageing buckets and ₹${d.want} open`);
  await press(page, '[data-mx-led="settle"]'); await sleep(200);
  d = await page.evaluate(() => ({ view, type: vform && vform.type, b: vform && vform.single.ledgerB, amt: vform && vform.single.amount }));
  ok(d.view==='voucher' && d.type==='Payment' && d.b==='sk_sundcr1' && Math.abs(d.amt - (await page.evaluate(() => r2(vxOpenBills('sk_sundcr1').reduce((s, b) => s + b.open, 0))))) < 0.01, 'Record payment opens a Payment to Om Traders for the open amount');
  await go(() => { vform = null; mxLed.tab = 'stmt'; ledgerStmtRange = 'all'; });

  // ================= POS =================
  await go(() => { state.items.find(i => i.id==='i_sk_widgetB').gstRate = 5; view = 'pos'; pos = null; render(); });
  ok(await page.$$eval('.mx-quick [data-pos-add-item]', e => e.length) > 0, 'POS shows top-seller quick keys');
  await press(page, '.mx-quick [data-pos-add-item="i_sk_widgetA"]'); await sleep(150);
  await go(() => { posAddItemToCart('i_sk_widgetB'); render(); });
  d = await page.evaluate(() => { const t = posCartTotals(); return { t, txt: document.getElementById('posTaxLine').textContent }; });
  ok(d.t.mixed && Math.abs(d.t.taxVal - (800 * 0.18 + 1500 * 0.05)) < 0.01 && /item rates/.test(d.txt), `Each item uses its own GST rate (tax ₹${d.t.taxVal})`);
  await page.fill('#mxPosDisc', '10'); await page.dispatchEvent('#mxPosDisc', 'input'); await sleep(100);
  await change('#mxPosDiscType', 'pct');
  await change('#mxPosRound', 'on'); await page.evaluate(() => { document.getElementById('mxPosRound').checked = true; document.getElementById('mxPosRound').dispatchEvent(new Event('change', { bubbles:true })); }); await sleep(200);
  d = await page.evaluate(() => posCartTotals());
  ok(Math.abs(d.billDisc - 230) < 0.01 && Math.abs(d.subtotal - 2070) < 0.01 && Number.isInteger(d.total) && d.round!==0, `10% bill discount and round off: ₹${d.total} (round ${d.round})`);
  ok(await page.evaluate(() => /Round off/.test(document.getElementById('mxPosRoundLine').textContent) && /Bill discount \(10%\)/.test(document.getElementById('mxPosBreak').textContent)), 'Bill shows the discount and round-off lines');
  // UPI QR
  await go(() => { currentCompany.invoiceSettings = Object.assign({}, currentCompany.invoiceSettings, { upiVpa:'demotrading@upi', upiPayeeName:'Demo Trading Co.' }); render(); });
  ok(await page.evaluate(() => !!document.querySelector('#mxPosQr .mx-upi svg') && document.querySelector('#mxPosQr summary').textContent.includes(fmt(posCartTotals().total))), 'UPI QR for the bill total shows when a UPI ID is set');
  // split payment
  await press(page, '[data-mx-pos="split"]'); await sleep(150);
  await page.evaluate(() => { const s = document.querySelector('[data-mx-tender-l="0"]'); s.value = 'l_bank'; s.dispatchEvent(new Event('change', { bubbles:true })); const a = document.querySelector('[data-mx-tender-a="0"]'); a.value = '1000'; a.dispatchEvent(new Event('input', { bubbles:true })); }); await sleep(150);
  d = await page.evaluate(() => ({ note: document.getElementById('mxSplitNote').textContent, qr: document.querySelector('#mxPosQr summary').textContent }));
  ok(/First tender takes/.test(d.note) && d.qr.includes('1,000.00'), 'Split payment shows what the first tender covers; the QR asks for the split part');
  const stockB0 = await page.evaluate(() => stockMovementForItem('i_sk_widgetB').reduce((s, m) => s + m.qty * m.dir, 0));
  const n0 = await page.evaluate(() => state.vouchers.length);
  await page.evaluate(() => { window.confirm = () => true; });
  await press(page, '#posCompleteSale'); await sleep(900);
  d = await page.evaluate(n0 => { const nv = state.vouchers.slice(n0); const s = nv.find(v => v.type==='Sales'), r = nv.find(v => v.type==='Receipt'); const ro = state.ledgers.find(l => l.name==='Round Off'); return { n: nv.length, sBal: s && s.entries.reduce((a, e) => a + (e.dr || 0) - (e.cr || 0), 0), rBal: r && r.entries.reduce((a, e) => a + (e.dr || 0) - (e.cr || 0), 0), ro: !!ro && s.entries.some(e => e.ledgerId===ro.id), drs: r && r.entries.filter(e => e.dr > 0).map(e => [e.ledgerId, e.dr]), total: s && s.entries[0].dr, pos: s && s.pos && r.pos, gst: s && s.items.map(i => i.gstRate).join(','), audit: (state.voucherAuditLog || []).some(a => a.voucherId===s.id && a.action==='create'), sid: s && s.id }; }, n0);
  ok(d.n===2 && Math.abs(d.sBal) < 0.005 && Math.abs(d.rBal) < 0.005, 'Sale and receipt saved, both balanced');
  ok(d.ro, 'Round-off goes to a Round Off ledger');
  ok(d.drs.length===2 && d.drs.some(x => x[0]==='l_bank' && x[1]===1000) && d.drs.some(x => x[0]==='l_cash' && Math.abs(x[1] - (d.total - 1000)) < 0.01), 'Split payment: ₹1,000 by bank, the rest in cash');
  ok(d.pos && d.gst==='18,5' && d.audit, 'POS vouchers are tagged, keep item GST rates and are in the audit trail');
  ok(await page.evaluate(id => /INVOICE|Invoice/.test(window.__printed.slice(-1)[0] || '') , d.sid), 'Invoice printed after the sale');
  // stock went out
  ok(await page.evaluate(() => stockMovementForItem('i_sk_widgetB').reduce((s, m) => s + m.qty * m.dir, 0)) === stockB0 - 1, 'Sale takes Widget B out of stock');
  // return mode with F7
  await page.keyboard.press('F7'); await sleep(200);
  ok(await page.evaluate(() => pos.returnMode && /Complete Return/.test(document.getElementById('posCompleteSale').textContent)), 'F7 switches on return mode');
  await go(() => { posAddItemToCart('i_sk_widgetB'); mxStore().pos.roundOff = false; render(); });
  const n1 = await page.evaluate(() => state.vouchers.length);
  await press(page, '#posCompleteSale'); await sleep(900);
  d = await page.evaluate(n1 => { const nv = state.vouchers.slice(n1); const cn = nv.find(v => v.type==='Credit Note'), py = nv.find(v => v.type==='Payment'); return { cn: !!cn, py: !!py, bal: cn && Math.abs(cn.entries.reduce((a, e) => a + (e.dr || 0) - (e.cr || 0), 0)) < 0.005, salesDr: cn && cn.entries.some(e => e.ledgerId===ensureDefaultSalesLedger() && e.dr > 0), refund: py && py.entries.find(e => e.ledgerId==='l_cash').cr, total: cn && cn.entries.find(e => e.cr > 0).cr }; }, n1);
  ok(d.cn && d.bal && d.salesDr, 'Return posts a balanced Credit Note reversing the sale');
  ok(d.py && Math.abs(d.refund - d.total) < 0.01, `Refund of ₹${d.total} paid out of cash`);
  ok(await page.evaluate(() => stockMovementForItem('i_sk_widgetB').reduce((s, m) => s + m.qty * m.dir, 0)) === stockB0, 'Return brings Widget B back into stock');
  // odd-paisa CGST/SGST split always adds back
  d = await page.evaluate(() => { const keep = pos; pos = Object.assign(newPosCart(), { supply:'intra' }); const e = []; rbPosTaxEntries(e, 10.01); pos = keep; return r2(e.reduce((s, x) => s + x.cr, 0)); });
  ok(d===10.01, 'CGST + SGST halves add back to the exact tax (no lost paisa)');
  // day summary with F8
  await page.keyboard.press('F8'); await sleep(200);
  d = await page.evaluate(() => ({ tab: vxOv && vxOv.tab, day: mxPosDay(vxToday()), txt: document.getElementById('vxOverlay').textContent }));
  ok(d.tab==='posday' && d.day.bills===1 && d.day.returns===1, 'F8 opens today\'s summary: 1 bill, 1 return');
  ok(Math.abs(d.day.collected - (d.day.gross - d.day.retAmt)) < 0.01 && /HDFC Bank/.test(d.txt) && /Cash-in-Hand/.test(d.txt), 'Summary splits money taken by cash and bank and it adds up');
  await press(page, '[data-mx-pos="dayPrint"]'); await sleep(100);
  ok(await page.evaluate(() => /POS day-end report/.test(window.__printed.slice(-1)[0])), 'Day-end report prints');
  await go(() => vxClose());

  // ================= CALENDAR =================
  const today = await page.evaluate(() => vxToday());
  await go(t => { view = 'calendar'; calViewMode = 'month'; calState.year = +t.slice(0, 4); calState.month = +t.slice(5, 7) - 1; calState.selected = t; render(); }, today);
  ok(await page.$('[data-cal-view="year"]') && await page.$('[data-mx-cal="new"]') && await page.$('[data-mx-cal="amt"]'), 'Calendar has Year view, + Event and ₹ Amounts');
  ok(await page.evaluate(() => /Cash forecast — next 30 days/.test(document.querySelector('.mx-forecast').textContent)), 'Calendar shows a 30-day cash forecast');
  const f0 = await page.evaluate(() => mxForecast());
  await press(page, '[data-mx-cal="newOnDay"]'); await sleep(150);
  await page.fill('#mxEvTitle', 'Pay electricity deposit');
  await page.fill('#mxEvAmt', '15000');
  await page.selectOption('#mxEvRepeat', 'monthly');
  await press(page, '[data-vx-ov="mxEvSave"]'); await sleep(400);
  d = await page.evaluate(() => ({ ev: mxStore().cal.events.find(e => e.title==='Pay electricity deposit'), saved: JSON.stringify((__fsStore.companies || {}).co_skdemo || {}).includes('Pay electricity deposit') }));
  ok(d.ev && d.ev.repeat==='monthly' && d.ev.amount===15000 && d.ev.flow==='out', 'New monthly event saved with its amount');
  ok(d.saved, 'Event is written to the company record');
  d = await page.evaluate(t => { const next = mxAddMonths(t, 1), ev = calendarEventsForRange(next, next).filter(e => e.type==='myEvent'); return { n: ev.length, row: !!document.querySelector('.mx-cal-row'), f: mxForecast() }; }, today);
  ok(d.n===1 && d.row, 'Repeating event shows next month too, and in today\'s list');
  ok(Math.abs((f0.outflow + 15000) - d.f.outflow) < 0.01 && Math.abs(d.f.end - (d.f.start + d.f.inflow - d.f.outflow)) < 0.01, 'Forecast takes the event\'s ₹15,000 out and adds up');
  // done tick
  const evId = await page.evaluate(() => mxStore().cal.events.find(e => e.title==='Pay electricity deposit').id);
  await press(page, `[data-mx-cal-done="${evId}|${today}"]`); await sleep(300);
  d = await page.evaluate(([id, t]) => ({ done: mxStore().cal.events.find(e => e.id===id).done.includes(t), cls: !!document.querySelector('.mx-cal-row.is-done'), out: mxForecast().outflow }), [evId, today]);
  ok(d.done && d.cls && Math.abs(d.out - f0.outflow) < 0.01, 'Ticking done strikes it through and drops it from the forecast');
  // edit and delete
  await press(page, `[data-mx-cal-edit="${evId}"]`); await sleep(150);
  await page.fill('#mxEvTitle', 'Pay electricity deposit (MSEB)');
  await press(page, '[data-vx-ov="mxEvSave"]'); await sleep(300);
  ok(await page.evaluate(id => mxStore().cal.events.find(e => e.id===id).title==='Pay electricity deposit (MSEB)', evId), 'Editing an event keeps it and changes the title');
  // holiday
  await press(page, '[data-mx-cal="new"]'); await sleep(150);
  await press(page, '[data-mx-calev-kind="holiday"]'); await sleep(100);
  await page.fill('#mxEvTitle', 'Christmas'); await page.fill('#mxEvDate', '2026-12-25');
  await press(page, '#mxEvYearly'); await press(page, '[data-vx-ov="mxEvSave"]'); await sleep(300);
  d = await page.evaluate(() => ({ cell: (document.querySelector('[data-cal-day="2026-12-25"] .mx-hol') || {}).textContent, next: mxHoliday('2027-12-25'), nat: mxHoliday('2027-01-26') }));
  ok(d.cell==='Christmas' && d.next==='Christmas' && d.nat==='Republic Day', 'Holidays show on the calendar (yearly ones repeat; national days built in)');
  ok(await page.evaluate(() => calState.selected==='2026-12-25'), 'After saving, the calendar jumps to the new item\'s date');
  await press(page, '[data-mx-cal="new"]'); await sleep(150); await press(page, '[data-mx-calev-kind="holiday"]'); await sleep(100);
  await page.fill('#mxEvTitle', 'Founders day'); await page.fill('#mxEvDate', '2027-03-15'); await press(page, '[data-vx-ov="mxEvSave"]'); await sleep(300);
  ok(await page.evaluate(() => (document.querySelector('[data-cal-day="2027-03-15"] .mx-hol') || {}).textContent==='Founders day'), 'An item in another month and year: the calendar shows that month');
  await go(t => { calState.selected = t; calState.year = +t.slice(0, 4); calState.month = +t.slice(5, 7) - 1; render(); }, today);
  await press(page, `[data-mx-cal-edit="${evId}"]`); await sleep(150);
  await press(page, '[data-vx-ov="mxEvDel"]'); await sleep(300);
  ok(await page.evaluate(id => !mxStore().cal.events.some(e => e.id===id), evId), 'Deleting an event removes it and its repeats');
  // day amounts in a busy month
  await go(() => { calState.year = 2026; calState.month = 8; calState.selected = '2026-09-10'; render(); });
  d = await page.evaluate(() => ({ cells: document.querySelectorAll('.mx-cal-amt').length, want: Object.keys(mxCalCash(2026, 8)).length, head: document.querySelector('.panel-head h2').textContent }));
  ok(d.cells > 0 && d.cells===d.want, `${d.cells} days show money in/out`);
  await press(page, '[data-mx-cal="amt"]'); await sleep(150);
  ok(await page.evaluate(() => document.querySelectorAll('.mx-cal-amt').length) === 0, '₹ Amounts toggle hides them');
  await press(page, '[data-mx-cal="amt"]'); await sleep(150);
  // year view
  await press(page, '[data-cal-view="year"]'); await sleep(200);
  d = await page.evaluate(() => ({ months: document.querySelectorAll('.mx-ym').length, busy: document.querySelectorAll('.mx-yd.l1,.mx-yd.l2,.mx-yd.l3').length, panel: !!document.querySelector('[data-mx-cal="voucher"]') }));
  ok(d.months===12 && d.busy > 50 && !d.panel, 'Year view shows 12 months shaded by activity');
  await press(page, '#calNext'); await sleep(200);
  ok(await page.evaluate(() => calState.year===2027 && calViewMode==='year'), 'Next in year view moves a whole year');
  await press(page, '#calPrev'); await sleep(200);
  await press(page, '[data-mx-cal-go="2026-08-14"]'); await sleep(200);
  ok(await page.evaluate(() => calViewMode==='month' && calState.month===7 && calState.selected==='2026-08-14'), 'Clicking a day in year view opens that day in month view');
  // + Voucher on the selected day
  await press(page, '[data-mx-cal="voucher"]'); await sleep(200);
  ok(await page.evaluate(() => view==='voucher' && vform.date==='2026-08-14'), '+ Voucher starts a voucher on the selected day');
  await go(() => { vform = null; view = 'calendar'; render(); });

  // ================= shared =================
  d = await page.evaluate(() => { const bad = []; const walk = (o, p) => { if(o===undefined) bad.push(p); else if(o && typeof o==='object') Object.keys(o).forEach(k => walk(o[k], p + '.' + k)); }; walk(state.modx, 'modx'); return bad; });
  ok(!d.length, 'Saved calendar/POS settings contain nothing Firestore would reject');
  ok(await page.evaluate(() => state.vouchers.every(v => Math.abs(v.entries.reduce((s, e) => s + (Number(e.dr) || 0) - (Number(e.cr) || 0), 0)) < 0.005)), 'Every voucher in the books is still balanced');
  // read-only users can look but not save events
  d = await page.evaluate(() => { const keep = isReadOnlyMode; isReadOnlyMode = () => true; vxOpen('calev', { date:'2026-12-22' }); const dis = document.querySelector('[data-vx-ov="mxEvSave"]').disabled; vxClose(); isReadOnlyMode = keep; return dis; });
  ok(d, 'Read-only users cannot add events');

  const errs = clean(errors);
  ok(!errs.length, 'No page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(`modules upgrade: ${pass} passed, ${fail} failed`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})();
