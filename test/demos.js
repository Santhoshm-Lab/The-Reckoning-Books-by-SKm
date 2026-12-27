// Opens the sample companies of every country as a signed-in user. Used by the verify_h143_*.js files.
const { open } = require('./harness');
async function demos(file, opts = {}) {
  const r = await open(file, { secure: true, ...opts }); r.page.setDefaultTimeout(8000);
  r.ids = await r.page.evaluate(async () => {
    try { requireStepUp = (t, fn) => fn(); } catch (e) { }
    window.wait = ms => new Promise(r => setTimeout(r, ms));
    __fsStore.users = { ad: { id: 'ad', name: 'Owner', username: 'owner', role: 'admin', plan: 'paid' }, u1: { id: 'u1', name: 'Asha', username: 'asha', role: 'user', plan: 'paid', planExpiry: '2099-01-01', mobile: '9000000000' } };
    currentUser = { ...__fsStore.users.ad, isAdmin: true };
    for (const f of Object.getOwnPropertyNames(window).filter(k => /^ensure.*Demo.*Compan/i.test(k))) { try { await window[f](); } catch (e) { } }
    Object.values(__fsStore.companies).forEach(c => { c.ownerId = 'u1'; });
    currentUser = { ...__fsStore.users.u1, isAdmin: false }; companies = []; await loadCompanies();
    window.demo = async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id === id)))); try { tourStep = -1; mtOpen = false; } catch (e) { } modal = null; screen = 'app'; render(); };
    return companies.map(c => [c.id, c.country]);
  });
  return r;
}
module.exports = { demos };
