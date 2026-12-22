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
  const say = (title, text, again) => { main.replaceChildren(); const c = add(el('div', 'card msg'), el('h1', '', title), el('p', 't', text)); if (again) { const b = el('button', 'btn', 'Try again'); b.style.marginTop = '16px'; b.onclick = () => location.reload(); c.appendChild(b); } main.appendChild(c); };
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

  const S = (v, n) => String(v == null ? '' : v).slice(0, n || 200);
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
    main.replaceChildren(); document.title = `Invoice ${S(d.no, 60)} — ${S(d.co, 100)}`;
    const head = add(el('header'), el('p', 'from', S(d.co, 120)), el('p', 'to', 'For ' + S(d.to, 120))); main.appendChild(head);
    if (d.status === 'cancelled') { main.appendChild(add(el('div', 'card msg'), el('h1', '', 'This invoice was cancelled'), el('p', 't', `Please do not pay invoice ${S(d.no, 60)}. If you have a question, contact ${S(d.co, 120)}.`))); foot(d); return; }
    const due = Number(d.due) || 0, total = Number(d.total) || 0, paid = due <= 0, days = d.dueDate ? Math.round((new Date(new Date().toLocaleDateString('en-CA')) - new Date(S(d.dueDate, 10))) / 864e5) : null;
    const card = el('section', 'card'), left = add(el('div'), el('p', 'lab', paid ? 'Invoice total' : 'Balance to pay'), el('h1', 'big', S(paid ? d.totalT : d.dueT, 40)));
    left.appendChild(paid ? el('span', 'chip ok', '✓ Paid in full') : days > 0 ? el('span', 'chip late', `Overdue by ${days} day${days === 1 ? '' : 's'}`) : el('span', 'chip due', d.dueDateT ? `Due by ${S(d.dueDateT, 30)}` : due < total ? 'Part paid' : 'Not paid yet'));
    const f = el('dl', 'facts'); [['Invoice', d.no], ['Date', d.dateT], ['Total', d.totalT], due < total && !paid ? ['Already paid', d.paidT] : null].forEach(r => r && add(f, el('dt', '', r[0]), el('dd', '', S(r[1], 60))));
    card.appendChild(add(el('div', 'top'), left, f));
    const acts = el('div', 'acts'), upi = paid ? '' : upiLink(d.upi), link = paid ? null : httpsLink(d.link);
    const btn = (t, cls, href) => { const a = el('a', 'btn ' + cls, t); a.href = href; a.rel = 'noopener noreferrer'; return a; };
    if (link) { const a = btn(`Pay ${S(d.dueT, 40)} online`, 'go', link.href); a.target = '_blank'; acts.appendChild(a); }
    if (upi) acts.appendChild(btn(link ? 'Pay with a UPI app' : `Pay ${S(d.dueT, 40)} with a UPI app`, link ? '' : 'go', upi));
    const dl = el('button', 'btn', 'Download PDF'); dl.type = 'button'; acts.appendChild(dl); card.appendChild(acts);
    const note = el('p', 't'); note.setAttribute('role', 'status'); note.style.marginTop = '10px'; if (link) note.textContent = `Online payment opens ${link.hostname}, chosen by ${S(d.co, 120)}.`; card.appendChild(note); main.appendChild(card);
    if (!paid && (upi || d.bank)) {
      const c = el('section', 'card'), r = el('div'); if (upi) { const id = (upi.match(/[?&]pa=([^&]+)/) || [])[1]; add(r, el('h2', '', 'Pay by UPI'), el('p', 't', 'On a computer? Scan this with the UPI app on your phone.')); if (id) add(r, el('code', '', decodeURIComponent(id))); }
      if (d.bank) { const h = el('h2', '', 'Pay by bank transfer'); if (upi) h.style.marginTop = '14px'; add(r, h, el('p', 'pre', S(d.bank, 1000)), el('p', 't', `Use ${S(d.no, 60)} as the reference.`)); }
      if (upi && /^<svg[\s\S]*<\/svg>$/.test(S(d.qr, 200000))) { const i = new Image(); i.alt = 'UPI QR code'; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(d.qr); c.appendChild(add(el('div', 'pay'), add(el('div', 'qr'), i), r)); } else c.appendChild(r);
      main.appendChild(c);
    }
    const others = Array.isArray(d.others) ? d.others.slice(0, 50) : [];
    if (others.length) { const t = el('table'); t.appendChild(add(el('tr'), el('th', '', 'Invoice'), el('th', '', 'Date'), el('th', '', 'Balance'))); others.forEach(o => o && t.appendChild(add(el('tr'), el('td', '', S(o.no, 60)), el('td', '', S(o.dateT, 30)), el('td', '', S(o.dueT, 40))))); main.appendChild(add(el('section', 'card'), el('h2', '', 'Your other unpaid invoices'), t)); if (d.allDueT) main.lastChild.appendChild(el('p', 't', `Total to pay on all invoices: ${S(d.allDueT, 40)}`)); }
    const paper = el('div', 'paper'); frame = document.createElement('iframe'); frame.title = `Invoice ${S(d.no, 60)}`; frame.setAttribute('sandbox', 'allow-same-origin'); // no scripts, forms, pop-ups or navigation
    const fit = () => { try { frame.style.height = '300px'; frame.style.height = frame.contentDocument.documentElement.scrollHeight + 'px'; } catch (e) {} }; frame.onload = () => { fit(); setTimeout(fit, 300); }; frame.srcdoc = clean(d.html); paper.appendChild(frame); main.appendChild(paper); addEventListener('resize', fit);
    dl.onclick = async () => { dl.disabled = true; dl.textContent = 'Making the PDF…'; try { await pdf(`Invoice-${S(d.no, 60).replace(/[^\w.-]+/g, '-')}.pdf`); } catch (e) { note.textContent = 'The PDF could not be made. Please check your internet connection and try again.'; } dl.disabled = false; dl.textContent = 'Download PDF'; };
    foot(d);
  }
  function foot(d) {
    const p = el('p', 'foot', `This page is from ${S(d.co, 120)}. It never asks for a password, PIN or card number. If you were not expecting it, contact them before you pay.`), b = el('p', 'foot'), a = el('a', '', 'The Reckoning Books'); a.href = '/'; add(b, document.createTextNode('Invoice made with '), a); add(main, p, b);
  }

  (async () => {
    if (!token) return say('This link is not complete', 'Ask the business to send the invoice link again.');
    try {
      let r = await get();
      if (r.status === 403 || r.status === 401) { extra = { 'X-Firebase-AppCheck': await checkToken() }; r = await get(); }
      if (r.status === 404) return say('This invoice link is no longer active', 'The business may have stopped sharing it. Ask them for a new link.');
      if (!r.ok) throw new Error('status ' + r.status);
      show(fields((await r.json()).fields)); seen();
    } catch (e) { say('The invoice could not be opened', 'Please check your internet connection and try again.', true); }
  })();
})();
