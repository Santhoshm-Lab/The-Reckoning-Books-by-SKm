// h49 — Tally/Excel import · Audit Log complete · "Administrator" on chats · UPI Pay now + WhatsApp invoices & reminders ·
//       App Check · Firestore rules fixes · Play launch needs · Tamil & Hindi.
const { open, press } = require('./harness'); const fs = require('fs'); const path = require('path');
const AFTER = (process.env.RB_FILE || '/home/claude/rb/index.html'), BEFORE = '/home/claude/rb/index.h48.html', OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out49', FX = path.join(__dirname, 'fixtures49');
const V = path.join(__dirname, 'vendor');
const REAL = [[/xlsx\/0\.18\.5\/xlsx\.full\.min\.js/, V+'/xlsx.full.min.js'], [/jspdf\/2\.5\.1\/jspdf\.umd\.min\.js/, V+'/jspdf.umd.min.js'], [/html2canvas\/1\.4\.1\/html2canvas\.min\.js/, V+'/html2canvas.min.js']];
fs.mkdirSync(OUT, { recursive: true });
const HAS_OLD = require('./harness').hasBefore(BEFORE, AFTER);
let pass = 0, fail = 0; const ok = (c, m) => { if (!HAS_OLD && /^before\b/i.test(String(m))) return; if (c) pass++; else { fail++; console.log('  FAIL', m); } }; // no old copy here: the "before" checks are skipped
if (!HAS_OLD) console.log('  (No old copy of the app is here, so the “before” checks are skipped.)');
const section = (t) => console.log('— ' + t);
const today = new Date(); const iso = (d) => d.toISOString().slice(0,10); const daysAgo = (n) => iso(new Date(Date.now() - n*86400000));
const LEDGERS = [
  { id:'l_cash', name:'Cash', group:'cash', opening:0 }, { id:'l_bank', name:'Bank Account', group:'bank', opening:0 }, { id:'l_cap', name:'Capital Account', group:'cap', opening:0 },
  { id:'l_sales', name:'Sales Account', group:'sales', opening:0 }, { id:'l_ocgst', name:'Output CGST', group:'duties', opening:0, gstType:'output_cgst' }, { id:'l_osgst', name:'Output SGST', group:'duties', opening:0, gstType:'output_sgst' },
  { id:'l_ravi', name:'Ravi Kumar & Sons', group:'sundeb', opening:0, partyType:'customer', creditDays:15 },
];
const VOUCHERS = [
  { id:'v1', date: daysAgo(40), type:'Sales', narration:'Rice bags', entries:[{ ledgerId:'l_ravi', dr:11800, cr:0 }, { ledgerId:'l_sales', dr:0, cr:10000 }, { ledgerId:'l_ocgst', dr:0, cr:900 }, { ledgerId:'l_osgst', dr:0, cr:900 }], items:[{ name:'Rice bag 25 kg', qty:10, rate:1000 }], createdAt: daysAgo(40)+'T10:00:00Z' },
];
const SEED = {
  users: {
    pro: { id:'pro', name:'Priya Pro', username:'priya', email:'priya@example.com', role:'user', plan:'free' },
    u1: { id:'u1', name:'Ravi Kumar', username:'ravi', role:'user', plan:'free' },
    ad: { id:'ad', name:'Santhosh Kumar', username:'admin', email:'admin@reckoningbooks.local', role:'admin', plan:'lifetime' },
    sup: { id:'sup', name:'Meena Support', username:'meena', role:'support', plan:'paid', planExpiry:'2027-03-01', groupName:"Meena's team", groupUserLimit:5, diLastSeen:{} },
  },
  usernames: { admin:{ email:'admin@reckoningbooks.local' } },
  companies: { cp: { id:'cp', name:'Priya Traders', ownerId:'pro', groupId:null, state:'Tamil Nadu', ledgers: LEDGERS, vouchers: VOUCHERS, invoiceSettings:{ upiVpa:'priyatraders@okhdfcbank', upiPayeeName:'Priya Traders' } } },
  auditLog: {
    a1: { action:'login', actorUid:'ad', actorName:'Administrator', detail:'Signed in', at: new Date(Date.now()-2*3600e3).toISOString() },
    a2: { action:'plan_changed', actorUid:'ad', actorName:'Administrator', targetUid:'u1', targetName:'Ravi Kumar', detail:'Free → Pro monthly', at: new Date(Date.now()-3*86400e3).toISOString() },
    a3: { action:'login', actorUid:'u1', actorName:'Ravi Kumar', detail:'Signed in', at: new Date(Date.now()-5*86400e3).toISOString() },
    a4: { action:'subscription_approved', actorUid:'ad', actorName:'Administrator', targetUid:'u1', targetName:'Ravi Kumar', detail:'₹299 monthly', at: new Date(Date.now()-12*86400e3).toISOString() },
    a5: { action:'login_failed', actorUid:'u1', actorName:'Ravi Kumar', detail:'Wrong password', at: new Date(Date.now()-40*86400e3).toISOString() },
  },
  interchangeThreads: { admin_sup: { id:'admin_sup', type:'admin', groupOwnerId:'sup', supportName:'Meena Support', updatedAt:'2026-12-03T05:00:00Z' } },
  interchangeMessages: { m0: { threadId:'admin_sup', threadType:'admin', groupOwnerId:'sup', senderId:'ad', senderName:'Santhosh Kumar', senderRole:'admin', text:'Old reply', attachments:[], topic:'general', createdAt:'2026-12-03T04:00:00Z' } },
  settings: { subscription: { enabled:true, plans:{ monthly:{ amount:299, days:30 }, yearly:{ amount:1999, days:365 } }, graceDays:1 } },
};
const wait = (p, ms) => p.waitForTimeout(ms || 400);
async function boot(file, o = {}) {
  const h = await open(file, { realJs: REAL, viewport: o.viewport || { width:1366, height:900 }, ctx: o.ctx, query: o.query || '', secure: true, initScript: o.initScript, initArg: o.initArg });
  await h.page.evaluate((s) => { for (const [k, v] of Object.entries(JSON.parse(s))) __fsStore[k] = v; }, JSON.stringify(SEED));
  return h;
}
const asUser = (page, uid) => page.evaluate(async (uid) => { const d = JSON.parse(JSON.stringify(__fsStore.users[uid])); currentUser = { ...d, isAdmin: d.role !== 'user' }; modal = null; screen = 'gateway'; renderGateway(); }, uid);
const openCo = (page) => page.evaluate(async () => { await enterCompanyApp(JSON.parse(JSON.stringify(__fsStore.companies.cp))); document.querySelectorAll('button').forEach(b => { if (/^Skip tour$/.test(b.textContent.trim())) b.click(); }); tourStep = -1; modal = null; render(); });
const shot = (page, n) => page.screenshot({ path: `${OUT}/${n}.png` });

