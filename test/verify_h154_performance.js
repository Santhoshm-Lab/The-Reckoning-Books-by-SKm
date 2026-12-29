const assert = require('node:assert/strict');
const {kit} = require('./h145-kit');

(async () => {
  const {page, browser, errors} = await kit(process.env.RB_FILE || process.argv[2]);
  try {
    await page.evaluate(() => fresh());
    const amounts = await page.evaluate(() => {
      state.vouchers = [
        JV('2026-04-01','l_cust','l_sale',100,{type:'Sales'}),
        REC('2026-04-02','l_cash','l_cust',40),
        JV('2026-04-03','l_cust','l_sale',60,{type:'Sales'}),
        REC('2026-04-04','l_cash','l_cust',80)
      ];
      rbDataVersion++;
      return [partyOutstandingInvoices('l_cust'),companyOutstandingInvoices(state,'l_cust')]
        .map(list => list.map(i => i.remaining));
    });
    assert.deepEqual(amounts, [[40],[40]]);
    assert.deepEqual(await page.evaluate(() => {
      state.items = [IT('a',{openingQty:3,openingRate:10}), IT('b')];
      state.vouchers = [BUY('2026-04-01','a',2,10),SELL('2026-04-02','a',1,12)];
      rbDataVersion++;
      rbMemo = new Map();
      try { return state.items.map(i => stockValuation(i).closing); }
      finally { rbMemo = null; }
    }), [4,0]);
    await page.evaluate(() => show('daybook'));
    assert.equal(await page.locator('[data-daybook-type-chip=""]').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await page.evaluate(async () => {
      const original = currentCompany;
      let a = 0, b = 0, release;
      const gate = new Promise(resolve => { release = resolve; });
      rbUnsavedAdd(original.id,['test'],() => { a++; return gate; });
      const first = rbRetryUnsaved(), same = rbRetryUnsaved() === first;
      currentCompany = {...original,id:'other-book'};
      rbUnsavedAdd(currentCompany.id,['test'],async () => { b++; });
      const second = rbRetryUnsaved();
      release();
      await Promise.all([first,second]);
      rbUnsavedDrop(currentCompany.id,['test']);
      currentCompany = original;
      rbUnsavedDrop(original.id,['test']);
      return [same,a,b];
    }), [true,1,1]);
    assert.deepEqual(errors,[]);
    console.log('h154 settlement, inventory, filters and per-company retries passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
