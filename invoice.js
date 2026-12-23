// The page a customer sees when a business shares an invoice link: /i/<token>
// Small on purpose: it does not load the app. It reads one record (publicInvoices/<token>) that the business's
// app writes, and shows the balance, ways to pay, and the invoice itself.
//
// Everything in that record is treated as untrusted, because any account can write one: text is only ever set as text,
// links must be https or upi, and the invoice is shown in a sandboxed frame that cannot run scripts, after cleaning.
(function () {
  'use strict';
  const PROJECT = 'reckoning-books', KEY = 'AIzaSyC7_svOCApXDaB9b2HTHPqbvY7o-oTGFh4', APPCHECK = '6Lfr4kAuAAAAAJxlaE8xhEDPBPvjJsD1ZZM7Dr_j', APP_ID = '1:800981527148:web:acb90f7a2bad2a460c4649';
  const DB = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;
  const main = document.getElementById('main');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const add = (p, ...k) => { k.forEach(c => c && p.appendChild(c)); return p; };
  const S = (v, n) => String(v == null ? '' : v).slice(0, n || 200);

  // ---- the customer's own language ----
  // Follows the browser until the customer chooses. Only the page's own words change: names, numbers and the
  // invoice itself stay exactly as the business made them. Every text below goes through t(), as text.
  const LANGS = [['en', 'English'], ['ta', 'தமிழ்'], ['hi', 'हिन्दी'], ['ar', 'العربية'], ['ru', 'Русский']];
  const WORDS = [["Opening the page…","பக்கம் திறக்கிறது…","पेज खुल रहा है…","جارٍ فتح الصفحة…","Страница открывается…"],
    ["Language","மொழி","भाषा","اللغة","Язык"],
    ["Try again","மீண்டும் முயலவும்","फिर कोशिश करें","إعادة المحاولة","Повторить"],
    ["This link is not complete","இந்த இணைப்பு முழுமையாக இல்லை","यह लिंक पूरा नहीं है","هذا الرابط غير مكتمل","Ссылка неполная"],
    ["Ask the business to send the link again.","இணைப்பை மீண்டும் அனுப்புமாறு நிறுவனத்திடம் கேளுங்கள்.","कारोबारी से लिंक फिर भेजने को कहें।","اطلب من الشركة إرسال الرابط مرة أخرى.","Попросите компанию отправить ссылку ещё раз."],
    ["This link is no longer active","இந்த இணைப்பு இப்போது செயல்பாட்டில் இல்லை","यह लिंक अब चालू नहीं है","هذا الرابط لم يعد فعّالًا","Ссылка больше не действует"],
    ["The business may have stopped sharing it. Ask them for a new link.","நிறுவனம் இதைப் பகிர்வதை நிறுத்தியிருக்கலாம். புதிய இணைப்பைக் கேளுங்கள்.","हो सकता है कारोबारी ने इसे साझा करना बंद कर दिया हो। उनसे नया लिंक माँगें।","ربما أوقفت الشركة مشاركته. اطلب منها رابطًا جديدًا.","Возможно, компания закрыла доступ. Попросите новую ссылку."],
    ["The page could not be opened","பக்கத்தைத் திறக்க முடியவில்லை","पेज नहीं खुल सका","تعذّر فتح الصفحة","Не удалось открыть страницу"],
    ["Please check your internet connection and try again.","இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.","अपना इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।","تحقق من اتصالك بالإنترنت وحاول مرة أخرى.","Проверьте подключение к интернету и повторите попытку."],
    ["Invoice {0}","இன்வாய்ஸ் {0}","इनवॉइस {0}","الفاتورة {0}","Счёт {0}"],
    ["For {0}","பெறுநர்: {0}","ग्राहक: {0}","إلى: {0}","Для: {0}"],
    ["This invoice was cancelled","இந்த இன்வாய்ஸ் ரத்து செய்யப்பட்டது","यह इनवॉइस रद्द कर दी गई है","أُلغيت هذه الفاتورة","Этот счёт отменён"],
    ["Please do not pay invoice {0}. If you have a question, contact {1}.","இன்வாய்ஸ் {0}-க்குப் பணம் செலுத்த வேண்டாம். கேள்வி இருந்தால் {1}-ஐத் தொடர்பு கொள்ளவும்.","इनवॉइस {0} का भुगतान न करें। कोई सवाल हो तो {1} से संपर्क करें।","يرجى عدم دفع الفاتورة {0}. إن كان لديك سؤال فتواصل مع {1}.","Не оплачивайте счёт {0}. Если есть вопросы, свяжитесь с {1}."],
    ["Invoice total","இன்வாய்ஸ் மொத்தம்","इनवॉइस का कुल","إجمالي الفاتورة","Сумма счёта"],
    ["Balance to pay","செலுத்த வேண்டிய தொகை","बाकी भुगतान","المبلغ المستحق","К оплате"],
    ["✓ Paid in full","✓ முழுமையாகச் செலுத்தப்பட்டது","✓ पूरा भुगतान हो गया","✓ مدفوعة بالكامل","✓ Оплачен полностью"],
    ["Overdue by {0} days","{0} நாட்கள் தாமதம்","{0} दिन की देरी","متأخرة، عدد الأيام: {0}","Просрочен, дней: {0}"],
    ["Overdue by {0} day","{0} நாள் தாமதம்","{0} दिन की देरी","متأخرة يومًا واحدًا","Просрочен, дней: {0}"],
    ["Due by {0}","கடைசித் தேதி: {0}","अंतिम तारीख: {0}","تاريخ الاستحقاق: {0}","Оплатить до {0}"],
    ["Part paid","ஒரு பகுதி செலுத்தப்பட்டது","आंशिक भुगतान","مدفوعة جزئيًا","Оплачен частично"],
    ["Not paid yet","இன்னும் செலுத்தவில்லை","अभी भुगतान नहीं हुआ","لم تُدفع بعد","Ещё не оплачен"],
    ["Invoice","இன்வாய்ஸ்","इनवॉइस","الفاتورة","Счёт"],
    ["Date","தேதி","तारीख","التاريخ","Дата"],
    ["Total","மொத்தம்","कुल","الإجمالي","Итого"],
    ["Already paid","ஏற்கனவே செலுத்தியது","पहले ही चुकाया","المدفوع","Уже оплачено"],
    ["Pay {0} online","{0} ஆன்லைனில் செலுத்தவும்","{0} ऑनलाइन भुगतान करें","ادفع {0} عبر الإنترنت","Оплатить {0} онлайн"],
    ["Pay with a UPI app","UPI ஆப் மூலம் செலுத்தவும்","UPI ऐप से भुगतान करें","ادفع بتطبيق UPI","Оплатить через приложение UPI"],
    ["Pay {0} with a UPI app","{0} UPI ஆப் மூலம் செலுத்தவும்","UPI ऐप से {0} का भुगतान करें","ادفع {0} بتطبيق UPI","Оплатить {0} через приложение UPI"],
    ["Download PDF","PDF பதிவிறக்கவும்","PDF डाउनलोड करें","تنزيل PDF","Скачать PDF"],
    ["Download statement","கணக்கு அறிக்கையைப் பதிவிறக்கவும்","खाता विवरण डाउनलोड करें","تنزيل كشف الحساب","Скачать выписку"],
    ["Making the PDF…","PDF உருவாகிறது…","PDF बन रही है…","جارٍ إنشاء ملف PDF…","Создаём PDF…"],
    ["The PDF could not be made. Please check your internet connection and try again.","PDF உருவாக்க முடியவில்லை. இணைய இணைப்பைச் சரிபார்த்து மீண்டும் முயலவும்.","PDF नहीं बन सकी। अपना इंटरनेट कनेक्शन जाँचें और फिर कोशिश करें।","تعذّر إنشاء ملف PDF. تحقق من اتصالك بالإنترنت وحاول مرة أخرى.","Не удалось создать PDF. Проверьте подключение к интернету и повторите попытку."],
    ["Online payment opens {0}, chosen by {1}.","ஆன்லைன் கட்டணம் {1} தேர்ந்தெடுத்த {0} தளத்தில் திறக்கும்.","ऑनलाइन भुगतान {0} पर खुलेगा, जिसे {1} ने चुना है।","يفتح الدفع عبر الإنترنت موقع {0} الذي اختارته {1}.","Онлайн-оплата откроется на сайте {0}, который выбрала компания {1}."],
    ["Pay by UPI","UPI மூலம் செலுத்தவும்","UPI से भुगतान","الدفع عبر UPI","Оплата через UPI"],
    ["On a computer? Scan this with the UPI app on your phone.","கணினியில் பார்க்கிறீர்களா? உங்கள் ஃபோனில் உள்ள UPI ஆப் மூலம் இதை ஸ்கேன் செய்யவும்.","कंप्यूटर पर हैं? अपने फ़ोन के UPI ऐप से इसे स्कैन करें।","تستخدم الكمبيوتر؟ امسح الرمز بتطبيق UPI على هاتفك.","Вы за компьютером? Отсканируйте код приложением UPI на телефоне."],
    ["UPI QR code","UPI QR குறியீடு","UPI QR कोड","رمز QR للدفع عبر UPI","QR-код UPI"],
    ["Pay by bank transfer","வங்கிப் பரிமாற்றம் மூலம் செலுத்தவும்","बैंक ट्रांसफ़र से भुगतान","الدفع بتحويل مصرفي","Оплата банковским переводом"],
    ["Use {0} as the reference.","குறிப்பாக {0} என்று எழுதவும்.","संदर्भ में {0} लिखें।","اكتب {0} كمرجع للتحويل.","В назначении платежа укажите {0}."],
    ["Use “{0}” as the reference.","குறிப்பாக “{0}” என்று எழுதவும்.","संदर्भ में “{0}” लिखें।","اكتب “{0}” كمرجع للتحويل.","В назначении платежа укажите “{0}”."],
    ["Balance","நிலுவை","बाकी","المتبقي","Остаток"],
    ["Your other unpaid invoices","செலுத்தப்படாத உங்கள் மற்ற இன்வாய்ஸ்கள்","आपकी अन्य बकाया इनवॉइस","فواتيرك الأخرى غير المدفوعة","Другие неоплаченные счета"],
    ["Total to pay on all invoices: {0}","எல்லா இன்வாய்ஸ்களுக்கும் செலுத்த வேண்டிய மொத்தம்: {0}","सभी इनवॉइस पर कुल बाकी: {0}","إجمالي المستحق على كل الفواتير: {0}","Всего к оплате по всем счетам: {0}"],
    ["Your account","உங்கள் கணக்கு","आपका खाता","حسابك","Ваш счёт"],
    ["You have paid ahead","முன்கூட்டியே செலுத்தியுள்ளீர்கள்","आपने अग्रिम भुगतान किया है","لديك رصيد مدفوع مقدمًا","У вас есть аванс"],
    ["✓ Nothing to pay","✓ செலுத்த எதுவும் இல்லை","✓ कुछ बाकी नहीं","✓ لا شيء مستحق","✓ Платить нечего"],
    ["✓ All paid","✓ அனைத்தும் செலுத்தப்பட்டது","✓ सब चुका दिया","✓ كل شيء مدفوع","✓ Всё оплачено"],
    ["{0} invoices overdue","{0} இன்வாய்ஸ்கள் தாமதம்","{0} इनवॉइस की तारीख निकल गई","فواتير متأخرة: {0}","Просрочено счетов: {0}"],
    ["{0} invoice overdue","{0} இன்வாய்ஸ் தாமதம்","{0} इनवॉइस की तारीख निकल गई","فاتورة واحدة متأخرة","Просрочено счетов: {0}"],
    ["{0} unpaid invoices","செலுத்தப்படாத இன்வாய்ஸ்கள்: {0}","{0} इनवॉइस बकाया","فواتير غير مدفوعة: {0}","Неоплаченных счетов: {0}"],
    ["{0} unpaid invoice","செலுத்தப்படாத இன்வாய்ஸ்: {0}","{0} इनवॉइस बकाया","فاتورة واحدة غير مدفوعة","Неоплаченных счетов: {0}"],
    ["As on","தேதி நிலவரப்படி","इस तारीख तक","كما في","На дату"],
    ["Overdue","தாமதம்","देरी से","متأخرة","Просрочен"],
    ["Earlier balance","முந்தைய நிலுவை","पिछला बकाया","رصيد سابق","Прежний остаток"],
    ["Your points","உங்கள் புள்ளிகள்","आपके पॉइंट","نقاطك","Ваши баллы"],
    ["Points are worth","புள்ளிகளின் மதிப்பு","पॉइंट का मूल्य","قيمة النقاط","Стоимость баллов"],
    ["Paid","செலுத்தப்பட்டது","भुगतान हुआ","مدفوعة","Оплачен"],
    ["Show all {0}","அனைத்தையும் காட்டு ({0})","सभी {0} दिखाएँ","عرض الكل ({0})","Показать все ({0})"],
    ["due {0}","கடைசித் தேதி {0}","अंतिम तारीख {0}","الاستحقاق {0}","оплатить до {0}"],
    ["Open this invoice","இந்த இன்வாய்ஸைத் திறக்கவும்","यह इनवॉइस खोलें","فتح هذه الفاتورة","Открыть этот счёт"],
    ["To pay","செலுத்த வேண்டியவை","भुगतान करना है","للدفع","К оплате"],
    ["Paid invoices","செலுத்திய இன்வாய்ஸ்கள்","चुकाई गई इनवॉइस","الفواتير المدفوعة","Оплаченные счета"],
    ["{0} older paid invoices are not listed.","செலுத்திய {0} பழைய இன்வாய்ஸ்கள் இங்கே காட்டப்படவில்லை.","{0} पुरानी चुकाई गई इनवॉइस यहाँ नहीं दिखाई गईं।","لا تظهر هنا الفواتير المدفوعة الأقدم، وعددها {0}.","Более старые оплаченные счета не показаны: {0}."],
    ["Your payments","உங்கள் கட்டணங்கள்","आपके भुगतान","مدفوعاتك","Ваши платежи"],
    ["Payment received","பணம் பெறப்பட்டது","भुगतान मिला","دفعة مستلمة","Платёж получен"],
    ["Return or credit","திருப்பியனுப்பியது அல்லது வரவு","वापसी या क्रेडिट","مرتجع أو رصيد دائن","Возврат или зачёт"],
    ["Adjustment","சரிசெய்தல்","समायोजन","تسوية","Корректировка"],
    ["There are no invoices on this account yet.","இந்தக் கணக்கில் இன்னும் இன்வாய்ஸ்கள் இல்லை.","इस खाते में अभी कोई इनवॉइस नहीं है।","لا توجد فواتير في هذا الحساب بعد.","По этому счёту пока нет документов."],
    ["Statement","கணக்கு அறிக்கை","खाता विवरण","كشف الحساب","Выписка"],
    ["This page is from {0}. It never asks for a password, PIN or card number. If you were not expecting it, contact them before you pay.","இந்தப் பக்கம் {0} அனுப்பியது. இது கடவுச்சொல், PIN, கார்டு எண் எதையும் ஒருபோதும் கேட்காது. இதை நீங்கள் எதிர்பார்க்கவில்லை என்றால், பணம் செலுத்தும் முன் அவர்களைத் தொடர்பு கொள்ளவும்.","यह पेज {0} की ओर से है। यह कभी पासवर्ड, PIN या कार्ड नंबर नहीं माँगता। अगर आपको इसकी उम्मीद नहीं थी, तो भुगतान से पहले उनसे संपर्क करें।","هذه الصفحة من {0}. لا تطلب أبدًا كلمة مرور أو رقمًا سريًا أو رقم بطاقة. إن لم تكن تتوقعها فتواصل معهم قبل الدفع.","Эта страница от {0}. Здесь никогда не спрашивают пароль, PIN или номер карты. Если вы её не ждали, свяжитесь с ними до оплаты."],
    ["Page made with ","இந்தப் பக்கத்தை உருவாக்கியது: ","यह पेज इससे बना है: ","أُنشئت هذه الصفحة بواسطة ","Страница создана в "],
    ["Invoice made with ","இந்த இன்வாய்ஸை உருவாக்கியது: ","यह इनवॉइस इससे बनी है: ","أُنشئت هذه الفاتورة بواسطة ","Счёт создан в "]];
  const store = (v) => { try { if (v) localStorage.setItem('rb_page_lang', v); return localStorage.getItem('rb_page_lang'); } catch (e) { return ''; } };
  const known = x => LANGS.some(l => l[0] === x) ? x : '';
  let lang = known(store()) || (navigator.languages || [navigator.language || 'en']).map(x => known(String(x).slice(0, 2).toLowerCase())).find(Boolean) || 'en';
  const DICT = new Map(WORDS.map(r => [r[0], r]));
  const t = (en, ...v) => { const r = DICT.get(en), i = LANGS.findIndex(l => l[0] === lang), s = (i > 0 && r && r[i]) || en; return s.replace(/\{(\d)\}/g, (m, n) => lang === 'ar' ? '\u2068' + v[n] + '\u2069' : v[n]); }; // the marks keep a Latin name or amount in order inside Arabic
  // a date the business's app wrote as "05 Apr 2026", in the page's language
  const day = x => { const s = S(x, 30), m = /^(\d{1,2}) ([A-Z][a-z]{2})[a-z]* (\d{4})$/.exec(s), i = m ? 'JanFebMarAprMayJunJulAugSepOctNovDec'.indexOf(m[2]) : -1; if (lang === 'en' || i < 0 || i % 3) return s; try { return new Intl.DateTimeFormat(lang + '-u-nu-latn-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+m[3], i / 3, +m[1]))); } catch (e) { return s; } };
  const dress = () => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; };
  let again = null; // draws the current page once more
  function picker() {
    const l = el('label', 'lang'), s = el('select'); s.setAttribute('aria-label', t('Language')); LANGS.forEach(([v, n]) => { const o = el('option', '', n); o.value = v; o.lang = v; o.selected = v === lang; s.appendChild(o); });
    s.onchange = () => { lang = known(s.value) || 'en'; store(lang); dress(); if (again) again(); const n = main.querySelector('.lang select'); if (n) n.focus(); }; const g = el('span', '', '🌐'); g.setAttribute('aria-hidden', 'true'); return add(l, g, s);
  }
  const say = (title, text, retry) => { again = () => say(title, text, retry); main.replaceChildren(picker()); const c = add(el('div', 'card msg'), el('h1', '', t(title)), el('p', 't', t(text))); if (retry) { const b = el('button', 'btn', t('Try again')); b.style.marginTop = '16px'; b.onclick = () => location.reload(); c.appendChild(b); } main.appendChild(c); };
  const token = (location.pathname.match(/^\/i\/([A-Za-z0-9]{32,64})\/?$/) || [])[1];

  const plain = v => { if (!v) return null; if ('stringValue' in v) return v.stringValue; if ('integerValue' in v) return Number(v.integerValue); if ('doubleValue' in v) return v.doubleValue; if ('booleanValue' in v) return v.booleanValue; if ('timestampValue' in v) return v.timestampValue; if ('arrayValue' in v) return (v.arrayValue.values || []).map(plain); if ('mapValue' in v) return fields(v.mapValue.fields); return null; };
  const fields = f => { const o = {}; for (const k in f || {}) o[k] = plain(f[k]); return o; };
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('load')); document.head.appendChild(s); });
  // Only used if the project starts to insist on App Check for the database.
  async function checkToken() {
    const V = 'https://www.gstatic.com/firebasejs/10.14.1/'; await load(V + 'firebase-app-compat.js'); await load(V + 'firebase-app-check-compat.js');
    const app = firebase.initializeApp({ apiKey: KEY, projectId: PROJECT, appId: APP_ID }); app.appCheck().activate(new firebase.appCheck.ReCaptchaEnterpriseProvider(APPCHECK), false);
    return (await app.appCheck().getToken(false)).token;
  }
  let extra = {};
  const get = () => fetch(`${DB}/publicInvoices/${token}?key=${KEY}`, { headers: extra, cache: 'no-store' });
  // Tells the business when the invoice was last opened (the time only — nothing about the customer).
  const seen = () => { const w = { writes: [{ transform: { document: `projects/${PROJECT}/databases/(default)/documents/publicInvoices/${token}`, fieldTransforms: [{ fieldPath: 'seenAt', setToServerValue: 'REQUEST_TIME' }] } }] };
    fetch(`${DB}:commit?key=${KEY}`, { method: 'POST', headers: { ...extra, 'content-type': 'application/json' }, body: JSON.stringify(w), keepalive: true }).catch(() => {}); };

  const httpsLink = u => { try { const x = new URL(S(u, 500)); return x.protocol === 'https:' && !x.username ? x : null; } catch (e) { return null; } };
  const upiLink = u => /^upi:\/\/pay\?[\w%.@=&+*'()~!-]+$/.test(S(u, 1000)) ? S(u, 1000) : '';
  function clean(html) {
    const d = new DOMParser().parseFromString(S(html, 1e6), 'text/html');
    d.querySelectorAll('script,iframe,object,embed,form,base,link,meta,frame,portal,template').forEach(e => e.remove());
    d.querySelectorAll('*').forEach(e => { for (const a of [...e.attributes]) { const n = a.name.toLowerCase(), v = a.value.replace(/[\s\u0000-\u001f]/g, '').toLowerCase(); if (n.startsWith('on') || n === 'srcdoc' || (/^(href|src|xlink:href|action|formaction)$/.test(n) && /^(javascript|vbscript|data:text)/.test(v))) e.removeAttribute(a.name); } });
    d.querySelectorAll('a').forEach(a => a.removeAttribute('href'));
    return '<!doctype html>' + d.documentElement.outerHTML;
  }

  let frame = null;
  // the PDF maker knows only plain rgb() colours; the invoice's tints come back as color(srgb …)
  function plainColours(doc) {
    const fix = v => v.replace(/color\(srgb\s+([-\d.e]+)\s+([-\d.e]+)\s+([-\d.e]+)(?:\s*\/\s*([-\d.e%]+))?\)/g, (m, r, g, b, a) => { const c = x => Math.max(0, Math.min(255, Math.round(parseFloat(x) * 255))); return `rgba(${c(r)}, ${c(g)}, ${c(b)}, ${a == null ? 1 : /%$/.test(a) ? parseFloat(a) / 100 : parseFloat(a)})`; });
    const P = ['color', 'background-color', 'border-top-color', 'border-right-color', 'border-bottom-color', 'border-left-color', 'box-shadow', 'background-image', 'fill', 'stroke'];
    doc.querySelectorAll('*').forEach(e => { const cs = doc.defaultView.getComputedStyle(e); for (const p of P) { const v = cs.getPropertyValue(p); if (v && v.includes('color(')) e.style.setProperty(p, fix(v), 'important'); } });
  }
  async function pdf(name) {
    const C = 'https://cdnjs.cloudflare.com/ajax/libs/'; if (!window.html2canvas) await load(C + 'html2canvas/1.4.1/html2canvas.min.js'); if (!window.jspdf) await load(C + 'jspdf/2.5.1/jspdf.umd.min.js');
    const doc = frame.contentDocument, body = doc.body, w = frame.style.width; frame.style.width = '794px'; await new Promise(r => setTimeout(r, 80)); plainColours(doc);
    try {
      const cv = await window.html2canvas(body, { scale: 2, backgroundColor: '#ffffff', width: 794, windowWidth: 794, height: Math.max(body.scrollHeight, 400), logging: false });
      const p = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true }), pw = p.internal.pageSize.getWidth(), ph = p.internal.pageSize.getHeight(), step = Math.floor(cv.width * ph / pw);
      for (let y = 0, n = 0; y < cv.height; y += step, n++) { const s = document.createElement('canvas'); s.width = cv.width; s.height = Math.min(step, cv.height - y); s.getContext('2d').drawImage(cv, 0, y, cv.width, s.height, 0, 0, cv.width, s.height); if (n) p.addPage(); p.addImage(s.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, pw, s.height * pw / cv.width); }
      p.save(name);
    } finally { frame.style.width = w; }
  }

  function show(d) {
    again = () => show(d); main.replaceChildren(picker()); document.title = `${t('Invoice {0}', S(d.no, 60))} — ${S(d.co, 100)}`;
    const head = add(el('header'), el('p', 'from', S(d.co, 120)), el('p', 'to', t('For {0}', S(d.to, 120)))); main.appendChild(head);
    if (d.status === 'account') return account(d);
    if (d.status === 'cancelled') { main.appendChild(add(el('div', 'card msg'), el('h1', '', t('This invoice was cancelled')), el('p', 't', t('Please do not pay invoice {0}. If you have a question, contact {1}.', S(d.no, 60), S(d.co, 120))))); foot(d); return; }
    const due = Number(d.due) || 0, total = Number(d.total) || 0, paid = due <= 0, days = d.dueDate ? Math.round((new Date(new Date().toLocaleDateString('en-CA')) - new Date(S(d.dueDate, 10))) / 864e5) : null;
    const card = el('section', 'card'), left = add(el('div'), el('p', 'lab', t(paid ? 'Invoice total' : 'Balance to pay')), el('h1', 'big', S(paid ? d.totalT : d.dueT, 40)));
    left.appendChild(paid ? el('span', 'chip ok', t('✓ Paid in full')) : days > 0 ? el('span', 'chip late', t(days === 1 ? 'Overdue by {0} day' : 'Overdue by {0} days', days)) : el('span', 'chip due', d.dueDateT ? t('Due by {0}', day(d.dueDateT)) : t(due < total ? 'Part paid' : 'Not paid yet')));
    const f = el('dl', 'facts'); [['Invoice', d.no], ['Date', day(d.dateT)], ['Total', d.totalT], due < total && !paid ? ['Already paid', d.paidT] : null].forEach(r => r && add(f, el('dt', '', t(r[0])), el('dd', '', S(r[1], 60))));
    card.appendChild(add(el('div', 'top'), left, f));
    const acts = el('div', 'acts'), upi = paid ? '' : upiLink(d.upi), link = paid ? null : httpsLink(d.link);
    const btn = (t, cls, href) => { const a = el('a', 'btn ' + cls, t); a.href = href; a.rel = 'noopener noreferrer'; return a; };
    if (link) { const a = btn(t('Pay {0} online', S(d.dueT, 40)), 'go', link.href); a.target = '_blank'; acts.appendChild(a); }
    if (upi) acts.appendChild(btn(link ? t('Pay with a UPI app') : t('Pay {0} with a UPI app', S(d.dueT, 40)), link ? '' : 'go', upi));
    const dl = el('button', 'btn', t('Download PDF')); dl.type = 'button'; acts.appendChild(dl); card.appendChild(acts);
    const note = el('p', 't'); note.setAttribute('role', 'status'); note.style.marginTop = '10px'; if (link) note.textContent = t('Online payment opens {0}, chosen by {1}.', link.hostname, S(d.co, 120)); card.appendChild(note); main.appendChild(card);
    if (!paid && (upi || d.bank)) {
      const c = el('section', 'card'), r = el('div'); if (upi) { const id = (upi.match(/[?&]pa=([^&]+)/) || [])[1]; add(r, el('h2', '', t('Pay by UPI')), el('p', 't', t('On a computer? Scan this with the UPI app on your phone.'))); if (id) add(r, el('code', '', decodeURIComponent(id))); }
      if (d.bank) { const h = el('h2', '', t('Pay by bank transfer')); if (upi) h.style.marginTop = '14px'; add(r, h, el('p', 'pre', S(d.bank, 1000)), el('p', 't', t('Use {0} as the reference.', S(d.no, 60)))); }
      if (upi && /^<svg[\s\S]*<\/svg>$/.test(S(d.qr, 200000))) { const i = new Image(); i.alt = t('UPI QR code'); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d.qr); c.appendChild(add(el('div', 'pay'), add(el('div', 'qr'), i), r)); } else c.appendChild(r);
      main.appendChild(c);
    }
    const others = Array.isArray(d.others) ? d.others.slice(0, 50) : [];
    if (others.length) { const tb = el('table'); tb.appendChild(add(el('tr'), el('th', '', t('Invoice')), el('th', '', t('Date')), el('th', '', t('Balance')))); others.forEach(o => o && tb.appendChild(add(el('tr'), el('td', '', S(o.no, 60)), el('td', '', day(o.dateT)), el('td', '', S(o.dueT, 40))))); main.appendChild(add(el('section', 'card'), el('h2', '', t('Your other unpaid invoices')), tb)); if (d.allDueT) main.lastChild.appendChild(el('p', 't', t('Total to pay on all invoices: {0}', S(d.allDueT, 40)))); }
    const paper = el('div', 'paper'); frame = document.createElement('iframe'); frame.title = t('Invoice {0}', S(d.no, 60)); frame.setAttribute('sandbox', 'allow-same-origin'); // no scripts, forms, pop-ups or navigation
    const fit = () => { try { frame.style.height = '300px'; frame.style.height = frame.contentDocument.documentElement.scrollHeight + 'px'; } catch (e) {} }; frame.onload = () => { fit(); setTimeout(fit, 300); }; frame.srcdoc = clean(d.html); paper.appendChild(frame); main.appendChild(paper); addEventListener('resize', fit);
    dl.onclick = async () => { dl.disabled = true; dl.textContent = t('Making the PDF…'); try { await pdf(`Invoice-${S(d.no, 60).replace(/[^\w.-]+/g, '-')}.pdf`); } catch (e) { note.textContent = t('The PDF could not be made. Please check your internet connection and try again.'); } dl.disabled = false; dl.textContent = t('Download PDF'); };
    foot(d);
  }
  // One customer's whole account: what they owe, every invoice, and their payments.
  function account(d) {
    document.title = `${t('Your account')} — ${S(d.co, 100)}`;
    const all = (Array.isArray(d.others) ? d.others : []).filter(o => o && typeof o === 'object').slice(0, 400), pick = k => all.filter(o => o.k === k), inv = pick('i'), pays = pick('p'), pts = pick('pts')[0], open = pick('o')[0], more = pick('m')[0];
    const due = Number(d.due) || 0, ahead = !!d.paidT, unpaid = inv.filter(o => o.st !== 'paid'), late = inv.filter(o => o.st === 'late');
    const card = el('section', 'card'), left = add(el('div'), el('p', 'lab', t(ahead ? 'You have paid ahead' : 'Balance to pay')), el('h1', 'big', S(ahead ? d.paidT : d.dueT, 40)));
    left.appendChild(due <= 0 ? el('span', 'chip ok', t(ahead ? '✓ Nothing to pay' : '✓ All paid')) : late.length ? el('span', 'chip late', t(late.length === 1 ? '{0} invoice overdue' : '{0} invoices overdue', late.length)) : el('span', 'chip due', t(unpaid.length === 1 ? '{0} unpaid invoice' : '{0} unpaid invoices', unpaid.length)));
    const f = el('dl', 'facts'); [['As on', day(d.dateT)], late.length ? ['Overdue', d.allDueT] : null, open ? ['Earlier balance', open.amtT] : null, pts ? ['Your points', `${Number(pts.n) || 0}`] : null, pts && Number(pts.n) > 0 ? ['Points are worth', pts.amtT] : null].forEach(r => r && add(f, el('dt', '', t(r[0])), el('dd', '', S(r[1], 60))));
    card.appendChild(add(el('div', 'top'), left, f));
    const acts = el('div', 'acts'), upi = due > 0 ? upiLink(d.upi) : '', link = due > 0 ? httpsLink(d.link) : null, btn = (t, cls, href) => { const a = el('a', 'btn ' + cls, t); a.href = href; a.rel = 'noopener noreferrer'; return a; };
    if (link) { const a = btn(t('Pay {0} online', S(d.dueT, 40)), 'go', link.href); a.target = '_blank'; acts.appendChild(a); }
    if (upi) acts.appendChild(btn(link ? t('Pay with a UPI app') : t('Pay {0} with a UPI app', S(d.dueT, 40)), link ? '' : 'go', upi));
    const dl = el('button', 'btn', t('Download statement')); dl.type = 'button'; acts.appendChild(dl); card.appendChild(acts);
    const note = el('p', 't'); note.setAttribute('role', 'status'); note.style.marginTop = '10px'; if (link) note.textContent = t('Online payment opens {0}, chosen by {1}.', link.hostname, S(d.co, 120)); card.appendChild(note); main.appendChild(card);
    if (upi || (due > 0 && d.bank)) {
      const c = el('section', 'card'), r = el('div'); if (upi) { const id = (upi.match(/[?&]pa=([^&]+)/) || [])[1]; add(r, el('h2', '', t('Pay by UPI')), el('p', 't', t('On a computer? Scan this with the UPI app on your phone.'))); let pa = ''; try { pa = decodeURIComponent(id || ''); } catch (e) {} if (pa) add(r, el('code', '', pa)); }
      if (d.bank) { const h = el('h2', '', t('Pay by bank transfer')); if (upi) h.style.marginTop = '14px'; add(r, h, el('p', 'pre', S(d.bank, 1000)), el('p', 't', t('Use “{0}” as the reference.', S(d.to, 60)))); }
      if (upi && /^<svg[\s\S]*<\/svg>$/.test(S(d.qr, 200000))) { const i = new Image(); i.alt = t('UPI QR code'); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d.qr); c.appendChild(add(el('div', 'pay'), add(el('div', 'qr'), i), r)); } else c.appendChild(r);
      main.appendChild(c);
    }
    const CH = { paid: ['ok', 'Paid'], part: ['due', 'Part paid'], due: ['due', 'Not paid yet'], late: ['late', 'Overdue'] };
    const list = (title, rows, shown) => { if (!rows.length) return; const c = add(el('section', 'card'), el('h2', '', title)); const box = el('div', 'rows'); c.appendChild(box); const put = n => { box.replaceChildren(...rows.slice(0, n)); }; put(shown); if (rows.length > shown) { const b = el('button', 'btn', t('Show all {0}', rows.length)); b.type = 'button'; b.style.marginTop = '12px'; b.onclick = () => { put(rows.length); b.remove(); }; c.appendChild(b); } main.appendChild(c); return c; };
    const row = o => { const x = el('details', 'inv'), sm = el('summary'), h = CH[o.st] || CH.due; add(sm, add(el('span', 'a'), el('b', '', S(o.no, 60)), el('small', '', day(o.dateT) + (o.by ? ' · ' + t('due {0}', day(o.by)) : ''))), add(el('span', 'b'), el('b', '', S(o.st === 'paid' ? o.totalT : o.dueT, 40)), el('span', 'chip ' + h[0], t(h[1])))); x.appendChild(sm);
      const its = Array.isArray(o.its) ? o.its.slice(0, 20) : [], tb = el('table'); its.forEach(i => i && typeof i === 'object' && tb.appendChild(add(el('tr'), el('td', '', S(i.n, 80)), el('td', '', '× ' + S(i.q, 20)), el('td', '', S(i.a, 40))))); tb.appendChild(add(el('tr'), el('td', '', t('Invoice total')), el('td'), el('td', '', S(o.totalT, 40)))); x.appendChild(tb);
      if (/^[A-Za-z0-9]{40}$/.test(S(o.l, 60))) { const a = el('a', 'btn', t('Open this invoice')); a.href = '/i/' + o.l; a.style.marginTop = '10px'; x.appendChild(a); } return x; };
    list(t('To pay'), unpaid.map(row), 30); const c2 = list(t('Paid invoices'), inv.filter(o => o.st === 'paid').map(row), 10); if (more && c2) c2.appendChild(el('p', 't', t('{0} older paid invoices are not listed.', Number(more.n) || 0)));
    list(t('Your payments'), pays.map(o => add(el('div', 'inv pays'), add(el('span', 'a'), el('b', '', t(S(o.how, 60))), el('small', '', day(o.dateT))), add(el('span', 'b'), el('b', '', S(o.amtT, 40))))), 10);
    if (!inv.length && !pays.length) main.appendChild(add(el('section', 'card msg'), el('p', 't', t('There are no invoices on this account yet.'))));
    const hold = el('div', 'hold'); frame = document.createElement('iframe'); frame.title = t('Statement'); frame.setAttribute('sandbox', 'allow-same-origin'); frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1; frame.srcdoc = clean(d.html); hold.appendChild(frame); main.appendChild(hold);
    dl.onclick = async () => { dl.disabled = true; dl.textContent = t('Making the PDF…'); try { await pdf(`Statement-${S(d.co, 60).replace(/[^\w.-]+/g, '-')}.pdf`); } catch (e) { note.textContent = t('The PDF could not be made. Please check your internet connection and try again.'); } dl.disabled = false; dl.textContent = t('Download statement'); };
    foot(d);
  }
  function foot(d) {
    const p = el('p', 'foot', t('This page is from {0}. It never asks for a password, PIN or card number. If you were not expecting it, contact them before you pay.', S(d.co, 120).replace(/\.$/, ''))), b = el('p', 'foot'), a = el('a', '', 'The Reckoning Books'); a.href = '/'; add(b, document.createTextNode(t(d.status === 'account' ? 'Page made with ' : 'Invoice made with ')), a); add(main, p, b);
  }

  dress(); { const h = main.querySelector('h1'); if (h) h.textContent = t('Opening the page…'); }
  (async () => {
    if (!token) return say('This link is not complete', 'Ask the business to send the link again.');
    try {
      let r = await get();
      if (r.status === 403 || r.status === 401) { extra = { 'X-Firebase-AppCheck': await checkToken() }; r = await get(); }
      if (r.status === 404) return say('This link is no longer active', 'The business may have stopped sharing it. Ask them for a new link.');
      if (!r.ok) throw new Error('status ' + r.status);
      show(fields((await r.json()).fields)); seen();
    } catch (e) { say('The page could not be opened', 'Please check your internet connection and try again.', true); }
  })();
})();
