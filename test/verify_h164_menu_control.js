// Accounting control in the side menu: always in view, one press away, with the access and the plan of its report.
const { kit } = require('./h145-kit');
(async () => {
  const k = await kit(process.env.RB_FILE || process.argv[2]), { page, eq } = k, wait = ms => page.waitForTimeout(ms);
  await page.evaluate(async () => {
    await fresh(); view = 'dashboard'; render();
    window.SC = () => document.querySelector('#appSidebar [data-side-control]');
    window.ON = () => [...document.querySelectorAll('#appSidebar .navtab.active')].map(b => b.dataset.sideControl !== undefined ? 'control' : b.dataset.tab);
    window.HERE = () => [view, reportsSelected];
  });
  const press = async sel => { await page.locator(sel).first().click(); await wait(60); };

  await eq('it stands right under the Dashboard', ['ai', 'dashboard', 'control'], () => [...document.querySelectorAll('#appSidebar .navtab')].slice(0, 3).map(b => b.dataset.sideControl !== undefined ? 'control' : b.dataset.tab));
  await eq('in view while "All modules" is closed', [true, true], () => [document.getElementById('sideAll').hidden, SC().getBoundingClientRect().height > 20]);
  await press('#appSidebar [data-side-control]');
  await eq('one press opens it', ['reports', 'accountingControl'], () => HERE());
  await eq('it is the only marked entry, not Reports', ['control'], () => ON());
  await eq('its screen is there', true, () => !!document.querySelector('.acx-tabs'));
  await press('.acx-tabs [data-a="close"]');
  await eq('still marked on another part of the screen', ['control'], () => ON());
  await press('#appSidebar [data-tab="reports"]');
  await eq('Reports in the menu leads from there to the list of reports', ['reports', null, ['reports']], () => [...HERE(), [...new Set(ON())]]);
  await eq('the card in Reports is still there', true, () => REPORT_CARDS.some(c => c.id === 'accountingControl') && /Accounting control centre/.test(main().innerText));
  await press('#appSidebar [data-tab="daybook"]'); await press('#appSidebar [data-side-control]'); await page.goBack(); await wait(200);
  await eq('Back leads to the screen before', 'daybook', () => view);
  await press('#appSidebar [data-side-control]'); await press('#appSidebar [data-tab="daybook"]'); await page.goBack(); await wait(200);
  await eq('Back from another screen leads to it again', ['reports', 'accountingControl'], () => HERE());

  await eq('the menu search finds it', [true, false], async () => { sidebarFilterQuery = 'accounting c'; render(); const r = [!!SC(), !!document.querySelector('.sidebar-filter-empty')]; return r; });
  await eq('another search leaves it out', false, () => { sidebarFilterQuery = 'pay'; render(); return !!SC(); });
  await eq('no key, list or access name was added', [false, false, false], () => { sidebarFilterQuery = ''; render(); return [SIDEBAR_MODULE_ORDER.includes('control'), MODULE_ACCESS_LIST.some(m => m.id === 'control'), 'control' in GATED_TABS]; });
  await eq('a personal menu stays as it is', true, () => { const a = JSON.stringify(ensureSidebarLayout()); return !/control/.test(a) && !localStorage.getItem(sidebarLayoutKey()); });

  await eq('hidden for a person without Reports, seen by one with Reports', [false, true], () => {
    const keep = memberModuleAccess, r = []; for (const a of ['hidden', 'view']) { memberModuleAccess = id => id === 'reports' ? a : keep(id); render(); r.push(!!SC()); } memberModuleAccess = keep; render(); return r;
  });
  await eq('a plan without it shows the lock, and the screen stays closed', [true, true, false], () => {
    const keep = isReportGated; isReportGated = id => id === 'accountingControl' || keep(id); view = 'dashboard'; reportsSelected = null; render(); const lock = SC().textContent.includes('🔒'); SC().click(); const r = [lock, HERE()[1] === 'accountingControl', !!document.querySelector('.acx-tabs')]; isReportGated = keep; view = 'dashboard'; render(); return r;
  });
  for (const [l, w] of [['ta', 'கணக்குக் கட்டுப்பாடு'], ['hi', 'लेखा नियंत्रण']]) { await page.evaluate(l => rbSetLang(l), l); await wait(400); await eq('name in ' + l, w, () => SC().querySelector('.navtab-label').textContent.trim()); }
  for (const [l, w] of [['ar', 'التحكم المحاسبي'], ['ru', 'Контроль учёта']]) {
    await page.evaluate(async l => { rbSetLang('en'); window.__cl = rbCoLangWanted; rbCoLangWanted = () => l; rbLang = l; if (typeof __rbWant === 'function') await __rbWant('words'); rbTrMap = null; rbTrStart(); render(); }, l); await wait(400);
    await eq('name in ' + l, w, () => SC().querySelector('.navtab-label').textContent.trim()); await page.evaluate(() => { rbCoLangWanted = window.__cl; });
  }
  await page.evaluate(() => { rbLang = 'en'; rbSetLang('en'); view = 'dashboard'; render(); });

  await page.setViewportSize({ width: 820, height: 1100 }); await page.evaluate(() => render()); await wait(100);
  await eq('tablet: an icon in the narrow menu, with its name as a hint', [true, 'Accounting control'], () => [SC().querySelector('svg').getBoundingClientRect().width > 10, SC().title]);
  await press('#appSidebar [data-side-control]'); await eq('tablet: one press opens it', 'accountingControl', () => reportsSelected);
  await page.evaluate(() => { view = 'dashboard'; reportsSelected = null; render(); }); await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => render()); await wait(100);
  const more = async () => { await page.locator('[data-rb-bn="more"]').click(); await wait(400); };
  await more();
  await eq('phone: in the menu with its name, tall enough for a finger', [true, true], () => { const r = SC().getBoundingClientRect(); return [r.height >= 40, SC().querySelector('.navtab-label').getBoundingClientRect().width > 60]; });
  await press('#appSidebar [data-side-control]'); await wait(300);
  await eq('phone: it opens and the menu closes', ['accountingControl', false], () => [reportsSelected, document.body.classList.contains('mobile-nav-open')]);
  await eq('phone: nothing is wider than the screen', true, () => document.documentElement.scrollWidth <= innerWidth + 2);
  for (const t of ['daybook', 'ledgers', 'dashboard']) { await more(); await press(`#appSidebar [data-tab="${t}"]`); await wait(300); await eq('phone: the menu closes for every entry: ' + t, [t, false], () => [view, document.body.classList.contains('mobile-nav-open')]); }
  await k.done();
})().catch(e => { console.error(e); process.exit(1); });
