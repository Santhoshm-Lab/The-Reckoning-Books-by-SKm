// h34 — Pro-only features: ROC, Spend Control, non-core Reports groups, Dashboard AI tools. Free users keep the core.
const { open, press } = require('./harness'); const fs = require('fs');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h33.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out34';
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const SEED = {
  users: {
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', role:'user', plan:'free' },
    p1: { id:'p1', name:'Pro Person', username:'pro', role:'support', plan:'paid', planExpiry:'2027-06-01', subscription:{ source:'razorpay', status:'active', plan:'yearly' } },
    ad: { id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'lifetime' },
  },
  companies: {
    c1: { id:'c1', name:'Ravi Traders', ownerId:'u1', groupId:null },
    c2: { id:'c2', name:'Ravi Exports', ownerId:'u1', groupId:null },
    cp: { id:'cp', name:'Pro Co', ownerId:'p1', groupId:'p1' },
    ca: { id:'ca', name:'Admin Co', ownerId:'ad', groupId:null },
  },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:2999, days:365 } }, payLinks:{ monthly:'https://rzp.io/rzp/m', yearly:'https://rzp.io/rzp/y' } },
    featureFlags: { inventoryRequiresPaid:true, gstRequiresPaid:true, reconcileRequiresPaid:true, assetsRequiresPaid:true, partiesRequiresPaid:true, ordersRequiresPaid:true, payrollRequiresPaid:true, posRequiresPaid:true, importRequiresPaid:true } },
};
async function boot(file, opts) {
  const h = await open(file, opts);
  await h.page.evaluate((seed) => { for (const [k, v] of Object.entries(JSON.parse(seed))) __fsStore[k] = v; window.__subToday = '2026-12-01'; try { localStorage.clear(); } catch (e) {} }, JSON.stringify(SEED));
  return h;
}
const enter = (page, uid, cid, extra) => page.evaluate(async ({ uid, cid, extra }) => {
  // the saved user gets the same extras: the app keeps the signed-in user in step with the saved one, a moment later on a busy computer
  const base = (window.__baseUsers = window.__baseUsers || {}); base[uid] = base[uid] || JSON.stringify(__fsStore.users[uid]);
  const d = { ...JSON.parse(base[uid]), ...(extra || {}) }; __fsStore.users[uid] = JSON.parse(JSON.stringify(d));
  currentUser = { ...d, isAdmin: d.role === 'admin' || d.role === 'support' };
  subUi = null; try { subRender(); } catch (e) {} modal = null;
  await loadFeatureFlags(); await subEnsureProfile(true);
  await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies[cid])));
  document.querySelectorAll('button').forEach(b => { if (/^Skip tour$/.test(b.textContent.trim())) b.click(); });
}, { uid, cid, extra });
const go = (page, tabId) => page.evaluate((t) => { reportsSelected = null; modal = null; view = t; render(); }, tabId);
const openRpt = (page, id) => page.evaluate((id) => { view = 'reports'; reportsSelected = id; modal = null; render(); }, id);
const proOpen = page => page.evaluate(() => !!document.querySelector('#subRoot .sub-card'));
const closePro = page => page.evaluate(() => { subUi = null; subRender(); });
const wait = (p, ms) => p.waitForTimeout(ms || 300);
const CORE = ['trialBalance','incomeStatement','balanceSheet','cashFlow','cashFlowForecast'];

