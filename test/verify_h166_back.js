// The Back button: every screen and every report is a step of its own, whichever button opened it.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.env.RB_FILE || process.argv[2]), { page, eq } = k, wait = ms => page.waitForTimeout(ms);
  const press = async sel => { await page.locator(sel).first().click(); await wait(150); };
  const back = async () => { await page.goBack(); await wait(200); }, on = async () => { await page.goForward(); await wait(200); };
  const at = () => [view, view === 'reports' ? reportsSelected : null, location.hash, main().querySelector('h1,h2')?.textContent.trim() || ''].slice(0, 3);
  await page.evaluate(async () => { await fresh(); view = 'dashboard'; reportsSelected = null; render(); }); await wait(150);

  await press('#appSidebar [data-tab="reports"]');
  await press('[data-open-report="trialBalance"]'); await eq('a report opens from the list', ['reports', 'trialBalance', '#/reports/trialBalance'], at);
  await back(); await eq('Back leads to the list', ['reports', null, '#/reports'], at);
  await on(); await eq('Forward leads to the report again', ['reports', 'trialBalance', '#/reports/trialBalance'], at);
  await press('#reportsBackBtn'); await press('[data-open-report="balanceSheet"]');
  await back(); await back(); await eq('two steps back: the first report', ['reports', 'trialBalance', '#/reports/trialBalance'], at);

  await page.evaluate(() => openPinnedReport('trialBalance')); await wait(100); await page.evaluate(() => openPinnedReport('balanceSheet')); await wait(100);
  await eq('straight from one report to another', ['reports', 'balanceSheet', '#/reports/balanceSheet'], at);
  await back(); await eq('Back leads to the report before', ['reports', 'trialBalance', '#/reports/trialBalance'], at);
  await eq('and draws it', true, () => /Trial Balance/i.test(main().innerText));
  await press('#appSidebar [data-tab="daybook"]'); await press('#appSidebar [data-side-control]'); await press('#appSidebar [data-tab="reports"]');
  await back(); await eq('from the list back to Accounting control', ['reports', 'accountingControl', '#/reports/accountingControl'], at);
  await eq('marked in the menu', true, () => document.querySelector('[data-side-control]').classList.contains('active'));
  await back(); await eq('then the Day Book', ['daybook', null, '#/daybook'], at);

  await page.evaluate(() => openPinnedReport('trialBalance')); await wait(100);
  await page.evaluate(() => { view = 'voucher'; render(); }); await wait(120); await eq('a screen that only draws itself is a step too', ['voucher', null, '#/voucher'], at);
  await back(); await eq('Back leads from there to the report', ['reports', 'trialBalance', '#/reports/trialBalance'], at);

  await eq('drawing again, or the same place twice, adds no step', 0, async () => { const n = history.length; render(); await new Promise(r => setTimeout(r, 80)); pushHistory(); openPinnedReport('trialBalance'); await new Promise(r => setTimeout(r, 80)); return history.length - n; });
  await page.evaluate(() => goToTab('daybook')); await wait(80); await page.evaluate(() => { modal = 'help'; render(); }); await wait(80);
  await back(); await eq('Back closes a window first and stays', [null, 'daybook'], () => [modal, view]); await back(); await eq('and then goes back', ['reports', 'trialBalance', '#/reports/trialBalance'], at);

  await page.evaluate(() => goToTab('daybook')); await wait(80); await page.evaluate(() => { location.hash = '#/reports/balanceSheet'; }); await wait(250);
  await eq('a typed address opens its report', ['reports', 'balanceSheet', '#/reports/balanceSheet'], at); await back(); await eq('one step back from it', ['daybook', null, '#/daybook'], at);
  await page.evaluate(() => abRunAction({}, { act: 'report', arg: 'trialBalance' })); await wait(120); await eq('a report opened by the assistant', ['reports', 'trialBalance', '#/reports/trialBalance'], at);
  await back(); await eq('is one step', ['daybook', null, '#/daybook'], at);

  await eq('a report that is locked by now stays locked', [true, false], async () => {
    openPinnedReport('accountingControl'); await new Promise(r => setTimeout(r, 80)); goToTab('daybook'); await new Promise(r => setTimeout(r, 80));
    const keep = isReportGated; isReportGated = id => id === 'accountingControl' || keep(id); history.back(); await new Promise(r => setTimeout(r, 250));
    const r = [view === 'reports', !!document.querySelector('.acx-tabs')]; isReportGated = keep; return r;
  });
  await eq('Back to the list returns to the card that was pressed', [true, true, true], async () => {
    const z = ms => new Promise(r => setTimeout(r, ms)); goToTab('daybook'); await z(80); goToTab('reports'); await z(80); scrollTo(0, 700); await z(120); const y = scrollY;
    const c = [...document.querySelectorAll('#mainContent [data-open-report]')].find(b => { const r = b.getBoundingClientRect(); return r.top > 150 && r.bottom < innerHeight - 80 && b.dataset.openReport !== 'consolidated' && !isReportGated(b.dataset.openReport); }), id = c.dataset.openReport, top = c.getBoundingClientRect().top;
    c.click(); await z(200); const opened = reportsSelected === id; history.back(); await z(250);
    return [y > 300, opened, Math.abs(document.querySelector(`#mainContent [data-open-report="${id}"]`).getBoundingClientRect().top - top) < 3];
  });
  await eq('Back never gets stuck', true, async () => { let seen = 0; for (let i = 0; i < 12; i++) { const a = location.hash; history.back(); await new Promise(r => setTimeout(r, 120)); if (location.hash !== a) seen++; if (screen !== 'app') break; } return seen >= 4; });
  await k.done();
})().catch(e => { console.error(e); process.exit(1); });
