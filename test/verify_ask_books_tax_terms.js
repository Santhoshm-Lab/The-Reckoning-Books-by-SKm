// Ask Your Books: tax terms explained for the company's country — "what is VAT / GST / sales tax / TRN / GSTIN /
// HSN / reverse charge / zero-rated / tax invoice / input and output tax / returns / corporate tax / e-invoicing",
// asked in English or in the other supported languages. Questions about your own figures still get the figures.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';


const KB = a => a.kind === 'kb' && a.intent === 'taxdef';
const INDIA = [
  ['What is VAT?', a => KB(a) && a.title === 'VAT (Value Added Tax)' && /replaced by GST in July 2017/.test(a.text), 'VAT in India → explains GST replaced it'],
  ['What is GST?', a => KB(a) && /^GST/.test(a.title) && /CGST \+ SGST/.test(a.text) && /GSTR-1/.test(a.text), 'GST explained'],
  ['GST kya hai', a => KB(a) && /^GST/.test(a.title), 'Hinglish: what is GST'],
  ['जीएसटी क्या है?', a => KB(a) && /^GST/.test(a.title) && a.lang === 'hi' && /^कर शब्दावली · GST/.test(a.locTitle), 'Hindi: what is GST, with a Hindi label'],
  ['मेरा जीएसटी क्या है?', a => a.intent === 'gst', 'Hindi “my GST” → the GST position, not a definition'],
  ['What is reverse charge?', a => KB(a) && a.title === 'Reverse charge' && !/Read as/.test(a.understood), 'reverse charge (not spell-corrected)'],
  ['What is GSTIN?', a => KB(a) && /15-character/.test(a.text), 'GSTIN'],
  ['What is HSN code?', a => KB(a) && /4 digits/.test(a.text), 'HSN / SAC'],
  ['What is IGST?', a => KB(a) && /IGST/.test(a.title), 'CGST / SGST / IGST'],
  ['What is composition scheme?', a => KB(a) && /CMP-08/.test(a.text), 'composition scheme'],
  ['What is GSTR-3B?', a => KB(a) && a.title === 'GST returns' && /20th/.test(a.text), 'GSTR-3B'],
  ['What is ITC?', a => a.kind === 'kb' && a.title === 'Input tax credit', 'ITC keeps its help article'],
  ['What is input GST?', a => KB(a) && /GSTR-2B/.test(a.text), 'input and output GST'],
  ['What is e-invoicing?', a => KB(a) && /IRN/.test(a.text), 'e-invoicing in India'],
  ['What is TDS?', a => a.kind === 'kb' && a.title === 'TDS', 'TDS keeps its help article'],
  ['What is my GST position?', a => a.intent === 'gst', 'GST position unchanged'],
  ['What is the due date for GST?', a => a.intent === 'taxdue', 'due date → tax due'],
  ['How do I file a GST return?', a => a.kind === 'kb' && a.intent !== 'taxdef', 'how-to stays the filing steps'],
  ['What is depreciation?', a => a.kind === 'kb' && a.title === 'Depreciation', 'accounting glossary unchanged'],
];
const UAE = [
  ['What is VAT?', a => KB(a) && a.title === 'VAT (Value Added Tax)' && /In the UAE the standard rate is 5%/.test(a.text) && /AED 375,000/.test(a.text), 'VAT in the UAE: 5%, registration threshold'],
  ['What does VAT mean?', a => KB(a) && /^VAT/.test(a.title), '“what does VAT mean”'],
  ['Explain VAT', a => KB(a) && /^VAT/.test(a.title), '“explain VAT” is not “why did profit change”'],
  ['Define VAT', a => KB(a), '“define VAT”'],
  ['What is TRN?', a => KB(a) && /15-digit/.test(a.text) && /Federal Tax Authority/.test(a.text), 'TRN'],
  ['What is input VAT?', a => KB(a) && a.title === 'Input and output VAT', 'input VAT'],
  ['What is output VAT?', a => KB(a) && a.title === 'Input and output VAT', 'output VAT'],
  ['What is zero rated?', a => KB(a) && /Zero-rated/.test(a.title), 'zero-rated'],
  ['What is an exempt supply?', a => KB(a) && /exempt/i.test(a.title), 'exempt supply'],
  ['What is VAT on exports?', a => KB(a) && /Zero-rated/.test(a.title), 'VAT on exports → zero-rated'],
  ['What is a tax invoice?', a => KB(a) && a.title === 'Tax invoice', 'tax invoice'],
  ['What is corporate tax?', a => KB(a) && /9%/.test(a.text), 'UAE corporate tax 9%'],
  ['What is VAT 201?', a => KB(a) && /VAT 201/.test(a.text) && /28th/.test(a.text), 'VAT 201'],
  ['What is GST?', a => KB(a) && /Your books use VAT/.test(a.text), 'GST outside India points to VAT'],
  ['ما هي ضريبة القيمة المضافة؟', a => KB(a) && /^VAT/.test(a.title) && a.lang === 'ar' && /^مسرد الضرائب/.test(a.locTitle), 'Arabic: what is VAT'],
  ['что такое НДС?', a => KB(a) && /^VAT/.test(a.title) && a.lang === 'ru', 'Russian: what is VAT'],
  ['ویٹ کیا ہے؟', a => KB(a) && /^VAT/.test(a.title), 'Urdu: what is VAT'],
  ['ভ্যাট কী?', a => KB(a) && /^VAT/.test(a.title), 'Bengali: what is VAT'],
  ['Qu\'est-ce que la TVA ?', a => KB(a) && /^VAT/.test(a.title) && a.lang === 'fr' && a.locTitle === 'Lexique fiscal · VAT (Value Added Tax)', 'French: what is VAT'],
  ['¿Qué es el IVA?', a => KB(a) && /^VAT/.test(a.title) && a.lang === 'es', 'Spanish: what is VAT'],
  ['What is my VAT?', a => a.intent === 'gst' && a.title === 'VAT position', '“my VAT” → the VAT position'],
  ['How much VAT do I owe?', a => a.intent === 'gst', '“how much VAT do I owe” → the VAT position'],
  ['When is my VAT due?', a => a.intent === 'taxdue', '“when is my VAT due” → tax due'],
  ['What is the VAT on Al Noor\'s invoices?', a => a.intent !== 'taxdef', 'VAT on a customer’s invoices is not a definition'],
  ['Tell me about Al Noor Supermarket', a => /Al Noor Supermarket LLC/.test(a.title), '“tell me about” a customer still works'],
  ['Explain why profit dropped', a => a.intent === 'explain', '“explain why…” still explains'],
];
const US = [
  ['What is VAT?', a => KB(a) && /The US has no VAT/.test(a.text), 'VAT in the US → sales tax instead'],
  ['What is sales tax?', a => KB(a) && /nexus/.test(a.text) && /resale certificate/.test(a.text), 'sales tax'],
  ['What is nexus?', a => KB(a) && a.title === 'Sales tax', 'nexus'],
  ['What is input VAT?', a => KB(a) && /no input credit/.test(a.text), 'no input credit in the US'],
  ['What is my sales tax position?', a => a.title === 'Sales tax position', 'sales tax position unchanged'],
];