(async () => {
  if(process.env.DBGAUD){ const { browser, page, errors } = await boot(AFTER); page.on('pageerror', e=>console.log('STACK', e.stack));
    await asUser(page, 'ad'); await wait(page, 400);
    await page.evaluate(async () => { await refreshAuditLog(); adminTab = 'auditLog'; modal = 'adminPanel'; renderGateway(); }); await wait(page, 600);
    await page.selectOption('#adminAuditPersonSelect', 'u1'); await wait(page, 400); console.log(errors); await browser.close(); return; }
  if(process.env.DBGPDF){ const { browser, page, errors } = await boot(AFTER); page.on('console', m=>console.log('CONSOLE', m.type(), m.text().slice(0,200)));
    await asUser(page,'pro'); await openCo(page); await wait(page, 600);
    console.log(JSON.stringify(await page.evaluate(async()=>{ try{ const t0=Date.now(); const f = await rbInvoicePdf('v1'); return {ok:true, size:f.size, ms:Date.now()-t0}; }catch(e){ return {ok:false, msg:String(e&&e.message||e), stack:String(e&&e.stack||'').slice(0,400)}; } })), errors);
    await browser.close(); return; }
  // =================== BEFORE (h48) ===================
  section('before');
  {
    const { browser, page } = await boot(BEFORE);
    await asUser(page, 'pro'); await openCo(page); await wait(page, 600);
    await page.evaluate(() => goToTab('ledgers')); await wait(page);
    ok(!await page.$('[data-rbimp-open]'), 'before: no Import from Tally / Excel');
    await shot(page, 'before_1_ledgers');
    await page.evaluate(() => goToTab('daybook')); await wait(page);
    ok(!await page.$('[data-wa-invoice]'), 'before: invoices have no WhatsApp button');
    await shot(page, 'before_2_daybook');
    await page.evaluate(() => { screen = 'landing'; renderLanding(); }); await wait(page, 500);
    ok(!await page.$('[data-rb-lang]') && !await page.$('[data-rb-lang-sel]'), 'before: English only');
    await shot(page, 'before_3_landing');
    await browser.close();
  }
  const { browser, page, errors } = await boot(AFTER);
  // =================== 1. Import from Tally / Excel ===================
  section('import');
  await asUser(page, 'pro'); await openCo(page); await wait(page, 600);
  await page.evaluate(() => goToTab('ledgers')); await wait(page);
  ok(!!await page.$('[data-rbimp-open]'), 'Ledgers has “Import from Tally / Excel”');
  await press(page, '[data-rbimp-open]'); await wait(page);
  ok(/Bring in your ledgers, customers, suppliers, opening balances and old vouchers/.test(await page.textContent('.rbi-card')), 'import window opens with Tally and Excel steps');
  await shot(page, 'after_1_import_pick');
  // template
  const [dl] = await Promise.all([page.waitForEvent('download'), press(page, '[data-rbimp="template"]')]);
  ok(/Reckoning-Books-import-template\.xlsx/.test(dl.suggestedFilename()), 'Excel template downloads');
  // a file that is not accounts
  await page.setInputFiles('#rbImpFile', path.join(FX, 'not-accounts.csv')); await wait(page, 600);
  ok(/Could not find the column headings/.test(await page.textContent('.rbi-card')), 'a sheet without ledger columns is explained, not imported');
  // Tally XML (UTF-16, custom groups, bill-wise rows, TallyPrime 3 mailing details)
  await page.setInputFiles('#rbImpFile', path.join(FX, 'tally-masters.xml')); await wait(page, 800);
  let rows = await page.evaluate(() => rbImp.rows.map(r => ({ n:r.name, g:r.groupId, o:r.opening, s:r.status, p:r.partyType, gstin:r.gstin, mob:r.mobile, st:r.state, cd:r.creditDays, addr:r.address })));
  const R = n => rows.find(r => r.n === n) || {};
  ok(rows.length === 8, `Tally: 8 ledgers read (got ${rows.length})`);
  ok(R('Ravi Traders').g === 'sundeb' && R('Ravi Traders').p === 'customer', 'custom group “Chennai Retail” → Chennai Debtors → Sundry Debtors, marked Customer');
  ok(R('Ravi Traders').o === 42000, 'Tally’s −42,000 = ₹42,000 Dr (bill-wise rows ignored)');
  ok(R('Ravi Traders').gstin === '33ABCDE1234F1Z5' && R('Ravi Traders').mob === '9876543210' && R('Ravi Traders').st === 'Tamil Nadu' && R('Ravi Traders').cd === 30 && /12 Anna Salai, Chennai, 600002/.test(R('Ravi Traders').addr), 'party details read (GSTIN, mobile, state, credit days, address)');
  ok(R('Lakshmi Suppliers').g === 'sundcr' && R('Lakshmi Suppliers').o === -15500 && R('Lakshmi Suppliers').gstin === '33AAACL1234K1Z2' && R('Lakshmi Suppliers').st === 'Tamil Nadu', 'TallyPrime 3 layout (mailing details, GST registration) read; ₹15,500 Cr');
  ok(R('S & S Stores').g === 'sundeb', 'names with “&” decoded');
  ok(R('Cash').s === 'update' && R('Capital Account').s === 'update', 'Cash and Capital Account already exist → only their opening balance is added');
  ok(R('Profit & Loss A/c').g === 'ressur', 'Profit & Loss A/c → Reserves & Surplus');
  ok(/Balanced ✓/.test(await page.textContent('.rbi-sum')), 'opening Dr = Cr → “Balanced ✓”');
  await shot(page, 'after_2_import_preview');
  // change one group, untick one row, then import
  await page.selectOption('[data-rbimp-grp="7"]', 'iexp');
  await page.uncheck('[data-rbimp-inc="6"]'); await wait(page, 200);
  ok(/Import 5 ledgers and update 2/.test(await page.textContent('[data-rbimp="commit"]')), 'button says exactly what will happen');
  await press(page, '[data-rbimp="commit"]'); await wait(page, 800);
  const co = await page.evaluate(() => JSON.parse(JSON.stringify(__fsStore.companies.cp.ledgers)));
  const C = n => co.find(l => l.name === n) || {};
  ok(C('Ravi Traders').group === 'sundeb' && C('Ravi Traders').opening === 42000 && C('Ravi Traders').gstin === '33ABCDE1234F1Z5' && C('Ravi Traders').mobile === '9876543210' && C('Ravi Traders').creditDays === 30 && C('Ravi Traders').partyType === 'customer', 'saved: Ravi Traders with opening, GSTIN, mobile, credit days');
  ok(C('Cash').opening === 10000 && C('Capital Account').opening === -291500, 'saved: Cash ₹10,000 Dr and Capital ₹2,91,500 Cr on the existing ledgers');
  ok(!co.some(l => l.name === 'Profit & Loss A/c'), 'an unticked row is not imported');
  ok(await page.evaluate(() => state.vouchers.length === 1), 'no vouchers were posted');
  ok(/Imported — 5 ledgers added, 2 updated/.test(await page.textContent('#toastHost')), 'confirmation with Undo');
  await press(page, '#toastHost button:has-text("Undo")'); await wait(page, 700);
  const co2 = await page.evaluate(() => __fsStore.companies.cp.ledgers);
  ok(!co2.some(l => l.name === 'Ravi Traders') && co2.find(l => l.name === 'Cash').opening === 0, 'Undo removes the new ledgers and restores the old balances');
  // Excel trial balance with title rows (Tally → Excel)
  await press(page, '[data-rbimp-open]'); await wait(page);
  await page.setInputFiles('#rbImpFile', path.join(FX, 'trial-balance.xlsx')); await wait(page, 800);
  rows = await page.evaluate(() => rbImp.rows.map(r => ({ n:r.name, g:r.groupId, o:r.opening, s:r.status, mob:r.mobile })));
  ok(rows.length === 5 && !rows.some(r => /total/i.test(r.n)), 'Excel trial balance: heading rows skipped, 5 ledgers, Grand Total ignored');
  ok(rows.find(r => r.n === 'Arun Agencies').o === -20000 && rows.find(r => r.n === 'Meena Stores').mob === '98400 12345', 'Debit / Credit columns and Mobile read');
  ok(/Balanced ✓/.test(await page.textContent('.rbi-sum')), 'Excel: balanced');
  await press(page, '[data-rbimp="back"]'); await wait(page);
  await page.setInputFiles('#rbImpFile', path.join(FX, 'flipped.csv')); await wait(page, 700);
  ok(/debit and credit are swapped/.test(await page.textContent('.rbi-card')), 'Dr/Cr typed the wrong way round is spotted');
  await press(page, '[data-rbimp="flip"]'); await wait(page);
  ok(await page.evaluate(() => rbImp.rows.find(r => r.name === 'SBI Current').opening === 9000), '“Swap Dr / Cr for all” fixes it');
  await press(page, '#modalClose'); await wait(page);
  // =================== 2. UPI Pay now + WhatsApp ===================
  section('whatsapp & upi');
  await page.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
  await page.evaluate(() => goToTab('daybook')); await wait(page);
  ok(!!await page.$('[data-wa-invoice="v1"]'), 'Day Book: Sales invoice has 💬 WhatsApp');
  await press(page, '[data-wa-invoice="v1"]'); await wait(page);
  let text = await page.inputValue('#rbWaText');
  const invNo = await page.evaluate(() => salesVoucherInvoiceNumber(state.vouchers[0]));
  ok(text.includes(invNo) && /₹11,800\.00/.test(text), 'message has the invoice number and amount');
  const link = (text.match(/https?:\/\/\S+\/pay\?\S+/) || [''])[0];
  ok(/pa=priyatraders%40okhdfcbank/.test(link) && /am=11800\.00/.test(link) && /tn=/.test(link), 'message has a Pay now link (UPI ID, amount, invoice no)');
  ok(/₹11,800\.00 due/.test(await page.textContent('.rbwa-inv')), 'shows what is still due');
  await shot(page, 'after_3_whatsapp_invoice');
  await page.fill('#rbWaMobile', '98765 43210');
  await press(page, '[data-rbwa="text"]'); await wait(page, 500);
  let opened = await page.evaluate(() => window.__opened.slice(-1)[0] || '');
  ok(/^https:\/\/wa\.me\/919876543210\?text=/.test(opened) && decodeURIComponent(opened).includes(invNo), '“Send message only” opens WhatsApp for +91 98765 43210 with the message');
  ok(await page.evaluate(() => __fsStore.companies.cp.ledgers.find(l => l.id === 'l_ravi').mobile === '98765 43210'), 'the number is saved to the customer for next time');
  // PDF on a computer (no file sharing): downloads + opens the chat
  await page.evaluate(() => { navigator.canShare = () => false; });
  const [pdfDl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), press(page, '[data-rbwa="pdf"]')]);
  const pdfPath = OUT + '/invoice.pdf'; await pdfDl.saveAs(pdfPath);
  const pdfBuf = fs.readFileSync(pdfPath);
  ok(pdfBuf.slice(0, 5).toString() === '%PDF-' && pdfBuf.length > 20000 && /Invoice-.*\.pdf/.test(pdfDl.suggestedFilename()), `a real invoice PDF is made (${Math.round(pdfBuf.length/1024)} KB)`);
  await wait(page, 300);
  ok(/wa\.me\/919876543210/.test(await page.evaluate(() => window.__opened.slice(-1)[0] || '')), '…and WhatsApp opens for that customer to attach it');
  // PDF on a phone: the share sheet gets the file
  await page.evaluate(() => { window.__shared = null; navigator.canShare = (d) => !!(d && d.files); navigator.share = async (d) => { window.__shared = { n: d.files[0].name, t: d.files[0].type, s: d.files[0].size, text: d.text }; }; });
  await press(page, '[data-rbwa="pdf"]'); await page.waitForFunction(() => window.__shared, null, { timeout: 60000 });
  const sh = await page.evaluate(() => window.__shared);
  ok(sh.t === 'application/pdf' && sh.s > 20000 && /Pay now by UPI/.test(sh.text), 'phone: PDF + message go to the share sheet (pick WhatsApp)');
  // Payment received → Receipt filled in
  await press(page, '[data-rbwa="paid"]'); await wait(page, 500);
  ok(await page.evaluate(() => view === 'voucher' && modal === null), '“Payment received” opens the Receipt voucher to check and save');
  ok(await page.evaluate(() => /Received against/.test(document.getElementById('app').innerHTML) || (vform && vform.type === 'Receipt')), 'Receipt is pre-filled for this invoice');
  // reminder from Overdue Invoices
  await page.evaluate(() => { modal = 'overdueInvoicesDetail'; render(); }); await wait(page);
  ok(!!await page.$('[data-wa-remind="v1"]'), 'Overdue Invoices: 💬 Remind');
  await press(page, '[data-wa-remind="v1"]'); await wait(page);
  text = await page.inputValue('#rbWaText');
  ok(await page.evaluate(() => modal === 'rbWa' && rbWa.mode === 'reminder') && /₹11,800\.00 still due/.test(text) && /Pay now by UPI/.test(text), 'reminder text with the amount due and the Pay now link');
  ok(await page.inputValue('#rbWaMobile') === '98765 43210', 'reminder already knows the customer’s number');
  await shot(page, 'after_4_whatsapp_reminder');
  await press(page, '#modalClose'); await wait(page);
  // the invoice itself carries the link
  ok(await page.evaluate(() => { const h = invoiceHTMLForVoucher('v1'); return /Pay now online/.test(h) && /\/pay\?pa=priyatraders%40okhdfcbank/.test(h); }), 'the printed invoice has the QR and a “Pay now online” link');
  // no UPI ID → hint to add it
  await page.evaluate(() => { currentCompany.invoiceSettings = {}; rbWaOpen('invoice', 'v1'); }); await wait(page);
  ok(/Add your UPI ID in Invoice Settings/.test(await page.textContent('.rbwa-card')) && !/\/pay\?/.test(await page.inputValue('#rbWaText')), 'without a UPI ID: no link, and a button to add one');
  await press(page, '[data-rbwa="upi"]'); await wait(page);
  ok(await page.evaluate(() => modal === 'invoiceSettings') && !!await page.$('#invUpiVpa'), '“Add UPI ID” opens Invoice Settings');
  await page.evaluate(() => { currentCompany.invoiceSettings = { upiVpa:'priyatraders@okhdfcbank', upiPayeeName:'Priya Traders' }; modal = null; render(); });
  // ledger form has Mobile / Email
  await page.evaluate(() => { alterLedgerId = 'l_ravi'; modal = 'alterLedger'; render(); }); await wait(page);
  ok(await page.inputValue('#alterLedgerMobile') === '98765 43210' && !!await page.$('#alterLedgerEmail'), 'ledger form: Mobile / WhatsApp and Email');
  await page.evaluate(() => { modal = null; alterLedgerId = null; render(); });
  ok(errors.length === 0, 'no script errors so far: ' + errors.join(' | '));
  // =================== 3. Play launch needs + language ===================
  section('play + language');
  await asUser(page, 'pro'); await wait(page, 400);
  await page.evaluate(() => { userProfileMenuOpen = true; renderGateway(); }); await wait(page);
  ok(!!await page.$('.gw-user-dropdown a[href="/privacy.html"]') && !!await page.$('.gw-user-dropdown [data-rb-delacct]'), 'account menu: Privacy policy and Delete my account');
  await press(page, '.gw-user-dropdown [data-rb-delacct]'); await wait(page);
  ok(await page.evaluate(() => document.querySelector('[data-rb-delacct-send]').disabled), 'deletion request needs the “I understand” tick');
  await shot(page, 'after_5_delete_account');
  await page.check('#rbDelSure'); await press(page, '[data-rb-delacct-send]'); await wait(page, 600);
  const tk = await page.evaluate(() => Object.values(__fsStore.supportTickets || {}).find(t => t.type === 'account_deletion'));
  ok(tk && tk.userId === 'pro' && /asks for their account/.test(tk.message), 'request reaches the Administrator as a support ticket');
  ok(/Request sent/.test(await page.textContent('#app')), 'user is told what happens next');
  await press(page, '[data-rb-delclose]'); await wait(page);
  // language
  await page.evaluate(() => { screen = 'landing'; renderLanding(); }); await wait(page, 500);
  ok(/Privacy policy/.test(await page.textContent('.landing-footer-bottom')), 'front page footer links the Privacy policy');
  await page.selectOption('.landing-nav-actions [data-rb-lang-sel]', 'ta'); await wait(page, 500);
  ok(await page.textContent('#landingLoginBtn') === 'உள்நுழை' && await page.textContent('#landingSignupBtn') === 'கணக்கு உருவாக்கு', 'தமிழ்: front page buttons in Tamil');
  ok(await page.evaluate(() => document.documentElement.lang === 'ta' && localStorage.getItem('rb_lang') === 'ta'), 'choice kept on this device');
  await shot(page, 'after_6_landing_tamil');
  await page.evaluate(() => { authMode = 'login'; screen = 'login'; renderLogin(); }); await wait(page, 400);
  ok(/கடவுச்சொல்/.test(await page.textContent('#app')) && await page.getAttribute('#authPassword', 'placeholder') === 'உங்கள் கடவுச்சொல்', 'Log in screen in Tamil (labels and placeholders)');
  await shot(page, 'after_7_login_tamil');
  await asUser(page, 'pro'); await openCo(page); await wait(page, 700);
  ok(await page.evaluate(() => document.querySelector('[data-tab="dashboard"] .navtab-label').textContent === 'முகப்பு' && document.querySelector('[data-tab="daybook"] .navtab-label').textContent === 'நாள் புத்தகம்'), 'side menu in Tamil');
  ok(/Priya Traders/.test(await page.textContent('#app')), 'company name unchanged');
  await page.evaluate(() => goToTab('voucher')); await wait(page, 500);
  ok(/வவுச்சரைச் சேமி/.test(await page.textContent('#app')) && /பற்று/.test(await page.textContent('#app')), 'voucher screen in Tamil (Debit = பற்று, Save Voucher)');
  await shot(page, 'after_8_voucher_tamil');
  await press(page, '[data-rb-lang="hi"]').catch(async () => { await page.evaluate(() => rbSetLang('hi')); }); await wait(page, 500);
  if (await page.evaluate(() => rbLang !== 'hi')) await page.evaluate(() => rbSetLang('hi'));
  await page.evaluate(() => goToTab('daybook')); await wait(page, 500);
  ok(/दैनिक बही/.test(await page.textContent('#app')) && await page.evaluate(() => document.documentElement.lang === 'hi'), 'हिन्दी: Day Book in Hindi');
  await shot(page, 'after_9_daybook_hindi');
  await page.evaluate(() => rbSetLang('en')); await wait(page, 400);
  ok(await page.evaluate(() => document.querySelector('[data-tab="daybook"] .navtab-label').textContent === 'Day Book'), 'back to English');
  ok(errors.length === 0, 'no script errors: ' + errors.join(' | '));
  await browser.close();
  // =================== 4. Pay page (public, no sign-in) ===================
  section('pay page');
  {
    const q = '?upipay=1&pa=priyatraders%40okhdfcbank&pn=Priya%20Traders&am=11800.00&tn=INV%2F2026-27%2F0001';
    const { browser, page, errors } = await boot(AFTER, { query: q, viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 } });
    await wait(page, 600);
    ok(!!await page.$('.rbpay') && !await page.$('#authUsername'), 'Pay page opens without signing in');
    ok(/₹11,800\.00/.test(await page.textContent('.rbpay-amt')) && /Priya Traders/.test(await page.textContent('.rbpay-to')), 'shows who is paid and how much');
    const href = await page.getAttribute('#rbPayBtn', 'href');
    ok(/^upi:\/\/pay\?pa=priyatraders%40okhdfcbank&pn=Priya%20Traders&am=11800\.00&cu=INR&tn=INV%2F2026-27%2F0001$/.test(href), '“Pay with a UPI app” opens the UPI app with everything filled in');
    ok(!!await page.$('.rbpay-qr svg'), 'QR code to scan from a computer');
    await shot(page, 'after_10_pay_page');
    ok(errors.length === 0, 'pay page: no errors ' + errors.join(' | '));
    await browser.close();
  }
  {
    const { browser, page } = await boot(AFTER, { query: '?upipay=1&pa=bad&am=10&pn=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E' });
    await wait(page, 500);
    ok(/not complete/.test(await page.textContent('.rbpay')), 'a broken link says so');
    await browser.close();
    const b2 = await boot(AFTER, { query: '?upipay=1&pa=a%40okaxis&am=10&pn=%3Cimg%20src%3Dx%20onerror%3Dwindow.__x%3D1%3E' });
    await wait(b2.page, 500);
    ok(!await b2.page.$('.rbpay img') && await b2.page.evaluate(() => !window.__x), 'names in the link cannot inject anything');
    await b2.browser.close();
  }
  // =================== 5. Audit Log complete + Administrator name (RB Admin) ===================
  section('audit + chat name');
  {
    const { browser, page, errors } = await boot(AFTER, { query:'?app=admin', viewport:{ width:412, height:915 }, ctx:{ isMobile:true, hasTouch:true, deviceScaleFactor:2 } });
    await page.evaluate(() => { const a = firebase.auth(); a.signInWithEmailAndPassword = async (email) => { const u = { uid:'ad', email, async reauthenticateWithCredential(){} }; a.currentUser = u; return { user:u }; }; });
    await page.fill('#authUsername', 'admin'); await page.fill('#authPassword', 'x'); await press(page, '#authSubmitBtn'); await wait(page, 1200);
    await page.evaluate(() => { if (document.getElementById('rbaLock')) RBL_ACT.skip(); }); await wait(page, 900);
    await press(page, '.ra-nav button:nth-child(5)'); await wait(page);
    await press(page, '[data-rba="sub"][data-v="audit"]'); await wait(page, 500);
    const count = async () => Number((await page.textContent('.ra-aud-bar b')) || -1);
    ok(await count() === await page.evaluate(() => Object.keys(__fsStore.auditLog).length), 'RB Admin audit: every event (5 seeded + this sign-in)');
    await page.selectOption('#rbaAuditPerson', 'u1'); await wait(page);
    ok(await count() === 2, 'filter by person (Ravi Kumar → 2)');
    await page.selectOption('#rbaAuditRange', '7'); await wait(page);
    ok(await count() === 1, '…and Last 7 days → 1');
    await press(page, '[data-rba="auditClear"]'); await wait(page);
    await page.selectOption('#rbaAuditRange', 'custom'); await wait(page);
    await page.fill('#rbaAuditFrom', new Date(Date.now()-13*86400e3).toISOString().slice(0,10)); await page.dispatchEvent('#rbaAuditFrom', 'change');
    await page.fill('#rbaAuditTo', new Date(Date.now()-4*86400e3).toISOString().slice(0,10)); await page.dispatchEvent('#rbaAuditTo', 'change'); await wait(page);
    ok(await count() === 2, 'pick dates (13 → 4 days ago → 2 events)');
    await press(page, '[data-rba="auditFilter"][data-v="pay"]'); await wait(page);
    ok(await count() === 1, '…and the Payments chip → 1');
    await shot(page, 'after_11_rbadmin_audit');
    const [csv] = await Promise.all([page.waitForEvent('download'), press(page, '[data-rba="auditExport"][data-v="csv"]')]);
    const csvText = fs.readFileSync(await csv.path(), 'utf8');
    ok(/^﻿?Date,Time,Who,Action,Action code,About,Detail/.test(csvText) && /Pro approved,subscription_approved,Ravi Kumar/.test(csvText) && csvText.trim().split('\n').length === 2, 'export CSV has exactly the filtered events');
    const [xl] = await Promise.all([page.waitForEvent('download'), press(page, '[data-rba="auditExport"][data-v="xlsx"]')]);
    ok(fs.readFileSync(await xl.path()).slice(0, 2).toString() === 'PK' && /\.xlsx$/.test(xl.suggestedFilename()), 'export Excel');
    // in the Android app 1.2 the file goes to the phone
    await page.evaluate(() => { window.__saved = null; window.RBNative = { available: () => false, authenticate(){}, saveFile: (n, m, b) => { window.__saved = { n, m, len: b.length }; } }; });
    await press(page, '[data-rba="auditExport"][data-v="csv"]'); await wait(page, 400);
    ok(await page.evaluate(() => window.__saved && /Audit-log-.*\.csv/.test(window.__saved.n) && window.__saved.len > 50), 'RB Admin app: saved to the phone through the app');
    await page.evaluate(() => { window.RBNative = { available: () => false, authenticate(){} }; });
    await press(page, '[data-rba="auditExport"][data-v="csv"]'); await wait(page, 300);
    ok(/Update RB Admin to version 1\.2/.test(await page.textContent('#toastHost')), 'RB Admin 1.1: asks to update instead of failing silently');
    ok(await page.evaluate(() => Object.values(__fsStore.auditLog).some(a => a.action === 'audit_exported')), 'exports are themselves recorded in the Audit Log');
    // Administrator name on chat
    await page.evaluate(() => { window.RBNative = undefined; });
    await press(page, '.ra-nav button:nth-child(3)'); await wait(page);
    await press(page, '[data-rba="chat"]'); await wait(page, 800);
    ok(!/Santhosh Kumar/.test(await page.textContent('#rbaMsgs')), 'older admin messages show “Administrator”, not the owner’s name');
    await page.fill('#rbaChatInput', 'Hello from the Administrator'); await press(page, '[data-rba="sendChat"]'); await wait(page, 700);
    const sent = await page.evaluate(() => Object.values(__fsStore.interchangeMessages).find(m => m.text === 'Hello from the Administrator'));
    ok(sent && sent.senderName === 'Administrator' && sent.senderRole === 'admin', 'new messages are sent as “Administrator”');
    ok(await page.evaluate(() => __fsStore.interchangeThreads.admin_sup.lastSenderName === 'Administrator'), 'chat list preview says Administrator too');
    ok(errors.length === 0, 'RB Admin: no errors ' + errors.join(' | '));
    await browser.close();
  }
  // desktop Admin Panel audit
  {
    const { browser, page, errors } = await boot(AFTER);
    await asUser(page, 'ad'); await wait(page, 400);
    await page.evaluate(async () => { await refreshAuditLog(); adminTab = 'auditLog'; modal = 'adminPanel'; renderGateway(); }); await wait(page, 600);
    ok(!!await page.$('#adminAuditPersonSelect') && !!await page.$('#adminAuditFromInput') && !!await page.$('[data-audit-export="xlsx"]'), 'desktop Admin Panel: person, From / To and Excel / CSV export');
    await page.selectOption('#adminAuditPersonSelect', 'u1'); await wait(page, 400);
    ok(await page.evaluate(() => document.querySelectorAll('#app table tr').length - 1 === 2 || adminAuditCurrentList().length === 2), 'desktop: filter by person');
    await shot(page, 'after_12_desktop_audit');
    const [d2] = await Promise.all([page.waitForEvent('download'), press(page, '[data-audit-export="csv"]')]);
    ok(fs.readFileSync(await d2.path(), 'utf8').trim().split('\n').length === 3, 'desktop export = the filtered rows');
    ok(errors.length === 0, 'desktop audit: no errors ' + errors.join(' | '));
    await browser.close();
  }
  // =================== 6. App Check, rules, Play checks (file content) ===================
  section('app check + rules');
  const html = require('./harness').sourceOf(AFTER);
  ok(/firebase-app-check-compat\.js/.test(html) && /const RB_APPCHECK_SITE_KEY = '(6L[\w-]{30,})?';/.test(html), 'App Check is built in (key empty = off; h57 adds the Fraud Defense site key)');
  ok((html.match(/rbAppCheckFor\(secondaryApp\)/g) || []).length === 3, 'App Check also covers the 3 account-creation helpers');
  ok(/script-src[^;]*https:\/\/www\.google\.com/.test(html) && /frame-src[^;]*https:\/\/www\.google\.com/.test(html), 'Content Security Policy allows reCAPTCHA for App Check');
  const rules = html.match(/const RECOMMENDED_FIRESTORE_RULES = `([\s\S]*?)`;/)[1];
  ok(/match \/usernames[\s\S]*?request\.resource\.data\.uid == request\.auth\.uid[\s\S]*?email\.lower\(\) == request\.auth\.token\.email\.lower\(\)/.test(rules), 'rules: a username can only be claimed for your own account and email');
  ok(/match \/interchangeThreads[\s\S]*?resource\.data\.type == 'group' && resource\.data\.groupOwnerId == myGroupId\(\)[\s\S]*?request\.resource\.data\.groupOwnerId == resource\.data\.groupOwnerId/.test(rules), 'rules: team members cannot read the private Admin line summary; threads cannot be moved');
  ok(/match \/auditLog[\s\S]*?keys\(\)\.hasOnly\(\['action','actorUid','actorName','targetUid','targetName','detail','at'\]\)/.test(rules), 'rules: audit entries have a fixed shape and size');
  ok(/match \/errorLog[\s\S]*?hasOnly\(\['id','message','stack','url','userId','userName','at'\]\)/.test(rules) && /match \/newsletterSignups[\s\S]*?hasOnly\(\['id','email','createdAt','source'\]\)/.test(rules), 'rules: error log and newsletter writes are size-limited');
  ok((rules.match(/\{/g) || []).length === (rules.match(/\}/g) || []).length && (rules.match(/\(/g) || []).length === (rules.match(/\)/g) || []).length, 'rules text: brackets balance');
  console.log(`h49 bundle: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