(async () => {
  // ---------- before ----------
  {
    const { browser, page } = await boot(BEFORE);
    await enter(page, 'u1', 'c1'); await go(page, 'reports'); await wait(page, 500);
    await page.screenshot({ path: `${OUT}/before_1_reports_free_user.png`, fullPage: false });
    await go(page, 'dashboard'); await wait(page);
    await page.evaluate(() => document.getElementById('openMigrateBtn')?.scrollIntoView({ block:'center' })); await wait(page);
    await page.screenshot({ path: `${OUT}/before_2_dashboard_tools.png` });
    await browser.close();
  }
  const { browser, page, errors } = await boot(AFTER);
  // ---------- free user ----------
  await enter(page, 'u1', 'c1'); await wait(page, 400);
  const flags = await page.evaluate(() => featureFlags);
  ok(['rocRequiresPaid','spendRequiresPaid','rptAnalysisRequiresPaid','rptAiRequiresPaid','rptMgmtRequiresPaid','rptMultiRequiresPaid','rptComplianceRequiresPaid','dashAiRequiresPaid'].every(f => flags[f] === true), 'new Pro switches are ON by default (no admin action needed)');
  ok(flags.posRequiresPaid === true, 'fix: the existing POS switch is now read back after a reload');
  ok(await page.evaluate(() => isTabGated('roc') && isTabGated('spend')), 'ROC Compliance and Spend Control are locked for a free user');
  ok(await page.evaluate(() => ['dashboard','voucher','daybook','calendar','ledgers','coa','reports'].every(t => !isTabGated(t))), 'Dashboard, Voucher, Day Book, Calendar, Ledgers, Accounts and Reports stay free');
  ok(await page.evaluate(() => ['inventory','gst','reconcile','assets','parties','orders','payroll','pos'].every(t => isTabGated(t))), 'existing locks unchanged (Inventory, GST, Reconcile, Assets, Parties, Orders, Payroll, POS)');
  await go(page, 'roc'); await wait(page);
  ok(/ROC Compliance is a Paid-plan feature/.test(await page.textContent('#mainContent')) && !!await page.$('#mainContent [data-sub-open]'), 'ROC screen shows the lock with ★ Upgrade to Pro');
  await go(page, 'spend'); await wait(page);
  ok(/Spend Control is a Paid-plan feature/.test(await page.textContent('#mainContent')), 'Spend Control screen locked');
  // reports
  await go(page, 'reports'); await wait(page, 400);
  const land = await page.evaluate(() => ({ unlock: document.querySelectorAll('.pro-unlock').length, chips: [...document.querySelectorAll('.section-title')].filter(e => e.querySelector('.pro-lock')).map(e => e.textContent.replace('★ Pro','').trim()), total: REPORT_CARDS.length, core: REPORT_CARDS.filter(c => c.group === 'Core Financial Statements').map(c => c.id) }));
  ok(JSON.stringify(land.core) === JSON.stringify(CORE), 'free group = Trial Balance, Income Statement, Balance Sheet, Cash Flow Statement, Cash Flow Forecast');
  ok(land.unlock === land.total - CORE.length, `every other report card says "Unlock with Pro" (${land.unlock})`);
  ok(['Analysis & Insights','AI & Predictive Insights','Management Reports','Multi-Company','Compliance & Data Quality'].every(g => land.chips.includes(g)), 'the five Pro groups carry a ★ Pro chip');
  await page.screenshot({ path: `${OUT}/after_1_reports_free_user.png` });
  for (const id of CORE) { await openRpt(page, id); ok(!/part of Pro/.test(await page.textContent('#mainContent')), `free report opens: ${id}`); }
  await press(page, '[data-sub-open]').catch(() => {}); await closePro(page);
  for (const id of ['insightsStudio','eclProvision','budgetVsActual','auditTrail','securityCentre','agentsHub']) {
    await openRpt(page, id); ok(/part of Pro/.test(await page.textContent('#mainContent')) && /is a Paid-plan feature/.test(await page.textContent('#mainContent')), `Pro report locked: ${id}`);
  }
  await openRpt(page, 'insightsStudio'); await wait(page);
  await page.screenshot({ path: `${OUT}/after_2_locked_report.png` });
  await press(page, '#mainContent [data-sub-open]'); await wait(page);
  ok(await proOpen(page), 'Upgrade button on a locked report opens the Pro window');
  await closePro(page);
  await press(page, '#reportsBackBtn'); await wait(page);
  ok(await page.evaluate(() => reportsSelected === null), '"← All reports" goes back');
  await page.evaluate(() => { document.querySelector('[data-open-report="consolidated"]').click(); }); await wait(page, 400);
  ok(await proOpen(page) && await page.evaluate(() => screen === 'app' && modal !== 'consolidation'), 'Consolidated Financials card → Pro window, stays in the company');
  await closePro(page);
  await press(page, '#exportPptxBtn'); await wait(page);
  ok(await proOpen(page), 'Presentation (PowerPoint) → Pro window');
  await closePro(page);
  // dashboard AI tools
  await go(page, 'dashboard'); await wait(page, 400);
  for (const [id, mdl] of [['openMigrateBtn','migrate'],['openAutomationFeedBtn','automationFeed'],['openCloseChecklistBtn','closeChecklist'],['openMonthlyNarrativeBtn','monthlyNarrative'],['openDashboardPersonalizeBtn','dashboardPersonalize']]) {
    ok(/★ Pro/.test(await page.textContent('#' + id)), `${id} shows ★ Pro`);
    await press(page, '#' + id); await wait(page);
    ok(await proOpen(page) && await page.evaluate(() => modal === null), `${id} → Pro window, tool does not open`);
    await closePro(page);
  }
  await page.evaluate(() => document.getElementById('openMigrateBtn').scrollIntoView({ block:'center' })); await wait(page);
  await page.screenshot({ path: `${OUT}/after_3_dashboard_tools.png` });
  await page.evaluate(() => { modal = 'closeChecklist'; render(); }); await wait(page);
  ok(await page.evaluate(() => modal === null) && await proOpen(page), 'any other route into Month-End Close (e.g. Calendar) is stopped too');
  await closePro(page);
  ok(await page.evaluate(() => !/★ Pro/.test(document.getElementById('openImportBtn').textContent) && !/★ Pro/.test(document.getElementById('openWhatsNewBtn').textContent)), 'other Quick Actions untouched');
  // subscriptions switched off → message instead of the window
  await page.evaluate(() => { subSettings.enabled = false; document.getElementById('openMigrateBtn').click(); }); await wait(page);
  ok(!await proOpen(page) && /Pro feature — ask the administrator/.test(await page.textContent('body')), 'subscriptions off: explains to ask the administrator');
  await page.evaluate(() => { subSettings.enabled = true; });
  // per-user override
  await enter(page, 'u1', 'c1', { featureOverrides:{ rptAi:true, dashAi:true } }); await wait(page);
  await openRpt(page, 'eclProvision');
  ok(!/part of Pro/.test(await page.textContent('#mainContent')), 'Feature Override grants one group (AI & Predictive Insights)…');
  await openRpt(page, 'insightsStudio');
  ok(/part of Pro/.test(await page.textContent('#mainContent')), '…while other groups stay locked');
  await go(page, 'dashboard'); await press(page, '#openMigrateBtn'); await wait(page);
  ok(await page.evaluate(() => modal === 'migrate') && !await proOpen(page), 'Dashboard AI override opens Migration Assistant');
  await page.evaluate(() => { modal = null; render(); });
  // gateway multi-company quick actions
  await enter(page, 'u1', 'c1');
  await page.evaluate(async () => { await switchToCompanyGateway(); }); await wait(page, 500);
  if (await page.$('#openConsolidationBtn')) { await press(page, '#openConsolidationBtn'); await wait(page); ok(await proOpen(page) && await page.evaluate(() => modal !== 'consolidation'), 'Gateway Consolidation → Pro window'); await closePro(page); }
  else ok(await page.evaluate(() => isFeatureGated('rptMulti')), 'Multi-Company gated (Gateway button not shown here)');

  // ---------- Pro subscriber (Support) and Administrator ----------
  for (const [uid, cid, who] of [['p1','cp','Pro subscriber'],['ad','ca','Administrator']]) {
    await enter(page, uid, cid); await wait(page);
    ok(await page.evaluate(() => !isTabGated('roc') && !isTabGated('spend') && PRO_FLAGS.every(f => !isFeatureGated(f.key))), `${who}: nothing locked`);
    await openRpt(page, 'insightsStudio');
    ok(!/part of Pro/.test(await page.textContent('#mainContent')), `${who}: Pro reports open`);
    await go(page, 'dashboard'); await press(page, '#openCloseChecklistBtn'); await wait(page);
    ok(await page.evaluate(() => modal === 'closeChecklist') && !await proOpen(page) && !/★ Pro/.test(await page.textContent('#openCloseChecklistBtn')), `${who}: Month-End Close opens, no Pro tags`);
    await page.evaluate(() => { modal = null; render(); });
  }
  // ---------- Admin Panel → Settings ----------
  await page.evaluate(async () => { await switchToCompanyGateway(); }); await wait(page, 400);
  await page.evaluate(async () => { await uxOpenAdmin('settings'); }); await wait(page, 600);
  const boxes = await page.evaluate(() => PRO_FLAGS.map(f => { const el = document.getElementById('proFlag_' + f.key); return el && el.checked; }));
  ok(boxes.length === 12 && boxes.every(Boolean), 'Admin Settings: 12 Pro switches (8 + Compliance OS, Financial OS, AI CFO, Firm Mode), all ticked');
  ok(!!await page.$('#flagInventory') && !!await page.$('#flagPOS'), 'existing switches still there');
  await page.evaluate(() => document.getElementById('proFlag_rptAnalysis').scrollIntoView({ block:'center' })); await wait(page);
  await page.screenshot({ path: `${OUT}/after_4_admin_settings.png` });
  await page.uncheck('#proFlag_rptAnalysis'); await press(page, '#saveFeatureFlagsBtn'); await wait(page, 600);
  const ff = await page.evaluate(() => __fsStore.settings.featureFlags);
  ok(ff.rptAnalysisRequiresPaid === false && ff.rptAiRequiresPaid === true && ff.inventoryRequiresPaid === true && ff.posRequiresPaid === true, 'saving keeps every other switch; Analysis & Insights now free');
  const fa = await page.evaluate(() => Object.values(OVERRIDABLE_FEATURE_LABELS));
  ok(['ROC Compliance','Spend Control','Reports: Analysis & Insights','Reports: AI & Predictive Insights','Reports: Management Reports','Reports: Multi-Company','Reports: Compliance & Data Quality','Dashboard AI tools','Inventory Control','Import Accounting Data'].every(l => fa.includes(l)), 'per-user Feature Access lists the new features alongside the old');
  await enter(page, 'u1', 'c1'); await openRpt(page, 'ratios');
  ok(!/part of Pro/.test(await page.textContent('#mainContent')), 'after the admin turns it off, the free user can open Analysis & Insights');
  await openRpt(page, 'eclProvision');
  ok(/part of Pro/.test(await page.textContent('#mainContent')), 'other groups still locked');
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  // phone
  {
    const h = await boot(AFTER, { viewport: { width: 390, height: 844 } });
    await enter(h.page, 'u1', 'c1'); await go(h.page, 'reports'); await wait(h.page, 400);
    await h.page.evaluate(() => [...document.querySelectorAll('.section-title')].find(e => /Analysis/.test(e.textContent))?.scrollIntoView({ block:'start' })); await wait(h.page);
    ok(await h.page.evaluate(() => document.documentElement.scrollWidth) <= 390, 'phone: no sideways scroll');
    await h.page.screenshot({ path: `${OUT}/after_5_phone_reports.png` });
    await h.browser.close();
  }
  console.log(`h34 Pro feature locks: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