async function ask(page, cases){
  return page.evaluate(QS => { let ctx = null; return QS.map(q0 => {
    const fu = q0.startsWith('>'), q = fu ? q0.slice(1) : q0; if (!fu) ctx = null;
    const S = abResolve(q, ctx), a = abAnswer(q, ctx); ctx = a.ctx || ctx;
    return { q: q0, intent: (a.ctx && a.ctx.intent) || S.intent, metric: (a.ctx && a.ctx.metric) || S.metric, period: (a.period || S.period || {}).label || '',
      kind: a.kind || '', title: a.title || '', value: a.value || '', text: (a.text || '').replace(/\*\*/g, ''), understood: a.understood || '', rows: a.table ? a.table.rows.length : 0,
      sources: (a.sources || []).join(' '), fixes: (a.fixes || []).length, share: !!a.share, lang: a.loc ? a.loc.lang : 'en', locTitle: a.loc ? a.loc.title : '' };
  }); }, cases.map(c => c[0]));
}
function check(country, cases, res){
  res.forEach((a, i) => { let good = false; try { good = cases[i][1](a); } catch (e) {}
    ok(good, `${country} — ${cases[i][2]}: “${a.q}” → [${a.intent}/${a.kind}] ${a.title} ${a.value} · ${a.period} · ${a.lang} ${a.locTitle} · ${a.text.slice(0, 140)}`); });
}
async function enter(page, id){
  await page.evaluate(async id => { const c = companies.find(x => x.id === id); if(!c) throw new Error('no company ' + id); qaMessages = []; qaCtx = null; qaRestoredFor = null; await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; }, id);
  await page.waitForTimeout(400);
}

(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1366, height:900 }, ctx:{ timezoneId: 'Asia/Kolkata' } });
  await page.clock.setFixedTime(new Date(TODAY + 'T10:00:00Z'));
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); }catch(e){}
    __fsStore.users = { u1:{ id:'u1', name:'Priya Sharma', username:'priya', role:'user', plan:'paid' } }; currentUser = { ...__fsStore.users.u1, isAdmin:false };
    await ensureSkDemoCompany(); await loadCompanies(); });
  const ids = await page.evaluate(() => ({ uae: UAE_DEMO_COMPANY_ID, us: US_DEMO.id }));
  await enter(page, 'co_skdemo'); check('India', INDIA, await ask(page, INDIA));
  await enter(page, ids.us);     check('USA', US, await ask(page, US));
  await enter(page, ids.uae);    check('UAE', UAE, await ask(page, UAE));

  // the card: title, “Open tax returns”, follow-ups, a not-tax-advice note, and no Pin
  await page.evaluate(() => { qaOpen = true; qaMessages = []; render(); askQA('What is VAT?'); }); await page.waitForTimeout(1400);
  const card = await page.evaluate(() => { const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(), a = qaMessages[qaMessages.length - 1].ans; return { text: c.textContent, pin: !!c.querySelector('[data-ab-pin]'), acts: (a.actions || []).map(x => x.label), fu: a.followups, src: (a.sources || []).join(' ') }; });
  ok(/Value Added Tax/.test(card.text) && card.acts.includes('Open tax returns') && !card.pin, 'Card shows the explanation and “Open tax returns”, and cannot be pinned');
  ok(card.fu.includes('What is my VAT position?') && /not tax advice/.test(card.src), 'Follow-ups lead to your own VAT figures; the source says it is general guidance');
  ok(await page.evaluate(() => /tax terms/.test(abAnswer('What can you do?', null).text)), '“What can you do?” mentions tax terms');

  ok(clean(errors).length === 0, 'No page errors ' + clean(errors).slice(0, 3).join(' | '));
  const total = INDIA.length + UAE.length + US.length;
  await browser.close();
  console.log(`\nQuestion bank: ${total} questions\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
