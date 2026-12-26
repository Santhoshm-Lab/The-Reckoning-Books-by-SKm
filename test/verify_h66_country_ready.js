// h66 — client-ready UAE, Kenya and Botswana: country invoices, POS VAT, currency everywhere, reports, exports, sign-up phone.
const { open } = require('./harness'); const fs = require('fs');
const OUT = (process.env.RB_OUT || '/home/claude/rb') + '/out66'; fs.mkdirSync(OUT, { recursive:true });
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const INDIA_RX = /₹|\bGSTIN\b|CGST|SGST|IGST|Rupee|Paise|\d+(\.\d+)? L\b|\d+(\.\d+)? Cr\b|\bHSN\b/;
(async () => {
  const { browser, page, errors } = await open((process.env.RB_FILE || '/home/claude/rb/index.html'), { viewport:{ width:1366, height:900 } });
  await page.clock.setFixedTime(new Date('2026-12-18T10:00:00Z')); // the demo books pay November's VAT from the 20th, so keep the date before it
  page.on('dialog', d => d.accept().catch(()=>{}));
  await page.evaluate(async () => {
    __fsStore.users = { a1:{ id:'a1', name:'Administrator', username:'admin', role:'admin', plan:'paid', planExpiry:'2027-12-01' } }; currentUser = { ...__fsStore.users.a1, isAdmin:true };
    await ensureSkDemoCompany(); try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    window.__prints = []; printHTMLDocument = (o => h => { window.__prints.push(rbDisplayCurrency(h)); })(printHTMLDocument);
    await loadFeatureFlags(); await loadCompanies(); });
  const enter = id => page.evaluate(async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(c => c.id===id)))); tourStep=-1; modal=null; view='dashboard'; reportsSelected=null; render(); }, id);
  const strip = h => (h || '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  // ================= KENYA =================
  await enter('co_kedemo'); await page.waitForTimeout(400);
  const k1 = await page.evaluate(() => ({ sym:rbSym(), words:rbAmountWords(1250000.5), short:fmtShort(4860000), base:state.currencies.find(c => c.id==='inr'), usd:(state.currencies.find(c => c.id==='usd')||{}).rate, rates:rbTaxRates(), lab:gstRateLabel(16) }));
  ok(k1.sym==='KSh ' && k1.words==='Kenya Shillings One Million Two Hundred and Fifty Thousand and Fifty Cents Only', 'Kenya: amounts in words in Kenya Shillings, million scale: ' + k1.words);
  ok(k1.short==='4.9M' && k1.base.code==='KES' && k1.base.name==='Kenya Shilling' && k1.usd===129, 'base currency is KES (USD at a KES rate), short amounts in millions');
  ok(JSON.stringify(k1.rates)==='[16,0]' && k1.lab==='16% (standard)', 'VAT rate pickers offer 16% and 0%');
  // invoice: withholding-VAT county sale with an eTIMS CU number
  const inv = await page.evaluate(() => { window.__prints = []; const v = state.vouchers.filter(x => x.type==='Sales' && x.vat && x.vat.t==='whv').pop(); printInvoiceForVoucher(v.id); return window.__prints[0] || ''; });
  const it = strip(inv);
  ok(/TAX INVOICE/.test(it) && /KRA PIN: P051987654Q/.test(it) && /CU invoice no\. KRACU/.test(it) && /16% \(B\)/.test(it), 'Kenya tax invoice: seller KRA PIN, eTIMS CU serial and invoice number, VAT code B');
  ok(/Less: withholding VAT 2%/.test(it) && /Net amount payable/.test(it) && /Kenya Shillings .* Only/.test(it) && !INDIA_RX.test(it), 'withholding VAT shown, net payable in words, nothing Indian on the invoice');
  fs.writeFileSync(OUT + '/inv_ke.html', inv);
  // credit note prints too, and the Day Book offers it
  const cn = await page.evaluate(() => { const v = { id:'kcn1', date:'2026-11-20', type:'Credit Note', narration:'Return of 2 inverters', entries:[{ ledgerId:'af_sales', dr:100000, cr:0 }, { ledgerId:'l_vat_out', dr:16000, cr:0 }, { ledgerId:'ak_c1', dr:0, cr:116000 }], vat:{ t:'std' } }; state.vouchers.push(v); window.__prints = []; printInvoiceForVoucher(v.id); const h = window.__prints[0] || ''; state.vouchers.pop(); return h; });
  ok(/TAX CREDIT NOTE/.test(strip(cn)) && /100,000\.00/.test(strip(cn)) && /16,000\.00/.test(strip(cn)), 'credit notes print as tax credit notes');
  // POS
  await page.evaluate(() => { view='pos'; pos = null; render(); }); await page.waitForTimeout(250);
  await page.evaluate(() => { const it = state.items[0]; posAddItemToCart(it.id); render(); });
  await page.waitForTimeout(250);
  const pv = await page.evaluate(() => ({ txt:document.getElementById('app').innerText, rate:pos.gstRate, sup:!!document.getElementById('posSupply') }));
  ok(pv.rate===16 && !pv.sup && /VAT @ 16%/.test(pv.txt) && !/CGST|SGST|IGST|₹/.test(pv.txt), 'POS: VAT 16%, no CGST/SGST/IGST, amounts in KSh');
  await page.screenshot({ path: OUT + '/t_ke_pos.png' });
  const sale = await page.evaluate(async () => { pos.collectPayment = true; const n = state.vouchers.length; window.__prints = []; await completePOSSale(); const v = state.vouchers.slice(n).find(x => x.type==='Sales'); return v ? { vat:v.vat, out:v.entries.filter(e => e.ledgerId==='l_vat_out').reduce((s, e) => s + e.cr, 0), gst:v.entries.some(e => /gst/.test(e.ledgerId)), base:v.entries.filter(e => e.ledgerId!=='l_vat_out' && e.cr > 0).reduce((s, e) => s + e.cr, 0), row:afVatRow(v), printed:(window.__prints[0]||'').length } : null; });
  ok(sale && !sale.gst && sale.vat && sale.vat.t==='std' && Math.abs(sale.out - sale.base * 0.16) < 0.02 && sale.row && sale.row.kind==='sale' && sale.printed > 0, 'POS sale posts Output VAT 16%, lands in the VAT 3 return and prints a Kenya tax invoice');
  // item form, voucher currency, ghost amounts
  await page.evaluate(() => { view='inventory'; render(); });
  const itf = await page.evaluate(() => { try{ return stockItemForm(); }catch(e){ return 'ERR ' + e.message; } });
  ok(/VAT Details/.test(itf) && /Item code \/ HS code \(eTIMS\)/.test(itf) && /VAT Rate/.test(itf) && !/GST Rate|HSN \/ SAC/.test(itf), 'item master asks for the eTIMS item / HS code and the VAT rate');
  await page.evaluate(() => { view='voucher'; vform=null; render(); document.querySelector('.vtype-tabs button[data-vtype="Payment"]')?.click(); }); await page.waitForTimeout(250);
  ok(await page.evaluate(() => !/INR \(base\)|₹/.test(document.getElementById('app').innerHTML) ), 'voucher entry: no INR base, no ₹ anywhere (ghost amounts too)');
  // reports
  await page.evaluate(() => { view='reports'; reportsSelected=null; render(); }); await page.waitForTimeout(250);
  const rl = await page.evaluate(() => document.getElementById('app').innerText);
  ok(!/TDS \/ TCS Summary|ESG \/ Sustainability|GST Compliance|Schedule III|Companies Act, 2013/.test(rl) && /IFRS/.test(rl), 'Reports: no TDS/TCS, ESG, GST or Schedule III cards; IFRS wording');
  await page.screenshot({ path: OUT + '/t_ke_reports.png' });
  const rp = await page.evaluate(() => { const o = {}; for(const id of ['tdsTcs','esg','gstCompliance','tdsAdvanceTax']){ reportsSelected = id; render(); o[id] = document.getElementById('app').innerText; } reportsSelected = 'insightsStudio'; render(); o.ins = document.getElementById('app').innerText; reportsSelected = null; return o; });
  ok(/Tax & Returns/.test(rp.tdsTcs) && /calibrated in Indian rupees/.test(rp.esg) && /Open Tax & Returns/.test(rp.gstCompliance), 'India-only reports opened directly point to Tax & Returns');
  ok(!/₹|\d L\b|\d Cr\b/.test(rp.ins) && /KSh/.test(rp.ins), 'Insights Studio in KSh with K / M short forms');
  const hub = await page.evaluate(() => ({ ids:agentHubCollect().map(i => i.agent.id), kept:AGENT_HUB_AGENTS.some(a => a.id==='tdsAdvanceTax') }));
  ok(!hub.ids.includes('tdsAdvanceTax') && !hub.ids.includes('gstCompliance') && hub.kept, 'AI Agents Hub skips the Indian TDS and GST agents (India keeps them)');
  const aud = await page.evaluate(() => { const fy = '2026-27', b = fyBoundsForLabel('2026'), ctx = { vouchers:state.vouchers, bounds:{ start:'2026-01-01', end:'2026-12-31' }, fy:'2026' }; return auditChecksStatutory(ctx).map(f => f.category + ': ' + f.message); });
  ok(!aud.some(x => /TDS|GST|40A|PF|ESI/.test(x)), 'Internal Audit statutory checks are Kenya\'s own: ' + aud.map(x => x.split(':')[0]).join(', '));
  ok(await page.evaluate(() => { const ctx = { vouchers:state.vouchers, bounds:{ start:'2026-01-01', end:'2026-12-31' }, fy:'2026' }; state.vouchers.push({ id:'knc', date:'2026-06-10', type:'Sales', narration:'x', entries:[{ ledgerId:'ak_c1', dr:116000, cr:0 }, { ledgerId:'af_sales', dr:0, cr:100000 }, { ledgerId:'l_vat_out', dr:0, cr:16000 }], vat:{ t:'std' } }); const f = auditChecksStatutory(ctx); state.vouchers.pop(); return f.some(x => x.category==='eTIMS Invoice Number Missing'); }), 'a 2026 sale without an eTIMS CU number is flagged');
  // exports
  const ex = await page.evaluate(() => { const wb = { SheetNames:['S'], Sheets:{ S:{ A1:{ t:'s', v:'Amount (₹)' }, B1:{ t:'n', v:5, z:'"₹"#,##0.00' }, A2:{ t:'s', v:'All amounts in ₹ (Indian Rupees)' } } } }; rbXlsxIntl(wb); return { a:wb.Sheets.S.A1.v, z:wb.Sheets.S.B1.z, n:wb.Sheets.S.A2.v, deep:rbIntlDeep(['Debit (₹)', { t:'₹5' }]) }; });
  ok(ex.a==='Amount (KSh )' && ex.z==='"KSh "#,##0.00' && ex.n==='All amounts in Kenya Shillings (KES)' && ex.deep[0]==='Debit (KSh )' && ex.deep[1].t==='KSh 5', 'Excel / CSV / PowerPoint exports carry KSh, not ₹');
  // statutory payment with date and PRN
  await page.evaluate(() => { view='aftax'; afUi.vt='vat'; afUi.per='2026-11'; render(); }); await page.waitForTimeout(300);
  const has = await page.evaluate(() => !!document.getElementById('afPayRef') && !!document.getElementById('afPayOn'));
  ok(has, 'VAT payment form asks for the date paid and the KRA payment slip (PRN)');
  await page.evaluate(() => document.getElementById('afPayRef')?.scrollIntoView({ block:'center' })); await page.waitForTimeout(150);
  await page.screenshot({ path: OUT + '/t_ke_vatpay.png' });
  if(has){
    const pay = await page.evaluate(async () => { document.getElementById('afPayOn').value = '2026-12-05'; document.getElementById('afPayRef').value = '2026120000123456'; const n = state.vouchers.length; document.getElementById('afPayVat').click(); await new Promise(r => setTimeout(r, 400)); const v = state.vouchers.slice(n)[0]; return v ? { d:v.date, n:v.narration } : null; });
    ok(pay && pay.d==='2026-12-05' && /PRN 2026120000123456/.test(pay.n), 'VAT payment posts on the date paid with the PRN: ' + JSON.stringify(pay));
  }

  // ================= BOTSWANA =================
  await enter('co_bwdemo'); await page.waitForTimeout(400);
  const b1 = await page.evaluate(() => { window.__prints = []; const v = state.vouchers.filter(x => x.type==='Sales' && x.items && x.date >= '2026-10-01').pop(); printInvoiceForVoucher(v.id); return { h:window.__prints[0] || '', w:rbAmountWords(1000.25), base:state.currencies.find(c => c.id==='inr').code, zar:state.currencies.some(c => c.code==='ZAR'), rates:rbTaxRates() }; });
  const bt = strip(b1.h);
  ok(/TAX INVOICE/.test(bt) && /TIN: C05987654/.test(bt) && /VAT no\.: BW-VAT/.test(bt) && /14%/.test(bt) && /Pula .* Thebe Only|Pula .* Only/.test(bt) && !INDIA_RX.test(bt), 'Botswana tax invoice: TIN, VAT number, 14%, amount in Pula');
  ok(b1.w==='Pula One Thousand and Twenty-Five Thebe Only' && b1.base==='BWP' && b1.zar && JSON.stringify(b1.rates)==='[14,0]', 'Botswana: words in Pula and Thebe, base BWP, rand added, VAT 14% / 0%');
  fs.writeFileSync(OUT + '/inv_bw.html', b1.h);

  // ================= UAE =================
  await enter('co_demo'); await page.waitForTimeout(400);
  const u1 = await page.evaluate(() => { window.__prints = []; const v = state.vouchers.filter(x => x.type==='Sales' && x.items && x.date >= '2026-10-01').pop(); printInvoiceForVoucher(v.id); return { h:window.__prints[0] || '', base:state.currencies.find(c => c.id==='inr').code, aed:state.currencies.some(c => c.id==='aed'), rates:rbTaxRates() }; });
  const ut = strip(u1.h);
  ok(/TAX INVOICE/.test(ut) && /فاتورة ضريبية/.test(u1.h) && /TRN: 100987654300003/.test(ut) && /UAE Dirhams .* Only/.test(ut) && !INDIA_RX.test(ut), 'UAE: Day Book prints the bilingual UAE tax invoice with the amount in dirhams');
  ok(u1.base==='AED' && !u1.aed && JSON.stringify(u1.rates)==='[5,0]', 'UAE: base AED (no duplicate AED foreign currency), VAT 5% / 0%');
  fs.writeFileSync(OUT + '/inv_uae.html', u1.h);
  await page.evaluate(() => { view='pos'; pos = null; render(); }); await page.waitForTimeout(200);
  ok(await page.evaluate(() => pos.gstRate===5 && /VAT — 5%/.test(document.getElementById('app').innerText)), 'UAE POS charges VAT 5%');

  // ================= INDIA unchanged =================
  await enter('co_skdemo'); await page.waitForTimeout(400);
  const ind = await page.evaluate(() => { view='pos'; pos = null; render(); const t = document.getElementById('app').innerText; window.__prints = []; const v = state.vouchers.filter(x => x.type==='Sales').pop(); printInvoiceForVoucher(v.id);
    return { sym:rbSym(), w:rbAmountWords(150000), s:fmtShort(4860000), rate:pos.gstRate, cg:/Intrastate \(CGST\+SGST\)/.test(document.getElementById('app').innerHTML), inv:/GSTIN|CGST|IGST|No GST/.test(window.__prints[0] || ''), base:state.currencies.find(c => c.id==='inr').code, rates:rbTaxRates().length, cards:REPORT_CARDS.length }; });
  ok(ind.sym==='₹' && ind.w==='Rupees One Lakh Fifty Thousand Only' && ind.s==='49 L' && ind.rate===18 && ind.cg && ind.inv && ind.base==='INR' && ind.rates===8, 'India unchanged: ₹, lakh words, GST POS and GST invoice: ' + JSON.stringify(ind));

  // ================= sign-up with a country code =================
  await page.evaluate(() => { currentUser = null; currentCompany = null; screen = 'login'; authMode = 'signup'; renderLogin(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !!document.getElementById('authMobileCc') && document.getElementById('authMobileCc').value==='IN'), 'sign-up mobile has a country-code picker, India first');
  await page.selectOption('#authMobileCc', 'BW'); await page.fill('#authMobile', '71234567');
  const su = await page.evaluate(() => ({ m:rbSignupMobile('authMobile'), ok:isValidMobile(rbSignupMobile('authMobile')), ke:(() => { document.getElementById('authMobileCc').value = 'KE'; document.getElementById('authMobile').value = '0712345678'; return rbSignupMobile('authMobile'); })(), keOk:isValidMobile('+254 712345678'), in:isValidMobile('9876543210'), bad:isValidMobile('12345') }));
  ok(su.m==='+267 71234567' && su.ok && su.ke==='+254 712345678' && su.keOk && su.in && !su.bad, 'a Botswana (8-digit) or Kenya number is accepted with its code; India 10-digit unchanged: ' + JSON.stringify(su));
  await page.evaluate(() => { document.getElementById('authMobileCc').value = 'BW'; document.getElementById('authMobileCc').dispatchEvent(new Event('change')); document.getElementById('authMobile').value = '71234567'; });
  await page.fill('#authName', 'Neo Moyo'); await page.fill('#authUsername', 'neomoyo'); await page.fill('#authEmail', 'neo@example.com');
  await page.screenshot({ path: OUT + '/t_signup.png' });
  await page.click('#verifyEmailBtn'); await page.waitForTimeout(800);
  const dr = await page.evaluate(() => ({ drafts:Object.values(__fsStore.signupDrafts || {}), err: typeof authError!=='undefined' ? authError : '' }));
  ok(dr.drafts.some(d => d.mobile==='+267 71234567'), 'sign-up step 1 accepts the Botswana number and keeps it with the country code: ' + JSON.stringify(dr).slice(0, 200));

  // phone width: Kenya invoice-related screens
  await page.setViewportSize({ width:390, height:844 });
  await enter('co_kedemo'); await page.evaluate(() => { view='pos'; pos = null; render(); }); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'no sideways scroll on a phone (Kenya POS)');
  ok(await page.evaluate(() => (/^h(6[6-9]|[7-9]\d)/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD))), 'build label h66 or later');
  const errs = errors.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
  ok(!errs.length, 'no script errors: ' + errs.slice(0, 3).join(' | '));
  console.log(`h66 country-ready: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
