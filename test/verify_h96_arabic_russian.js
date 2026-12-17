// h96 — Arabic (UAE, Saudi Arabia) and Russian (Russia): opening such a company switches the whole app to the
// country's official language (right-to-left for Arabic), with an English switch kept per country; other countries,
// the company list and the front page are unchanged; the AI accountant understands Arabic / Russian questions.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
(async () => {
  const { browser, page, errors } = await open(FILE, { viewport:{ width:1440, height:900 }, coLang:true });
  await page.evaluate(async () => { try{ localStorage.setItem('reckoningBooksBySKm:tourDone','1'); localStorage.removeItem('rb_co_lang'); }catch(e){}
    __fsStore.users = { ad:{ id:'ad', name:'Administrator', username:'admin', role:'admin', plan:'paid' } }; currentUser = { ...__fsStore.users.ad, isAdmin:true }; await ensureSkDemoCompany(); await loadCompanies(); });
  ok(await page.evaluate(() => (/^h9[6-9]/.test(RB_BUILD) || /^h1\d\d/.test(RB_BUILD)) && RB_I18N_DATA.length > 4000), 'Build h96; Arabic / Russian wording loaded');
  // ---- the engine ----
  const eng = await page.evaluate(() => ({
    ar1: rbI18nOne('Dashboard', 'ar'), ru1: rbI18nOne('Dashboard', 'ru'),
    tplAr: rbI18nOne('As at 15 Dec 2026', 'ar'), tplRu: rbI18nOne('As at 15 Dec 2026', 'ru'),
    date: rbI18nOne('Tuesday, 15 December', 'ru'), dateAr: rbI18nOne('15 Dec 2026', 'ar'),
    num: rbI18nOne('▲ 12.5% vs LY', 'ru'), name: rbI18nOne('Emirates NBD — Current A/c', 'ar'),
    en: rbI18nOne('Dashboard', 'en')
  }));
  ok(eng.ar1==='لوحة التحكم' && eng.ru1==='Панель', `Labels: Dashboard → ${eng.ar1} / ${eng.ru1}`);
  ok(eng.tplAr==='كما في 15 ديسمبر 2026' && eng.tplRu==='На 15 декабря 2026', `Dates inside labels: ${eng.tplAr} / ${eng.tplRu}`);
  ok(eng.date==='вторник, 15 декабря' && eng.dateAr==='15 ديسمبر 2026', `Plain dates: ${eng.date} / ${eng.dateAr}`);
  ok(eng.num==='▲ 12.5% к прошлому году', `Numbers kept in place: ${eng.num}`);
  ok(eng.name===null && eng.en===null, 'Names typed by a person stay as typed; English needs no lookup');
  // ---- UAE → Arabic, right to left ----
  const enter = id => page.evaluate(async id => { await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id===id)))); tourStep = -1; modal = null; view = 'dashboard'; render(); await new Promise(r => setTimeout(r, 60)); }, id);
  const scan = () => page.evaluate(async () => { await new Promise(r => setTimeout(r, 60)); const t = document.getElementById('app').textContent.replace(/\s+/g, ' '); return { lang: rbLang, dir: document.documentElement.getAttribute('dir') || '', html: document.documentElement.lang, ar: (t.match(/[؀-ۿ]+/g) || []).length, ru: (t.match(/[Ѐ-ӿ]+/g) || []).length, t }; });
  const pick = l => page.evaluate(async l => { document.querySelector(`.rb96-langbar [data-rb-lang="${l}"]`).click(); await new Promise(r => setTimeout(r, 60)); }, l);
  await enter('co_demo');
  let s = await scan();
  ok(s.lang==='en' && s.dir==='' && s.ar < 5 && /Dashboard/.test(s.t), 'h97: a UAE company opens in English');
  ok(await page.evaluate(() => { const b = [...document.querySelectorAll('.rb96-langbar [data-rb-lang]')].map(x => x.dataset.rbLang + (x.classList.contains('is-on') ? '*' : '')); return b.join(',')==='en*,ar'; }), 'Side menu offers English | العربية, English on');
  await pick('ar'); s = await scan();
  ok(s.lang==='ar' && s.dir==='rtl' && s.html==='ar' && s.ar > 150, `Choosing العربية: the UAE company in Arabic, right to left (${s.ar} Arabic words)`);
  ok(/لوحة التحكم/.test(s.t) && /SKm Group of Companies/.test(s.t), 'Screen titles in Arabic; company and party names unchanged');
  const views = await page.evaluate(async () => { const out = {}; for(const v of ['vat','uaecorp','payroll','einv','reports','daybook','ai']){ try{ view = v; render(); await new Promise(r => setTimeout(r, 40)); const t = document.getElementById('app').textContent; out[v] = (t.match(/[؀-ۿ]+/g) || []).length; }catch(e){ out[v] = 'ERR ' + e.message; } } view = 'dashboard'; render(); return out; });
  ok(Object.values(views).every(n => typeof n==='number' && n > 30), `Every module in Arabic: ${JSON.stringify(views)}`);
  ok(await page.evaluate(() => !!document.querySelector('.rb96-langbar [data-rb-lang="ar"].is-on') && !!document.querySelector('.rb96-langbar [data-rb-lang="en"]')), 'Arabic now marked as chosen');
  // English for this country
   await enter('co_demo'); s = await scan();
  ok(s.lang==='ar', 'Re-opening a UAE company keeps the chosen Arabic');
  await pick('en'); s = await scan();
  ok(s.lang==='en' && s.dir==='' && /Dashboard/.test(s.t) && s.ar < 5, 'English switch: back to English, left to right');
  ok(await page.evaluate(() => localStorage.getItem('rb_lang_co_united_arab_emirates')===null && localStorage.getItem('rb_lang')!=='ar'), 'English kept for UAE companies on this device; personal language setting untouched');
  await enter('co_demo'); s = await scan();
  ok(s.lang==='en', 'Re-opening a UAE company stays in English');
  await pick('ar'); s = await scan(); ok(s.lang==='ar' && s.dir==='rtl', 'Switch back to Arabic');
  // ---- Saudi → Arabic ----
  await enter('co_sademo'); s = await scan();
  ok(s.lang==='en', 'Saudi company opens in English (each country is chosen on its own)');
  await pick('ar'); s = await scan();
  ok(s.lang==='ar' && s.dir==='rtl' && s.ar > 150, `Saudi company in Arabic (${s.ar} Arabic words)`);
  const sav = await page.evaluate(async () => { const out = {}; for(const v of ['aftax','afcorp','payroll']){ try{ view = v; render(); await new Promise(r => setTimeout(r, 40)); out[v] = (document.getElementById('app').textContent.match(/[؀-ۿ]+/g) || []).length; }catch(e){ out[v] = 'ERR'; } } view = 'dashboard'; render(); return out; });
  ok(Object.values(sav).every(n => typeof n==='number' && n > 30), `Zakat & tax, company compliance and payroll in Arabic: ${JSON.stringify(sav)}`);
  // ---- Russia → Russian ----
  await enter('co_rudemo'); s = await scan();
  ok(s.lang==='en' && s.ru < 30, 'Russian company opens in English');
  await pick('ru'); s = await scan();
  ok(s.lang==='ru' && s.dir==='' && s.html==='ru' && s.ru > 150, `Russian company in Russian, left to right (${s.ru} Russian words)`);
  const ruv = await page.evaluate(async () => { const out = {}; for(const v of ['aftax','afcorp','payroll','reports']){ try{ view = v; render(); await new Promise(r => setTimeout(r, 40)); out[v] = (document.getElementById('app').textContent.match(/[Ѐ-ӿ]+/g) || []).length; }catch(e){ out[v] = 'ERR'; } } view = 'dashboard'; render(); return out; });
  ok(Object.values(ruv).every(n => typeof n==='number' && n > 30), `Taxes, compliance, payroll and reports in Russian: ${JSON.stringify(ruv)}`);
  ok(await page.evaluate(() => !!document.querySelector('.rb96-langbar [data-rb-lang="ru"].is-on')), 'Side menu shows Русский | English switch');
  // ---- AI accountant ----
  const ai = await page.evaluate(() => ({ ru: aiChatAnswer('Кто мне должен больше всех?'), ar: aiChatAnswer('من مدين لي؟'), cash: aiChatAnswer('Сколько денег на счёте?'), ctx: rbAiCtx(), li: rbAiLangInstr() }));
  ok(/owe/i.test(ai.ru.text) && !/not sure/i.test(ai.ru.text), 'AI accountant answers a Russian question (who owes me)');
  ok(/owe/i.test(ai.ar.text) && !/not sure/i.test(ai.ar.text), 'AI accountant answers an Arabic question (who owes me)');
  ok(!/not sure/i.test(ai.cash.text), 'Russian cash question understood');
  ok(/Russia/.test(ai.ctx) && !/Indian/.test(ai.ctx) && ai.li==='in Russian', `Gemini is told the country and language: “${ai.ctx}”, ${ai.li}`);
  const chat = await page.evaluate(async () => { view = 'ai'; aiTab = 'chat'; await aiChatSend('Кто мне должен?'); await new Promise(r => setTimeout(r, 80)); const log = document.getElementById('aiChatLog'); return log ? log.textContent : ''; });
  ok(/[Ѐ-ӿ]{4,}/.test(chat), 'Chat answer shown in Russian');
  // ---- other countries, company list and front page unchanged ----
  await enter('co_kedemo'); s = await scan();
  ok(s.lang==='en' && s.dir==='' && s.ar===0 && s.ru===0, 'Kenya company stays in English');
  await enter('co_skdemo'); s = await scan();
  ok(s.lang==='en' && !document_has_rb96(s), 'India company stays in English');
  await enter('co_rudemo');
  s = await page.evaluate(async () => { screen = 'gateway'; renderGateway(); await new Promise(r => setTimeout(r, 60)); return { lang: rbLang, dir: document.documentElement.getAttribute('dir') || '', ru: (document.body.innerText.match(/[Ѐ-ӿ]+/g) || []).length }; });
  ok(s.lang==='en' && s.dir==='' && s.ru===0, 'Company list goes back to English');
  // a personal Tamil choice comes back after leaving a Russian company
  s = await page.evaluate(async () => { rbSetLang('ta'); const c = companies.find(x => x.id==='co_rudemo'); await enterCompanyApp(JSON.parse(JSON.stringify(c))); tourStep = -1; modal = null; render(); const inCo = rbLang; screen = 'gateway'; renderGateway(); const back = rbLang; rbSetLang('en'); return { inCo, back }; });
  ok(s.inCo==='ru' && s.back==='ta', 'Tamil chosen for the app → Russian inside the Russian company → Tamil again on the company list');
  // off switch for the whole device
  s = await page.evaluate(async () => { localStorage.setItem('rb_co_lang', 'off'); await enterCompanyApp(JSON.parse(JSON.stringify(companies.find(x => x.id==='co_sademo')))); tourStep = -1; modal = null; render(); const l = rbLang; localStorage.removeItem('rb_co_lang'); return l; });
  ok(s==='en', 'Country language can be turned off for the device');
  ok(clean(errors).length===0, 'No page errors: ' + clean(errors).slice(0, 3).join(' | '));
  console.log(`h96 Arabic / Russian: ${pass} passed, ${fail} failed`);
  await browser.close(); process.exit(fail ? 1 : 0);
})();
function document_has_rb96(s){ return s.ar > 0 || s.ru > 0; }
