// Made by server/extract.js from index.html. Do not change it here.
module.exports = function(ctx, state, currentCompany, currentUser){
const rbRealDate = d => typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + 'T00:00:00Z')) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10)===d;
const rbBeforeBooks = d => !!(d && currentCompany && currentCompany.booksFrom && d < currentCompany.booksFrom);
const rbDate = d => String(d);
const rbBeforeSay = d => `${rbDate(d)} is before the day your books begin (${rbDate(currentCompany.booksFrom)}). What happened before that day belongs in the opening balances. To enter older vouchers, first set an earlier “Books Beginning From” in Edit Company`;
const rbAmt = x => x==null || x==='' ? 0 : Number(x);
const hpActive = () => false;
const rbDp = () => Math.max(2, Number(currentCompany && currentCompany.decimalPlaces) || 0);
const rbHalf = () => 0.5 / 10 ** rbDp();
function rbTidyLines(E, most){
  const dp = rbDp(), P = 10 ** dp, sum = k => E.reduce((s, e) => s + rbAmt(e[k]), 0), even = Math.abs(sum('dr') - sum('cr')) < rbHalf(); let hit = false;
  for(const e of E) for(const k of ['dr', 'cr']) if(typeof e[k]==='number' && Number.isFinite(e[k])){ const t = Number(e[k].toFixed(dp)); if(t!==e[k]){ e[k] = t; hit = true; } }
  if(!(hit && even) && !most) return;
  const units = k => E.reduce((s, e) => s + Math.round(rbAmt(e[k]) * P), 0), d = units('dr') - units('cr'); if(!d || Math.abs(d) > E.length) return;
  const k = d > 0 ? 'cr' : 'dr', e = E.filter(x => rbAmt(x[k]) > 0).sort((a, b) => rbAmt(b[k]) - rbAmt(a[k]))[0]; if(e) e[k] = Number((rbAmt(e[k]) + Math.abs(d) / P).toFixed(dp));
}
function rbCountry(c){ if(c===undefined) c = (typeof currentCompany!=='undefined') ? currentCompany : null; return (c && c.country) || 'India'; }
const RB_UAE = 'United Arab Emirates';
function rbIsUae(c){ return rbCountry(c)===RB_UAE; }
function rbNumLocale(){ return rbIsUae() ? 'en-US' : 'en-IN'; }
const fmtBy = new Map();
function fmt(n){
  const v = Math.abs(n);
  const dp = (typeof currentCompany !== 'undefined' && currentCompany && currentCompany.decimalPlaces!=null) ? currentCompany.decimalPlaces : 2;
  const lo = rbNumLocale(), k = lo + '|' + dp; let f = fmtBy.get(k); if(!f){ f = new Intl.NumberFormat(lo,{minimumFractionDigits:dp,maximumFractionDigits:dp}); fmtBy.set(k, f); } // one writer per way of writing, not a new one for every amount (h171)
  return f.format(v);
}
function fmtN(n){ return (n < -0.004 ? '−' : '') + fmt(n); }
function rbVoucherWrong(v, wasRaw, L){
  const was = wasRaw===undefined ? null : JSON.parse(wasRaw), E = v.entries || [], lock = currentCompany.lockDate;
  if(was && was.date===v.date && was.type===v.type && JSON.stringify(was.entries || [])===JSON.stringify(E)) return '';
  if(!Array.isArray(E)) return 'it has no lines'; // none at all moves no money: the screens decide about that
  if(!rbRealDate(v.date)) return 'the date is missing or is not a real date';
  if(rbBeforeBooks(v.date) && !(was && was.date===v.date)) return rbBeforeSay(v.date); // what is already there from before stays
  if(lock && (v.date <= lock || (was && was.date <= lock))) return `entries dated on or before ${lock} are locked`;
  if(E.some(e => !Number.isFinite(rbAmt(e.dr)) || !Number.isFinite(rbAmt(e.cr)))) return 'an amount is not a valid number';
  if(!hpActive() && E.some(e => !L.has(e.ledgerId))) return 'one of its ledgers does not exist any more';
  const typed = E.some(e => rbAmt(e.dr) || rbAmt(e.cr)); rbTidyLines(E);
  const dr = E.reduce((s, e) => s + rbAmt(e.dr), 0), cr = E.reduce((s, e) => s + rbAmt(e.cr), 0);
  if(typed && !E.some(e => rbAmt(e.dr) || rbAmt(e.cr))) return 'the amount is smaller than the smallest coin, so it would be stored as 0';
  return Math.abs(dr - cr) < rbHalf() ? '' : `the two sides are not equal: debit ${fmtN(dr)}, credit ${fmtN(cr)}`;
}
function voucherAmount(v){
  return v.entries.reduce((s,e)=>s+(e.dr||0),0);
}
const enS = () => ctx.en;
const enPerRec = m => { const L = enS().per; for(let i = L.length - 1; i >= 0; i--) if(L[i].id===m) return L[i]; return null; };
function rbLocalYMD(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
function lastDateOfMonth(monthKey){
  const [y,m] = monthKey.split('-').map(Number);
  return rbLocalYMD(new Date(y, m, 0)).slice(0,10);
}
const EN_PST = { open:['ok', 'Open'], review:['mid', 'In review'], soft:['warn', 'Soft lock'], hard:['bad', 'Hard lock'] };
function isPeriodLocked(monthKey){
  const lockedThrough = currentCompany && currentCompany.bookClose && currentCompany.bookClose.lockedThrough;
  return !!lockedThrough && monthKey <= lockedThrough.slice(0,7);
}
function enPer(m){ const c = currentCompany || {}, x = enPerRec(m); if(c.lockDate && lastDateOfMonth(m) <= c.lockDate) return 'hard'; if(x) return EN_PST[x.st] ? x.st : 'open'; return isPeriodLocked(m) ? 'soft' : 'open'; }
const enM = d => String(d || '').slice(0, 7);
const rbMon = m => String(m);
const gvNow = () => new Date(ctx.now).toISOString();
const enWin = m => enS().win.find(w => w.m===m && !w.x && w.until > gvNow());
function enShut(d){ // '' = this date can be changed; otherwise the reason. Asked by every screen and once more at the moment of saving.
  if(!d || !currentCompany) return ''; const c = currentCompany; if(c.lockDate && d <= c.lockDate) return `Entries dated on or before ${rbDate(c.lockDate)} are locked`;
  const m = enM(d); if(!/^\d{4}-\d\d$/.test(m)) return ''; const st = enPer(m); if(st==='hard') return `${rbMon(m)} is locked. An approver can open it again with a reason.`;
  if(st==='soft' && !enWin(m)) return `${rbMon(m)} is closed. An approver can open it for a correction.`; return '';
}
const enRule = k => enS().rul.find(r => r.k===k && r.on);
const EN_AK = { big:['Large entries', 1], jv:['Journal entries', 1], cn:['Credit notes', 1], ai:['Entries an assistant prepared', 1], mfg:['Corrections in production', 1], wo:['Stock written off or taken out', 1], bank:['Bank details of a supplier', 0], pay:['Payment lists', 1], open:['Opening a closed month', 0], pol:['Policies and approval rules', 0] };
const enNeedN = (k, amt) => { const r = enRule(k); return r && (!EN_AK[k][1] || Math.abs(amt || 0) >= (+r.from || 0) - 0.004) ? Math.max(1, Math.min(3, +r.n || 1)) : 0; };
const gvB = () => ctx.gv || { sg: [], bat: [] };
function enVBat(v){ const g = gvB(), s = g.sg.find(x => x.id===v.gvS), b = s && s.bat && g.bat.find(x => x.id===s.bat); return b || null; }
const enVKinds = v => { const k = ['big']; if(v.type==='Credit Note') k.push('cn'); if(v.type==='Journal') k.push('jv'); if(v.gvS){ k.push('ai'); if(enVBat(v)) k.push('pay'); } return k; };
function r2(n){ return Number((n||0).toFixed(2)); }
const enVAmt = (v, k) => { const b = k==='pay' && enVBat(v); return b ? r2((b.sg || []).reduce((t, id) => { const s = gvB().sg.find(x => x.id===id); return t + (s && s.act && !['no', 'gone'].includes(s.st) ? (s.act.lines || []).reduce((x, l) => x + (+l[1] || 0), 0) : 0); }, 0)) : voucherAmount(v); };
const enVNeedN = v => Math.max(0, ...enVKinds(v).map(k => enNeedN(k, enVAmt(v, k))));
const ledgerOf = id => state.ledgers.find(l => l.id===id);
const enLN = id => { const l = ledgerOf(id); return l ? l.name : String(id); };
const enVSig = v => JSON.stringify([v.type, v.date, (v.entries || []).filter(e => rbAmt(e.dr) || rbAmt(e.cr)).map(e => [enLN(e.ledgerId), rbAmt(e.dr), rbAmt(e.cr)]).sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1), (v.items || []).map(i => [i.itemId, i.qty, i.rate])]);
const isReadOnlyMode = () => false;
const gvBoss = () => ctx.boss;
const aiToday = () => new Date(ctx.now).toISOString().slice(0, 10);
const enDele = k => { const u = (currentUser || {}).id, t = aiToday(); return enS().dl.find(d => d.to===u && !d.x && d.from <= t && d.until >= t && (d.ks || []).includes(k)); };
const enMayOk = (k, amt) => !isReadOnlyMode() && !!currentUser && (gvBoss() || (() => { const d = enDele(k); return !!d && Math.abs(amt || 0) <= (+d.max || 0) + 0.004; })());
const ACX_EVERY = { weekly:['Every week', 0, 7], monthly:['Every month', 1], quarterly:['Every 3 months', 3], halfyearly:['Every 6 months', 6], yearly:['Every year', 12] };
const acxEvery = t => t.frequency==='custom' ? [t.unit==='d' ? 'Every {n} days' : t.unit==='w' ? 'Every {n} weeks' : 'Every {n} months', t.unit==='m' || !t.unit ? Math.max(1, +t.every || 1) : 0, t.unit==='d' ? Math.max(1, +t.every || 1) : t.unit==='w' ? 7 * Math.max(1, +t.every || 1) : 0] : ACX_EVERY[t.frequency] || ACX_EVERY.monthly;
function addDays(dateStr, days){
  const d = new Date(dateStr+'T00:00:00');
  d.setDate(d.getDate()+Number(days||0));
  return rbLocalYMD(d).slice(0,10);
}
function acxNext(date, t){ // the 31st stays the 31st: February gets its last day, and March the 31st again
  const [, m, d] = acxEvery(t); if(!m) return addDays(date, d || 7); const day = +t.day || +date.slice(8), n = (+date.slice(0, 4)) * 12 + (+date.slice(5, 7)) - 1 + m, y = Math.floor(n / 12), mo = n % 12 + 1; return `${y}-${String(mo).padStart(2, '0')}-${String(Math.min(day, new Date(Date.UTC(y, mo, 0)).getUTCDate())).padStart(2, '0')}`;
}
const acxOver = (t, date) => !!((t.endDate && date > t.endDate) || (t.times > 0 && (+t.done || 0) >= t.times));
const acxOccId = (t, date) => `v_${t.id}_${date}`;
const rbRd = x => Math.round((Number(x) || 0) * 100 + 1e-7) / 100;
function rbGstOf(net, rate, intra){ const n = rbRd(net), h = intra ? rbRd(net * rate / 200) : 0, i = intra ? 0 : rbRd(net * rate / 100), tax = rbRd(h * 2 + i); return { net:n, c:h, s:h, i, tax, total:rbRd(n + tax) }; }
function itemLineAmount(it){
  const gross = (Number(it.qty)||0)*(Number(it.rate)||0);
  const disc = Number(it.disc)||0;
  return gross - (gross*disc/100);
}
function itemsSubtotal(items){
  return (items||[]).reduce((s,it)=> s + itemLineAmount(it), 0);
}
function entriesForRecurringSales(t){
  const items = t.items||[];
  const x = rbGstOf(itemsSubtotal(items), Number(t.gstRate)||0, t.gstSupply==='intra'), taxVal = x.tax;
  const entries = [{ledgerId:t.partyLedgerId, dr:x.total, cr:0}, {ledgerId:t.taxableLedger, dr:0, cr:x.net}];
  if(t.gstSupply==='intra' && taxVal>0){
    entries.push({ledgerId:'l_ocgst', dr:0, cr:x.c});
    entries.push({ledgerId:'l_osgst', dr:0, cr:x.s});
  } else if(taxVal>0){
    entries.push({ledgerId:'l_oigst', dr:0, cr:taxVal});
  }
  return entries;
}
function entriesForRecurring(type, ledgerA, ledgerB, amt){
  if(type==='Receipt') return [{ledgerId:ledgerA,dr:amt,cr:0},{ledgerId:ledgerB,dr:0,cr:amt}];
  return [{ledgerId:ledgerB,dr:amt,cr:0},{ledgerId:ledgerA,dr:0,cr:amt}]; // Payment or Contra
}
function acxOccMake(t, date){ // the entry of one occurrence, not stored; null when the template is not complete
  const base = { date, narration:t.narration || t.name, createdAt:new Date().toISOString(), fromRecurring:t.id }; if(t.type==='Sales' && t.items && t.items.length) return t.partyLedgerId && t.taxableLedger ? { ...base, type:'Sales', entries:entriesForRecurringSales(t), items:t.items.map(it => ({ ...it })) } : null;
  const a = Number(t.amount) || 0; return t.ledgerA && t.ledgerB && a > 0 ? { ...base, type:t.type, entries:entriesForRecurring(t.type, t.ledgerA, t.ledgerB, a) } : null;
}
const LV_YES = ['iexp', 'dexp', 'dinc', 'iinc', 'curl', 'prov', 'provsub', 'ca', 'fa', 'misc'];
function lvWhy(P, v, d, U, L){ // '' = inside the rules; otherwise why this entry stays with a person. U: what was posted that day already.
  if(!P || !(P.max > 0) || !(P.day > 0) || !(P.cnt > 0)) return 'The limits are not complete'; if(!v || v.type!=='Journal') return 'A person has to post this kind of entry'; if(!(P.tpl || []).includes(v.fromRecurring)) return 'This repeating entry was not chosen'; if((P.from && d < P.from) || (P.until && d > P.until)) return 'Outside the time of the policy';
  const E = v.entries || [], a = Math.round(E.reduce((s, e) => s + (+e.dr || 0), 0) * 100) / 100; if(E.some(e => { const l = L.find(x => x.id===e.ledgerId); return !l || l.employeeId || l.partyType || !LV_YES.includes(l.group); })) return 'It touches money, people, tax, stock, sales, purchases, loans or capital'; if(!(a > 0)) return 'There is no amount'; if(a > P.max) return 'More than the limit for one entry'; if(U.n + 1 > P.cnt) return 'The number of entries for one day is reached'; if(Math.round((U.a + a) * 100) / 100 > P.day) return 'The amount for one day is reached'; return ''; }
return { rbVoucherWrong, voucherAmount, enPer, enShut, enWin, enNeedN, enVNeedN, enVSig, enMayOk, acxNext, acxOver, acxOccId, acxOccMake, EN_PST, EN_AK, lvWhy };
};
module.exports.storage = function(firebase, db){
const RBZ = (function(){
  const FS = firebase.firestore;
  const KEEP = new Set(['teamMemberIds']);          // read by the database rules and queries: never move
  const MIN_ZIP = 2048;                             // lists smaller than this (JSON bytes) stay plain
  const INLINE_RAW_MAX = 256 * 1024;                // up to this, compressed on the document itself
  const SEG_AVG = 1024, SEG_MIN = 256, SEG_MAX = 4096, SEG_RAW_MAX = 900 * 1024; // piece sizing
  const PIECES = 'rbchunks';
  const DAY = 86400000, FRESH_MS = 20 * DAY, GC_MS = 30 * DAY;
  const PATH_RE = /^(?:companies|teambooks)\/[^\/]+(\/archives\/[^\/]+)?$/; // teambooks: the copy without payroll (h135)
  const canZip = typeof CompressionStream === 'function' && typeof TextEncoder === 'function' && typeof Response === 'function';
  const R = { canZip, enabled: typeof TextEncoder === 'function', ratio: {}, plain: {}, man: {}, gcs: {}, seg: {}, segOK: null, PATH_RE, KEEP, MIN_ZIP };
  // On a preview website (Firebase preview channels have "--" in their address) only companies whose
  // name starts with "TEST" are converted, because a preview shares the live database with the live
  // site, which may still be an older version. Everywhere else every company is converted.
  R.preview = typeof location !== 'undefined' && /--/.test(location.hostname || '');
  R.names = {};
  const isMeta = k => k === 'zgc' || k.startsWith('z_') || k.startsWith('zs_') || k.startsWith('zm_');
  const isPieces = k => k.startsWith('zs_') || k.startsWith('zm_');
  R.maps = new Set();                               // the maps that may be packed; the app fills this in
  // Browsers still running a version that cannot read packed maps get a week to reload, unless a map is close to the limits.
  R.mapFrom = Date.parse('2026-12-31T00:00:00Z');
  R.mapBig = (bytes, leaves) => Date.now() < R.mapFrom ? bytes > 400 * 1024 || leaves > 9000 : bytes > 64 * 1024 || leaves > 2000;
  const mapable = (path, k, v) => R.maps.has(k) && isMap(v) && /^(?:companies|teambooks)\/[^\/]+$/.test(path);
  const hasMaps = (path, data) => !!data && typeof data === 'object' && Object.keys(data).some(k => mapable(path, k, data[k]));
  // how many single values a map holds; -1 when it holds something JSON cannot carry (a stored time, a delete marker)
  function leaves(v){
    if(v === null || v === undefined || typeof v === 'string' || typeof v === 'boolean') return 1;
    if(typeof v === 'number') return isFinite(v) ? 1 : -1;
    if(isArr(v)){ let n = 1; for(const x of v){ const c = leaves(x); if(c < 0) return -1; n += c; } return n; }
    if(!isMap(v)) return -1;
    let n = 0; for(const k of Object.keys(v)){ const c = leaves(v[k]); if(c < 0) return -1; n += c; } return n;
  }
  // A map as rows: one per key, or one per entry of a big inner map (vEntry.meta), so one change rewrites one piece.
  // h173: a very long list inside a map (production orders and their steps) becomes one row per record, with q (where it
  // belongs) in place of p; otherwise it would have to fit into one piece. Versions before h173 cannot read such rows and
  // stop there, so they can never store the company without them. Smaller lists are stored as before.
  const DEEP = canZip ? 2 * 1024 * 1024 : 700 * 1024;
  function deepRows(r, q, v){
    const id = q.join('/');
    if(isArr(v)){ r.push({ id, q, a: 1 }); v.forEach((x, i) => r.push({ id: id + '/' + (x && typeof x === 'object' && x.id != null ? x.id : i), q, v: x === undefined ? null : x })); return; }
    r.push({ id, q, a: 0 });
    for(const k of Object.keys(v)){ const x = v[k], p = q.concat(k); if(x === undefined) continue; if(isLong(x)) deepRows(r, p, x); else r.push({ id: p.join('/'), q, k, v: x }); }
  }
  const isLong = v => (isArr(v) || isMap(v)) && JSON.stringify(v).length > DEEP;
  function rowsOf(m, size){
    const r = [], long = size > DEEP;
    for(const k of Object.keys(m)){ const v = m[k], q = isMap(v) ? Object.keys(v) : []; if(v === undefined) continue; if(long && q.length <= 50 && isLong(v)) deepRows(r, [k], v); else if(q.length > 50){ for(const j of q) if(v[j] !== undefined) r.push({ id: k + '/' + j, p: [k, j], v: v[j] }); } else r.push({ id: k, p: [k], v }); }
    return r;
  }
  function mapOf(rows){
    const o = {}; let at = null, key = ''; // the list or map the rows with q go into
    const own = (x, k) => Object.prototype.hasOwnProperty.call(x, k) ? x[k] : undefined;
    for(const r of rows){
      if(r.q){
        if(r.q.includes('__proto__') || r.k === '__proto__') continue;
        const id = JSON.stringify(r.q);
        if(r.a !== undefined){ let x = o; for(const k of r.q.slice(0, -1)) x = own(x, k); at = x[r.q[r.q.length - 1]] = r.a ? [] : {}; key = id; continue; }
        if(id !== key){ at = o; for(const k of r.q) at = own(at, k); key = id; }
        if(isArr(at)) at.push(r.v); else at[r.k] = r.v;
        continue;
      }
      const [k, j] = r.p; if(k === '__proto__' || j === '__proto__') continue; if(r.p.length < 2) o[k] = r.v; else (o[k] || (o[k] = {}))[j] = r.v; }
    return o;
  }
  // what an older version wrote beside a packed map, on top of it; a number already given to an entry stays
  function overMap(base, top){
    for(const k of Object.keys(top)){ if(k === '__proto__') continue; const a = Object.prototype.hasOwnProperty.call(base, k) ? base[k] : undefined, b = top[k]; if(isMap(a) && isMap(b)) overMap(a, b); else if(!(k === 'no' && a && typeof a === 'string')) base[k] = b; }
    return base;
  }
  const zable = (k, v) => Array.isArray(v) && !KEEP.has(k) && !isMeta(k);

  // ---- gunzip (RFC 1952 wrapper around RFC 1951 inflate), checked with CRC-32 and length ----
  const LBASE=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  const LEXT=[0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  const DBASE=[1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  const DEXT=[0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  const ORDER=[16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
  // Canonical Huffman code as a lookup table: index by the next 'bits' input bits (LSB-first) to get
  // (symbol << 4) | codeLength. Codes are bit-reversed so the table can be indexed directly.
  function table(lens, n){
    let max = 0; const count = new Uint16Array(16);
    for(let i=0;i<n;i++){ count[lens[i]]++; if(lens[i]>max) max = lens[i]; }
    count[0] = 0;
    if(!max) return { bits: 1, t: new Int32Array(2).fill(-1) };
    let left = 1;
    for(let l=1;l<16;l++){ left <<= 1; left -= count[l]; if(left < 0) throw new Error('rbz: bad code lengths'); }
    const next = new Uint16Array(16); let code = 0;
    for(let l=1;l<16;l++){ code = (code + count[l-1]) << 1; next[l] = code; }
    const size = 1 << max, t = new Int32Array(size).fill(-1);
    for(let s=0;s<n;s++){
      const l = lens[s]; if(!l) continue;
      let c = next[l]++, r = 0;
      for(let i=0;i<l;i++){ r = (r << 1) | (c & 1); c >>= 1; }
      for(let j=r;j<size;j+=(1<<l)) t[j] = (s << 4) | l;
    }
    return { bits: max, t };
  }
  let FIXED_L = null, FIXED_D = null;
  function inflateRaw(inp, start){
    let ip = start, bb = 0, bc = 0, op = 0;
    let out = new Uint8Array(Math.max(1 << 16, inp.length * 8));
    const need = n => { if(op + n > out.length){ let m = out.length * 2; while(m < op + n) m *= 2; const o = new Uint8Array(m); o.set(out.subarray(0, op)); out = o; } };
    const fill = n => { while(bc < n){ if(ip >= inp.length) throw new Error('rbz: truncated data'); bb |= inp[ip++] << bc; bc += 8; } };
    const bits = n => { if(!n) return 0; fill(n); const v = bb & ((1 << n) - 1); bb >>>= n; bc -= n; return v; };
    const sym = h => {
      // Peek up to h.bits bits; near the end of input there may be fewer, which is fine for short codes.
      while(bc < h.bits && ip < inp.length){ bb |= inp[ip++] << bc; bc += 8; }
      const e = h.t[bb & ((1 << h.bits) - 1)];
      if(e < 0 || (e & 15) > bc) throw new Error('rbz: bad code');
      bb >>>= (e & 15); bc -= (e & 15); return e >> 4;
    };
    let last = 0;
    while(!last){
      last = bits(1); const type = bits(2);
      if(type === 0){
        ip -= bc >> 3; bb = 0; bc = 0; // drop the partial byte; give back whole bytes read ahead
        if(ip + 4 > inp.length) throw new Error('rbz: truncated data');
        const len = inp[ip] | (inp[ip+1] << 8), nlen = inp[ip+2] | (inp[ip+3] << 8); ip += 4;
        if(len !== (~nlen & 0xffff)) throw new Error('rbz: bad stored block');
        if(ip + len > inp.length) throw new Error('rbz: truncated data');
        need(len); out.set(inp.subarray(ip, ip + len), op); ip += len; op += len;
        continue;
      }
      let lt, dt;
      if(type === 1){
        if(!FIXED_L){
          const l = new Uint8Array(288); l.fill(8,0,144); l.fill(9,144,256); l.fill(7,256,280); l.fill(8,280,288);
          FIXED_L = table(l, 288); FIXED_D = table(new Uint8Array(30).fill(5), 30);
        }
        lt = FIXED_L; dt = FIXED_D;
      } else if(type === 2){
        const nlen = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4;
        if(nlen > 286 || ndist > 30) throw new Error('rbz: bad counts');
        const cl = new Uint8Array(19);
        for(let i=0;i<ncode;i++) cl[ORDER[i]] = bits(3);
        const ct = table(cl, 19), lens = new Uint8Array(nlen + ndist);
        for(let i=0;i<nlen+ndist;){
          const s = sym(ct);
          if(s < 16){ lens[i++] = s; continue; }
          let rep, val = 0;
          if(s === 16){ if(!i) throw new Error('rbz: bad repeat'); val = lens[i-1]; rep = 3 + bits(2); }
          else if(s === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          if(i + rep > nlen + ndist) throw new Error('rbz: bad repeat');
          while(rep--) lens[i++] = val;
        }
        if(!lens[256]) throw new Error('rbz: no end code');
        lt = table(lens.subarray(0, nlen), nlen); dt = table(lens.subarray(nlen), ndist);
      } else throw new Error('rbz: bad block type');
      for(;;){
        const s = sym(lt);
        if(s < 256){ need(1); out[op++] = s; continue; }
        if(s === 256) break;
        const li = s - 257; if(li >= 29) throw new Error('rbz: bad length');
        const len = LBASE[li] + bits(LEXT[li]);
        const ds = sym(dt); if(ds >= 30) throw new Error('rbz: bad distance');
        const dist = DBASE[ds] + bits(DEXT[ds]);
        if(dist > op) throw new Error('rbz: distance too far');
        need(len);
        for(let k=0;k<len;k++){ out[op] = out[op - dist]; op++; }
      }
    }
    return { out: out.subarray(0, op), end: ip - (bc >> 3) };
  }
  let CRC = null;
  function crc32(u8){
    if(!CRC){ CRC = new Int32Array(256); for(let n=0;n<256;n++){ let c = n; for(let k=0;k<8;k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c; } }
    let c = -1; for(let i=0;i<u8.length;i++) c = CRC[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  }
  function gunzip(u8){
    if(u8.length < 18 || u8[0] !== 0x1f || u8[1] !== 0x8b || u8[2] !== 8) throw new Error('rbz: not gzip');
    const flg = u8[3]; let p = 10;
    if(flg & 4){ p += 2 + (u8[p] | (u8[p+1] << 8)); }
    if(flg & 8){ while(u8[p++]); }
    if(flg & 16){ while(u8[p++]); }
    if(flg & 2) p += 2;
    const { out, end } = inflateRaw(u8, p);
    const crc = (u8[end] | (u8[end+1] << 8) | (u8[end+2] << 16) | (u8[end+3] << 24)) >>> 0;
    const isize = (u8[end+4] | (u8[end+5] << 8) | (u8[end+6] << 16) | (u8[end+7] << 24)) >>> 0;
    if(isize !== (out.length >>> 0) || crc !== crc32(out)) throw new Error('rbz: checksum mismatch');
    return out;
  }
  async function gzip(str){
    const stream = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  R.gunzip = gunzip; R.gzip = gzip; R.crc32 = crc32;

  // ---- small helpers ----
  function isArr(v){ return Array.isArray(v); }
  const utf8 = s => typeof TextEncoder === 'function' ? new TextEncoder().encode(s).length : s.length;
  function hashText(s){ // two independent 32-bit hashes + length: the id of a piece's content
    let a = 0x811c9dc5, b = 0x9747b28c;
    for(let i=0;i<s.length;i++){ const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 0x5bd1e995); b ^= b >>> 15; }
    return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36);
  }
  function idHash(s){ let h = 0x811c9dc5; for(let i=0;i<s.length;i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 15)) >>> 0; }
  const keyOf = path => { const p = path.split('/'); return p.length > 2 ? 'a' + p[3] : 'm'; };
  const coOf = path => path.split('/')[1];
  function allowed(path, data){
    if(!R.preview) return true;
    const n = data && typeof data.name === 'string' && path.split('/').length === 2 ? data.name : R.names[coOf(path)];
    return /^test/i.test(String(n || '').trim());
  }
  R.allowed = allowed;
  const safeF = f => String(f).replace(/[^A-Za-z0-9_]/g, '_');
  const pieceRef = (path, id) => db.collection(path.split('/')[0]).doc(coOf(path)).collection(PIECES).doc(id);
  const tsMs = t => t && typeof t.toMillis === 'function' ? t.toMillis() : Date.now(); // pending server time = now
  // Cut a list into pieces. A piece ends after a record whose id hashes to 0 mod SEG_AVG (bounded by
  // SEG_MIN/SEG_MAX records and SEG_RAW_MAX bytes), so boundaries move only around changed records.
  function cut(arr){
    const pieces = []; let cur = [], bytes = 2;
    for(const it of arr){
      const t = it === undefined || typeof it === 'function' ? 'null' : JSON.stringify(it);
      if(cur.length && bytes + t.length + 1 > SEG_RAW_MAX){ pieces.push(cur); cur = []; bytes = 2; }
      cur.push(t); bytes += t.length + 1;
      const id = it && typeof it === 'object' && it.id != null ? String(it.id) : t;
      if(cur.length >= SEG_MAX || (cur.length >= SEG_MIN && idHash(id) % SEG_AVG === 0)){ pieces.push(cur); cur = []; bytes = 2; }
    }
    if(cur.length) pieces.push(cur);
    return pieces.map(p => '[' + p.join(',') + ']');
  }

  // ---- reading ----
  const QDS = FS.QueryDocumentSnapshot, DS = FS.DocumentSnapshot;
  const origDsData = DS.prototype.data;
  const origQdsData = QDS && Object.prototype.hasOwnProperty.call(QDS.prototype, 'data') ? QDS.prototype.data : origDsData;
  const rawData = snap => (QDS && snap instanceof QDS ? origQdsData : origDsData).call(snap);
  const pieceStore = new WeakMap();  // snapshot -> { field: [Uint8Array, ...] }
  const replaced = new WeakMap();    // list snapshot -> fresh snapshot (after a retry)
  const textCache = new WeakMap();   // snapshot -> { field: json text | [texts] }
  const listOnly = new WeakSet();    // list snapshots whose pieces could not be read -- shown without their big lists
  const dec = typeof TextDecoder === 'function' ? new TextDecoder() : null;
  function noteRaw(path, raw){
    const man = {};
    for(const k of Object.keys(raw)) if(isPieces(k) && raw[k] && isArr(raw[k].s)) man[k.slice(3)] = raw[k].s.slice();
    R.man[path] = man; R.gcs[path] = Object.assign({}, raw.zgc || {});
    if(path.split('/').length === 2 && typeof raw.name === 'string') R.names[coOf(path)] = raw.name;
  }
  async function loadPieces(snap, opts){
    if(!snap.exists) return;
    const path = snap.ref.path; if(!PATH_RE.test(path)) return;
    const raw = rawData(snap); if(!raw) return;
    noteRaw(path, raw);
    const fields = Object.keys(raw).filter(isPieces);
    if(!fields.length) return;
    const got = {}, seen = R.seg[path] = R.seg[path] || {};
    await Promise.all(fields.map(async k => {
      const ids = (raw[k] && raw[k].s) || [];
      got[k.slice(3)] = await Promise.all(ids.map(async id => {
        const p = await pieceRef(path, id).get(opts);
        const b = p.exists ? p.data().b : null;
        if(!b || typeof b.toUint8Array !== 'function') throw Object.assign(new Error('rbz: missing piece ' + id + ' of ' + path), { rbzMissing: true });
        const u8 = b.toUint8Array();
        seen[id] = { t: tsMs(p.data().t), at: Date.now(), size: u8.length };
        return u8;
      }));
    }));
    pieceStore.set(snap, got);
  }
  const origDocGet = FS.DocumentReference.prototype.get;
  const origDocSnap = FS.DocumentReference.prototype.onSnapshot;
  FS.DocumentReference.prototype.get = async function(opts){
    const path = this.path;
    if(!PATH_RE.test(path)) return origDocGet.apply(this, arguments);
    for(let tries = 0;; tries++){
      const snap = await origDocGet.apply(this, arguments);
      try{ await loadPieces(snap, opts); return snap; }
      catch(e){ if(!e.rbzMissing || tries >= 2) throw e; await new Promise(r => setTimeout(r, 400 * (tries + 1))); }
    }
  };
  const origQueryGet = FS.Query.prototype.get;
  FS.Query.prototype.get = async function(opts){
    const qs = await origQueryGet.apply(this, arguments);
    await Promise.all(qs.docs.map(async d => {
      let path = ''; try{ path = d.ref.path; }catch(e){}
      if(!PATH_RE.test(path)) return;
      // One company whose pieces can't be read (a missing piece, a refused or timed-out read) must never
      // empty the whole list -- an account that lists many companies would otherwise see none at all.
      // That company is listed with its details only; opening it reads it again in full.
      try{ await loadPieces(d, opts); }
      catch(e){
        console.warn('Storage: could not read the pieces of', path, e);
        if(e && e.rbzMissing){ try{ replaced.set(d, await d.ref.get(opts)); return; }catch(e2){ console.warn('Storage: retry failed for', path, e2); } }
        listOnly.add(d);
      }
    }));
    return qs;
  };
  function mergeLists(packed, plain, path, f){
    // A plain copy next to the compressed one can only come from a browser still running an older
    // version of the app (a tab left open across an update). Keep both rather than drop either:
    // same id -> the plain (newer) copy wins; anything only in one of them is kept.
    const key = x => x && typeof x === 'object' && x.id != null ? 'id:' + x.id : 'j:' + JSON.stringify(x);
    const out = packed.slice(), at = new Map();
    out.forEach((x, i) => at.set(key(x), i));
    for(const x of plain){ const k = key(x); if(at.has(k)) out[at.get(k)] = x; else { at.set(k, out.length); out.push(x); } }
    (R.mixed = R.mixed || {})[path] = (R.mixed[path] || []).concat(f);
    console.warn('Storage: merged a plain and a compressed copy of', f, 'on', path);
    return out;
  }
  function expand(snap, obj){
    if(!obj || typeof obj !== 'object') return obj;
    let path = ''; try{ path = snap.ref.path; }catch(e){}
    if(!PATH_RE.test(path)) return obj;
    if(replaced.has(snap)) return replaced.get(snap).data();
    let cache = textCache.get(snap); if(!cache){ cache = {}; textCache.set(snap, cache); }
    const plainHere = [], done = new Set();
    delete obj.zgc;
    for(const k of Object.keys(obj)){
      let f, packed;
      if(k.startsWith('z_')){
        f = k.slice(2); const z = obj[k]; delete obj[k];
        if(!z || typeof z.toUint8Array !== 'function') continue;
        if(cache[f] === undefined){
          const u8 = z.toUint8Array(), raw = gunzip(u8);
          cache[f] = dec.decode(raw); R.ratio[path + '|' + f] = u8.length / Math.max(1, raw.length);
        }
        packed = JSON.parse(cache[f]);
      } else if(isPieces(k)){
        f = k.slice(3); delete obj[k];
        if(cache[f] === undefined){
          const parts = (pieceStore.get(snap) || {})[f];
          if(!parts && listOnly.has(snap)) continue;
          if(!parts) throw new Error('rbz: the pieces of ' + f + ' on ' + path + ' were not loaded');
          let zb = 0, rb = 0;
          cache[f] = parts.map(u8 => { const raw = gunzip(u8); zb += u8.length; rb += raw.length; return dec.decode(raw); });
          R.ratio[path + '|' + f] = zb / Math.max(1, rb);
        }
        packed = [].concat(...cache[f].map(t => JSON.parse(t)));
        if(k.startsWith('zm_')){ packed = mapOf(packed); obj[f] = isMap(obj[f]) ? overMap(packed, obj[f]) : packed; continue; }
      } else continue;
      done.add(f);
      if(isArr(obj[f]) && isArr(packed)){ obj[f] = mergeLists(packed, obj[f], path, f); plainHere.push(f); }
      else obj[f] = packed;
    }
    for(const k of Object.keys(obj)) if(!done.has(k) && zable(k, obj[k]) && obj[k].length && utf8(JSON.stringify(obj[k])) >= MIN_ZIP) plainHere.push(k);
    if(plainHere.length) R.plain[path] = plainHere; else delete R.plain[path];
    return obj;
  }
  DS.prototype.data = function(){ return expand(this, origDsData.apply(this, arguments)); };
  if(QDS && origQdsData !== origDsData) QDS.prototype.data = function(){ return expand(this, origQdsData.apply(this, arguments)); };

  // ---- writing ----
  // Browsers without CompressionStream (e.g. Safari before 16.4) still get pieces: same gzip format,
  // just stored uncompressed, so their saves aren't held to the 1 MiB document limit either.
  function gzipStored(t){
    const d = new TextEncoder().encode(t), nb = Math.max(1, Math.ceil(d.length / 65535));
    const out = new Uint8Array(10 + d.length + nb * 5 + 8); let o = 0;
    out.set([0x1f,0x8b,8,0,0,0,0,0,0,255], 0); o = 10;
    for(let i=0;i<nb;i++){
      const a = i * 65535, n = Math.min(65535, d.length - a);
      out[o++] = i === nb - 1 ? 1 : 0; out[o++] = n & 255; out[o++] = n >> 8; out[o++] = ~n & 255; out[o++] = (~n >> 8) & 255;
      out.set(d.subarray(a, a + n), o); o += n;
    }
    const c = crc32(d), L = d.length >>> 0;
    out.set([c & 255, (c >>> 8) & 255, (c >>> 16) & 255, c >>> 24, L & 255, (L >>> 8) & 255, (L >>> 16) & 255, L >>> 24], o);
    return out;
  }
  async function gzipText(t){ return canZip ? gzip(t) : gzipStored(t); }
  // Runs synchronously inside set()/update(): takes the JSON of every list now, so edits the app makes
  // to these arrays after calling set() can't leak into the save.
  // maps: big maps are packed too. Only for a save that holds each map whole, never for one that adds to what is stored.
  function plan(path, data, maps){
    const p = {};
    if(!data || typeof data !== 'object') return p;
    const ok = allowed(path, data);
    for(const k of Object.keys(data)){
      const v = data[k];
      if(maps && mapable(path, k, v)){
        const n = leaves(v), t = n < 0 ? '' : JSON.stringify(v), size = t ? utf8(t) : 0;
        p[k] = n >= 0 && ok && R.enabled && R.segOK !== 'denied' && R.mapBig(size, n) ? { mode: 'pieces', map: true, text: t, size, pieces: cut(rowsOf(v, size)) } : { mode: 'plain', map: true };
        continue;
      }
      if(!zable(k, v)) continue;
      const whole = JSON.stringify(v), size = utf8(whole);
      if(!ok || !R.enabled || size < MIN_ZIP) p[k] = { mode: 'plain' };
      else if(size <= (canZip ? INLINE_RAW_MAX : 32 * 1024) || R.segOK === 'denied') p[k] = { mode: 'inline', text: whole, size };
      else p[k] = { mode: 'pieces', text: whole, size, pieces: cut(v) };
    }
    return p;
  }
  const isDenied = e => /permission|insufficient/i.test(String(e && (e.code || '') + ' ' + (e.message || e)));
  // Builds the document write, writes any new pieces first, and returns what to hand to set()/update().
  async function pack(ref, path, data, merge, pl, wait){
    const out = {}, del = FS.FieldValue.delete(), key = keyOf(path);
    const gcAdd = {}, oldMan = R.man[path] || {}, newMan = Object.assign({}, merge ? oldMan : {});
    const pieceWrites = [], seen = R.seg[path] = R.seg[path] || {};
    const retire = (f, keepIds) => { for(const id of (oldMan[f] || [])) if(!keepIds || !keepIds.has(id)) gcAdd[id] = Date.now(); };
    for(const k of Object.keys(data)){
      if(isMeta(k)) continue; // never let the app write the storage fields directly
      const v = data[k], p = pl[k];
      if(!p){ out[k] = v; continue; }
      if(p.mode === 'plain'){
        out[k] = v; if(merge && !p.map){ out['z_' + k] = del; out['zs_' + k] = del; }
        if(p.map){ if(merge && (oldMan[k] || !wait)) out['zm_' + k] = del; delete R.ratio[path + '|' + k]; }
        retire(k); delete newMan[k]; if(isArr(v)) delete R.ratio[path + '|' + k];
        continue;
      }
      if(p.mode === 'pieces' && R.segOK !== 'denied'){
        const ids = [], seenIds = new Set(); let zb = 0;
        for(const t of p.pieces){
          const id = safeF(k) + '-' + key + '-' + hashText(t);
          ids.push(id);
          const s = seen[id];
          if(seenIds.has(id) || (s && Date.now() - s.t < FRESH_MS)){ zb += s ? s.size : 0; seenIds.add(id); continue; }
          seenIds.add(id);
          const u8 = await gzipText(t); zb += u8.length;
          pieceWrites.push({ id, u8, path, f: k });
        }
        out[(p.map ? 'zm_' : 'zs_') + k] = { s: ids, n: isArr(v) ? v.length : Object.keys(v).length, b: zb };
        if(merge){ out[k] = del; if(!p.map) out['z_' + k] = del; }
        retire(k, seenIds); newMan[k] = ids;
        R.ratio[path + '|' + k] = zb / Math.max(1, p.size);
        continue;
      }
      const u8 = await gzipText(p.text);
      out['z_' + k] = FS.Blob.fromUint8Array(u8);
      if(merge){ out[k] = del; out['zs_' + k] = del; }
      retire(k); delete newMan[k];
      R.ratio[path + '|' + k] = u8.length / Math.max(1, p.size);
    }
    if(!merge){ for(const f of Object.keys(oldMan)) if(!(('zs_' + f) in out) && !(('zm_' + f) in out)) retire(f); }
    // Write the new pieces before the document that points at them. Until the rules are known to
    // allow pieces, wait for the server to accept them; if it refuses, keep the lists on the document.
    let forceMerge = false;
    if(pieceWrites.length){
      const writeAll = () => pieceWrites.map(w => origSet.call(pieceRef(path, w.id), { b: FS.Blob.fromUint8Array(w.u8), t: FS.FieldValue.serverTimestamp(), p: w.path, f: w.f }));
      const ps = writeAll();
      if(R.segOK !== true){
        try{ await Promise.all(ps); R.segOK = true; }
        catch(e){
          if(!isDenied(e)) throw e;
          // The rules check the company document, so a company that doesn't exist yet (just being
          // created, e.g. an import) can't have pieces. Create it first without those lists, then
          // add the pieces and point at them (the final write merges, as the document now exists).
          let ok = false;
          // (Reading a company that doesn't exist is itself refused by the rules, so treat that as "new".)
          const exists = await origDocGet.call(ref).then(d => d.exists, e2 => { if(isDenied(e2)) return false; throw e2; });
          if(!exists){
            const first = {};
            for(const k of Object.keys(out)) if(!isPieces(k) && k !== 'zgc') first[k] = out[k];
            await (merge ? origSet.call(ref, first, { merge: true }) : origSet.call(ref, first));
            try{ await Promise.all(writeAll()); ok = true; R.segOK = true; forceMerge = true; }catch(e2){ if(!isDenied(e2)) throw e2; }
          }
          if(!ok){
            R.segOK = 'denied';
            console.warn('Storage: the database rules do not allow list pieces yet; keeping lists on the document.');
            for(const k of Object.keys(pl)) if(pl[k].mode === 'pieces') pl[k].mode = pl[k].map ? 'plain' : 'inline';
            return pack(ref, path, data, merge, pl, wait);
          }
        }
      } else if(wait) await Promise.all(ps); // a transaction is not queued behind them
      else ps.forEach(p => p.catch(e => console.warn('Storage: a list piece failed to save', e)));
      for(const w of pieceWrites) seen[w.id] = { t: Date.now(), at: Date.now(), size: w.u8.length };
    }
    if(Object.keys(gcAdd).length){
      if(merge) out.zgc = gcAdd;  // set(..., {merge:true}) adds these keys to the map
      else out.zgc = Object.assign({}, R.gcs[path] || {}, gcAdd);
    } else if(!merge && R.gcs[path] && Object.keys(R.gcs[path]).length) out.zgc = Object.assign({}, R.gcs[path]);
    return { out, forceMerge, after: () => { R.man[path] = newMan; if(out.zgc) R.gcs[path] = Object.assign(merge ? (R.gcs[path] || {}) : {}, out.zgc); } };
  }
  const queues = new Map(); // path -> { tail: Promise, n: pending count }
  function run(path, fn){
    let q = queues.get(path); if(!q){ q = { tail: Promise.resolve(), n: 0 }; queues.set(path, q); }
    q.n++;
    // The chain carries { p } so it moves on as soon as the write is handed to Firestore, not when the
    // server confirms it — offline, confirmations can take hours and later saves must not wait.
    const issued = q.tail.then(fn);
    q.tail = issued.then(()=>{}, ()=>{}).then(()=>{ if(--q.n === 0 && queues.get(path) === q) queues.delete(path); });
    return issued.then(x => x.p);
  }
  function watch(path, p){
    return p.then(v => { R.afterWrite(path); return v; }, err => {
      const m = String(err && (err.message || err));
      if(/maximum allowed size|exceeds the maximum|too large/i.test(m)) R.onTooBig(path, err);
      throw err;
    });
  }
  function touches(data){ if(!data || typeof data !== 'object') return false; for(const k of Object.keys(data)) if(zable(k, data[k]) || isMeta(k)) return true; return false; }
  const refused = () => Promise.reject(Object.assign(new Error('Not saved: payroll is hidden for this account'), { code: 'permission-denied' }));
  const origSet = FS.DocumentReference.prototype.set;
  FS.DocumentReference.prototype.set = function(data, opts){
    const path = this.path;
    if(!PATH_RE.test(path) || (opts && opts.mergeFields)) return origSet.apply(this, arguments);
    if(R.lens){ data = R.lens(path, data); if(data === false) return refused(); }
    if(opts && opts.merge){ const t = R.team.save(this, data, false); if(t) return t; }
    if(opts && opts.merge && isMap(data) && 'tw' in data){ data = Object.assign({}, data); delete data.tw; } // a copy read earlier must not turn the revision number back
    if(!touches(data) && ((opts && opts.merge) || !hasMaps(path, data))){
      if(!queues.get(path)) return watch(path, origSet.apply(this, arguments));
      return watch(path, run(path, () => ({ p: origSet.call(this, data, opts) })));
    }
    const merge = !!(opts && opts.merge), pl = plan(path, data, !merge);
    return watch(path, run(path, async () => {
      const { out, after, forceMerge } = await pack(this, path, data, merge, pl);
      const p = forceMerge ? origSet.call(this, out, { merge: true }) : opts === undefined ? origSet.call(this, out) : origSet.call(this, out, opts);
      after();
      return { p };
    }));
  };
  const origUpdate = FS.DocumentReference.prototype.update;
  FS.DocumentReference.prototype.update = function(data){
    const path = this.path;
    if(R.lens && arguments.length === 1 && PATH_RE.test(path)){ data = arguments[0] = R.lens(path, data); if(data === false) return refused(); }
    if(arguments.length === 1 && PATH_RE.test(path)){ const t = R.team.save(this, data, true); if(t) return t; }
    if(!PATH_RE.test(path) || arguments.length !== 1 || !(touches(data) || hasMaps(path, data))){
      if(PATH_RE.test(path) && queues.get(path)){ const a = arguments; return watch(path, run(path, () => ({ p: origUpdate.apply(this, a) }))); }
      return origUpdate.apply(this, arguments);
    }
    const pl = plan(path, data, true); // update() replaces a map as a whole
    return watch(path, run(path, async () => {
      const { out, after } = await pack(this, path, data, true, pl);
      if(out.zgc){ for(const id of Object.keys(out.zgc)) out['zgc.' + id] = out.zgc[id]; delete out.zgc; } // update() replaces maps; add keys instead
      const p = origUpdate.call(this, out); after(); return { p };
    }));
  };
  // The records under a company, by name only: attachments are big, and need not be downloaded to be deleted.
  async function refsIn(ref, sub){
    try{
      const u = firebase.auth().currentUser, h = { 'Content-Type':'application/json', Authorization:'Bearer ' + await u.getIdToken() };
      try{ if(RB_APPCHECK_SITE_KEY){ const t = await firebase.appCheck().getToken(false); if(t && t.token) h['X-Firebase-AppCheck'] = t.token; } }catch(e){}
      const r = await fetch('https://firestore.googleapis.com/v1/projects/' + FIREBASE_CONFIG.projectId + '/databases/(default)/documents/' + ref.path + ':runQuery', { method:'POST', headers:h,
        body: JSON.stringify({ structuredQuery:{ select:{ fields:[{ fieldPath:'__name__' }] }, from:[{ collectionId:sub }] } }) });
      if(r.ok) return (await r.json()).filter(x => x.document).map(x => ref.collection(sub).doc(x.document.name.split('/').pop()));
    }catch(e){}
    // from the server only: without a connection the device's own copy would say "nothing there"
    return (await origQueryGet.call(ref.collection(sub), { source:'server' })).docs.map(d => d.ref);
  }
  // Deleting a company also deletes its list pieces (first: the rules check the company document).
  const origDelete = FS.DocumentReference.prototype.delete;
  FS.DocumentReference.prototype.delete = function(){
    const path = this.path;
    if(!/^companies\/[^\/]+$/.test(path)) return origDelete.apply(this, arguments);
    return run(path, async () => {
      for(const sub of ['attachments', 'archives']){ // h134. If this fails for lack of a connection, nothing else is deleted and the person can try again
        try{ const refs = await refsIn(this, sub); for(let i = 0; i < refs.length; i += 40) await Promise.all(refs.slice(i, i + 40).map(r => origDelete.call(r))); }
        catch(e){ if(!isDenied(e)) throw e; }
      }
      try{ await R.dropTree(db.collection('teambooks').doc(this.id)); }catch(e){ if(!isDenied(e)) throw e; } // the copy without payroll
      try{
        const qs = await origQueryGet.call(this.collection(PIECES));
        await Promise.all(qs.docs.map(d => origDelete.call(d.ref)));
      }catch(e){ if(!isDenied(e)) console.warn('Storage: could not remove list pieces', e); }
      return { p: origDelete.call(this) };
    });
  };
  // the copy without payroll, with everything under it (h135)
  R.dropTree = async function(ref){
    for(const sub of ['archives', PIECES, 'st']){ const refs = await refsIn(ref, sub); for(let i = 0; i < refs.length; i += 40) await Promise.all(refs.slice(i, i + 40).map(r => origDelete.call(r))); }
    await origDelete.call(ref); delete R.man[ref.path]; delete R.gcs[ref.path]; delete R.seg[ref.path];
  };
  // is it stored, and which pieces does it use
  R.note = async function(ref){ const d = await origDocGet.call(ref); if(d.exists) noteRaw(ref.path, rawData(d)); return d.exists; };
  R._rawSet = (ref, d, o) => origSet.call(ref, d, o); // tests only: write exactly as an older app version would
  R._raw = rawData;
  R.flush = path => { const q = queues.get(path); return q ? q.tail : Promise.resolve(); };

  // ---- tidy-up of replaced pieces (online, editors, at most daily per document) ----
  // A piece is removed only if, inside one transaction, no list on the document points at it and it
  // was last written more than GC_MS ago. A save reuses a piece without rewriting it only if that piece
  // was written less than FRESH_MS ago (else it writes it again), so the two can never meet.
  R.collect = async function(ref){
    const path = ref.path;
    const ids = Object.keys(R.gcs[path] || {}).filter(id => Date.now() - R.gcs[path][id] > GC_MS).slice(0, 50);
    let removed = 0;
    for(const id of ids){
      const pref = pieceRef(path, id);
      await db.runTransaction(async tx => {
        const doc = await tx.get(ref), piece = await tx.get(pref);
        const raw = doc.exists ? rawData(doc) : {};
        const used = Object.keys(raw).some(k => isPieces(k) && raw[k] && isArr(raw[k].s) && raw[k].s.includes(id));
        const old = piece.exists && Date.now() - tsMs(rawData(piece).t) > GC_MS;
        if(!used && old){ tx.delete(pref); removed++; }
        // Drop the note once the piece is gone, or in use again (a later replacement notes it afresh).
        if(doc.exists && (used || old || !piece.exists)) tx.update(ref, new FS.FieldPath('zgc', id), FS.FieldValue.delete());
      });
      delete R.gcs[path][id];
    }
    return removed;
  };

  // ---- size estimate for the storage meter ----
  // Lists count at their JSON size times the compression ratio last seen for them (from the latest
  // read or write), so the meter moves as vouchers are added; everything else at its JSON size.
  R.estimate = function(company){
    if(!company || typeof company !== 'object') return 0;
    const path = 'companies/' + company.id;
    let rest = {}, bytes = 0;
    for(const k of Object.keys(company)){
      if(!zable(k, company[k]) && !(R.maps.has(k) && isMap(company[k]) && R.ratio[path + '|' + k] !== undefined)){ rest[k] = company[k]; continue; }
      const len = utf8(JSON.stringify(company[k]));
      const r = R.ratio[path + '|' + k];
      bytes += (r === undefined || len < MIN_ZIP ? len : Math.ceil(len * r)) + k.length + 3;
    }
    return bytes + utf8(JSON.stringify(rest));
  };
  // The room one company has: list pieces lift the 1 MiB document limit, unless the rules refuse them.
  // 10 MB compressed holds roughly 150,000-300,000 vouchers; past about 120,000 vouchers in the open
  // (unarchived) years the dashboard takes several seconds, so the 70%/90% warnings suggest archiving.
  R.limit = company => R.segOK === 'denied' || (company && company.id && !allowed('companies/' + company.id, company)) ? 1024 * 1024 : 10 * 1024 * 1024;
  // Re-save a document's plain lists in the compact form. Runs inside the document's write queue and
  // reads the document first, so it re-saves what is stored now, and any save the app makes meanwhile
  // is handed to Firestore after it (and so wins).
  R.migrate = function(ref){
    const path = ref.path;
    if(!R.enabled || !PATH_RE.test(path)) return Promise.resolve(false);
    return run(path, async () => {
      const snap = await ref.get();
      if(!allowed(path)) return { p: Promise.resolve(false) };
      const d = snap.exists ? snap.data() : null; // data() is what records which lists are still plain
      const fields = d ? (R.plain[path] || []) : [];
      if(!fields.length) return { p: Promise.resolve(false) };
      const data = {};
      for(const f of fields) if(isArr(d[f])) data[f] = d[f];
      const { out, after } = await pack(ref, path, data, true, plan(path, data));
      const p = origSet.call(ref, out, { merge: true }).then(() => { delete R.plain[path]; return true; });
      after();
      return { p };
    });
  };
  // ---- two people in one company at the same time ----
  // Every save used to send a whole list as this browser knew it, so the second of two saves dropped what the
  // first had added. While a company is open, a save now runs as one transaction: read what is stored now, put
  // the changes made elsewhere since this browser last saw it into the list being saved, then write.
  // - B.raw holds, per field, the stored form this browser's books are based on; comparing it with what is stored
  //   now tells what others changed. Nothing changed (the usual case) costs one small read.
  // - Lists are compared record by record. A record changed on both sides keeps the version being saved, and the
  //   other version is kept in "teamClash" and reported to R.team.onRemote. A record deleted on one side and changed on the other is kept.
  // - A live listener brings other people's changes into the open books.
  // - "tw" on the document: a revision number (so an older snapshot is never taken for a newer one) and who saved.
  // Other documents, and companies that are not open, are written as before.
  const T = R.team = { cur: null, on: true, dev: Math.random().toString(36).slice(2, 10), who: () => ({}), target: () => null, onRemote(){} };
  const isTime = v => !!v && typeof v.toMillis === 'function' && typeof v.isEqual === 'function';
  const isMap = v => !!v && typeof v === 'object' && !isArr(v) && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
  // A copy made of plain values only. Throws on anything else (a FieldValue, a Blob): such a save goes the old way.
  function copy(v){
    if(v === null || typeof v !== 'object') return typeof v === 'function' ? undefined : v;
    if(isArr(v)) return v.map(x => { const c = copy(x); return c === undefined ? null : c; });
    if(isTime(v)) return v; // a stored time never changes
    if(!isMap(v)) throw new Error('rbz: not a plain value');
    const o = {}; for(const k of Object.keys(v)){ const c = copy(v[k]); if(c !== undefined) o[k] = c; } return o;
  }
  function eq(a, b){
    if(a === b) return true;
    if(a === undefined || b === undefined || a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return a !== a && b !== b;
    if(isTime(a) || isTime(b)) return isTime(a) && isTime(b) && a.isEqual(b);
    if(isArr(a) !== isArr(b)) return false;
    if(isArr(a)){ if(a.length !== b.length) return false; for(let i = 0; i < a.length; i++) if(!eq(a[i], b[i])) return false; return true; }
    for(const k of Object.keys(a)) if(!eq(a[k], b[k])) return false;
    for(const k of Object.keys(b)) if(b[k] !== undefined && a[k] === undefined) return false;
    return true;
  }
  const KEYS = ['ledgerId','voucherId','entryIdx','itemId','employeeId','month','code','fy','key','k'];
  const sorted = v => isArr(v) ? v.map(sorted) : isMap(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, sorted(v[k])])) : v;
  function keyList(list){
    const n = new Map();
    return list.map(x => {
      let k;
      if(isMap(x)){ if(x.id != null) k = 'i:' + x.id; else { const c = KEYS.filter(f => x[f] != null); k = c.length ? 'c:' + c.map(f => f + '=' + x[f]).join('|') : 'j:' + JSON.stringify(sorted(x)); } }
      else k = 'j:' + JSON.stringify(sorted(x));
      const m = (n.get(k) || 0) + 1; n.set(k, m); return m > 1 ? k + '#' + m : k;
    });
  }
  const byKey = list => { const ks = keyList(list), m = new Map(); ks.forEach((k, i) => m.set(k, list[i])); return { ks, m }; };
  // Puts what changed from "was" to "now" into the list "mine", in place. ws: the list as it stood in this browser
  // when it matched "was" (it can differ where opening a company tidies old records). Returns what was done.
  function intoList(mine, was, now, ws, notes, f, part, lost){
    const A = byKey(was), Z = byKey(now), S = ws ? byKey(ws).m : null, todo = [], res = { add: [], edit: [], del: [] };
    for(const k of Z.ks) if(!A.m.has(k)) todo.push(k); else if(!eq(A.m.get(k), Z.m.get(k))) todo.push(k);
    const gone = A.ks.filter(k => !Z.m.has(k));
    if(!todo.length && !gone.length) return res;
    const at = new Map(); keyList(mine).forEach((k, i) => at.set(k, i));
    const mineIs = (k, x) => eq(x, A.m.get(k)) || (S && S.has(k) && eq(x, S.get(k)));
    const adds = [], drop = new Set();
    for(const k of todo){
      const n = Z.m.get(k), had = A.m.has(k), i = at.get(k);
      if(i === undefined){ adds.push(k); if(had && notes) notes.push({ f, kind: 'restored', theirs: n }); (had ? res.edit : res.add).push(n); continue; }
      const x = mine[i];
      if(eq(x, n)) continue;
      if(lost || (had && mineIs(k, x))){
        const c = copy(n);
        if(isMap(x) && isMap(c)){ for(const q of Object.keys(x)) if(!(q in c)) delete x[q]; Object.assign(x, c); } else mine[i] = c;
        res.edit.push(n);
      } else if(notes) notes.push({ f, kind: 'both', mine: x, theirs: n });
    }
    for(const k of gone){
      const i = at.get(k); if(i === undefined) continue;
      if(mineIs(k, mine[i])){ drop.add(mine[i]); res.del.push(A.m.get(k)); } else if(notes) notes.push({ f, kind: 'kept', mine: mine[i] });
    }
    if(drop.size){ let w = 0; for(let i = 0; i < mine.length; i++) if(!drop.has(mine[i])) mine[w++] = mine[i]; mine.length = w; }
    if(adds.length){
      // a new record goes after the one it follows there, so lists kept newest-first stay newest-first
      const place = new Map(); keyList(mine).forEach((k, i) => place.set(k, i));
      const after = new Map(), head = [], tail = [], order = new Map(Z.ks.map((k, i) => [k, i]));
      for(const k of adds){
        let i = order.get(k) - 1; while(i >= 0 && !place.has(Z.ks[i])) i--;
        if(i >= 0){ const p = place.get(Z.ks[i]); if(!after.has(p)) after.set(p, []); after.get(p).push(copy(Z.m.get(k))); }
        else if(part || !Z.ks.some(q => place.has(q))) tail.push(copy(Z.m.get(k))); else head.push(copy(Z.m.get(k)));
      }
      const out = head; mine.forEach((x, i) => { out.push(x); if(after.has(i)) for(const y of after.get(i)) out.push(y); });
      for(const y of tail) out.push(y);
      mine.length = 0; for(const y of out) mine.push(y);
    }
    return res;
  }
  const own = (o, k) => isMap(o) && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
  // One value (not a big list). save = true: what to store, starting from "now"; save = false: this browser's value
  // brought up to date. whole: a key missing from "mine" means it was removed (else the caller sent only some keys).
  function blend(mine, ws, was, now, save, whole, notes, f, name){
    if(isMap(mine) && isMap(now)){
      const out = save ? {} : mine, W = isMap(ws) ? ws : {}, A = isMap(was) ? was : {};
      for(const k of new Set([...Object.keys(now), ...Object.keys(mine), ...Object.keys(A)])){
        if(k === '__proto__') continue;
        const m = own(mine, k), n = own(now, k), a = own(A, k), w = own(W, k), theirs = !eq(a, n), ours = !eq(m, w) && (whole || m !== undefined);
        let v;
        if(isMap(m) && isMap(n)) v = save || theirs ? blend(m, w, a, n, save, whole, notes, f, k) : m;
        else if(save) v = !ours ? n : !theirs ? m : both(m, w, a, n, notes, f, k);
        else v = !theirs ? m : !ours ? copy(n) : both(m, w, a, n, notes, f, k);
        if(v === undefined) delete out[k]; else out[k] = v;
      }
      return out;
    }
    const theirs = !eq(was, now), ours = !eq(mine, ws === undefined ? was : ws);
    return save ? (!ours ? now : !theirs ? mine : both(mine, ws, was, now, notes, f, name)) : (!theirs ? mine : !ours ? copy(now) : both(mine, ws, was, now, notes, f, name));
  }
  function both(m, w, a, n, notes, f, name){
    if(m === undefined) return copy(n);          // removed here, changed there: keep it
    if(n === undefined || eq(m, n)) return m;
    if(name === 'no' && a === undefined && typeof n === 'string') return n; // a number already given to an entry stays
    if(isArr(m) && isArr(n)){ const l = m.slice(); intoList(l, isArr(a) ? a : [], n, isArr(w) ? w : null, notes, f); return l; }
    if(typeof m === 'number' && typeof n === 'number' && /next|seq|last|count|no$/i.test(name || '')) return Math.max(m, n); // a running number never goes back
    return m;
  }
  // ---- the stored form of one field ----
  const form = (raw, f) => ({ p: raw[f], z: raw['z_' + f], s: raw['zs_' + f] && raw['zs_' + f].s, m: raw['zm_' + f] && raw['zm_' + f].s });
  const bytesSame = (a, b) => { const x = a.toUint8Array(), y = b.toUint8Array(); if(x.length !== y.length) return false; for(let i = 0; i < x.length; i++) if(x[i] !== y[i]) return false; return true; };
  const idsSame = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const sameForm = (a, b) => (!!a.m === !!b.m) && (!a.m || idsSame(a.m, b.m)) && (!!a.z === !!b.z) && (!!a.s === !!b.s) && (!a.z || bytesSame(a.z, b.z)) && (!a.s || (a.s.length === b.s.length && a.s.every((x, i) => x === b.s[i]))) && eq(a.p, b.p);
  const fieldsOf = raw => { const s = new Set(); for(const k of Object.keys(raw)) if(k !== 'zgc' && k !== 'tw') s.add(isPieces(k) ? k.slice(3) : k.startsWith('z_') ? k.slice(2) : k); return s; };
  async function pieceText(B, id){
    if(B.txt.has(id)) return B.txt.get(id);
    const d = await origDocGet.call(pieceRef(B.path, id)), b = d.exists ? d.data().b : null;
    if(!b || typeof b.toUint8Array !== 'function') throw Object.assign(new Error('rbz: missing piece ' + id), { rbzMissing: true });
    const t = dec.decode(gunzip(b.toUint8Array())); B.txt.set(id, t); if(B.txt.size > 40) B.txt.delete(B.txt.keys().next().value); return t;
  }
  async function unform(B, x, f, skip){
    let packed;
    if(x.m){ const o = mapOf([].concat(...(await Promise.all(x.m.map(id => pieceText(B, id)))).map(t => JSON.parse(t)))); return isMap(x.p) ? overMap(o, x.p) : o; }
    if(x.s) packed = [].concat(...(await Promise.all(x.s.filter(id => !skip || !skip.has(id)).map(id => pieceText(B, id)))).map(t => JSON.parse(t)));
    else if(x.z) packed = JSON.parse(dec.decode(gunzip(x.z.toUint8Array())));
    return packed === undefined ? x.p : isArr(x.p) && isArr(packed) ? mergeLists(packed, x.p, B.path, f) : packed;
  }
  // { was, now } of one field. Pieces both versions share hold the same records, so they are left out of both.
  async function change(B, was, now, f){
    let a = null, b = null, part = false;
    if(was.s && now.s && was.p === undefined && now.p === undefined){ a = new Set(now.s); b = new Set(was.s); part = was.s.some(x => a.has(x)); }
    try{ const [w, n] = await Promise.all([unform(B, was, f, a), unform(B, now, f, b)]); return { was: w, now: n, part }; }
    catch(e){
      if(!e || !e.rbzMissing) throw e;
      // The version this browser started from is gone (a tab left open for a month): keep everything found on either side.
      return { was: was.m || now.m ? {} : [], now: await unform(B, now, f), part: true, lost: true };
    }
  }
  const listy = c => (isArr(c.was) || c.was === undefined) && (isArr(c.now) || c.now === undefined) && (isArr(c.was) || isArr(c.now));
  const jobList = (job, f) => job.val[f] || (job.val[f] = JSON.parse(job.pl[f].text));
  // Other people's changes, into the open books and into saves still waiting for their turn.
  function spread(B, changes, notes){
    const sum = {};
    for(const f of Object.keys(changes)){
      const c = changes[f], ws = B.ws[f];
      const go = (hold, tell) => {
        const v = hold[f];
        if(listy(c) && (isArr(v) || v === undefined)){ if(!isArr(v)) hold[f] = []; const r = intoList(hold[f], c.was || [], c.now || [], ws, tell, f, c.part, c.lost); if(tell) sum[f] = r; }
        else { const r = blend(v, ws === undefined ? c.was : ws, c.was, c.now, false, true, tell, f, f); if(r === undefined) delete hold[f]; else hold[f] = r; if(tell) sum[f] = true; }
      };
      if(B === T.cur) for(const h of T.target(B, f) || []) if(h) go(h.o, h.tell ? notes : null);
      for(const job of B.jobs) if(f in job.data){ if(job.pl[f] && job.pl[f].text !== undefined) jobList(job, f); go(job.val, null); job.redo.add(f); }
      if(ws !== undefined){ const h = { [f]: ws }; const w0 = B.ws[f]; B.ws[f] = undefined; go(h, null); B.ws[f] = h[f] === undefined ? w0 : h[f]; }
    }
    return sum;
  }
  T.rawOf = snap => rawData(snap);
  T.begin = function(path, raw, hold){
    T.end();
    const B = T.cur = { path, raw: {}, ws: {}, r: Number(raw.tw && raw.tw.r) || 0, jobs: [], txt: new Map(), latest: null, stop: null };
    for(const f of fieldsOf(raw)) B.raw[f] = form(raw, f);
    T.rebase(B, hold);
    const ref = db.doc(path);
    try{
      B.stop = origDocSnap.call(ref, { includeMetadataChanges: true }, snap => {
        if(B !== T.cur){ T.stop(B); return; }
        const md = snap.metadata || {};
        if(!snap.exists || md.hasPendingWrites || md.fromCache) return;
        const had = B.latest; B.latest = snap; if(had) return;
        run(path, async () => { const s = B.latest; B.latest = null; if(s && B === T.cur) try{ await catchUp(B, s); }catch(e){ console.warn('Live update skipped', e); } return { p: Promise.resolve() }; });
      }, e => { console.warn('Live updates stopped', e); });
    }catch(e){ console.warn('Live updates are not available', e); }
    return B;
  };
  // How each field looks in this browser right after opening, where that can differ from what is stored.
  T.rebase = function(B, hold){ for(const f of Object.keys(hold || {})){ const v = hold[f]; if(v == null || (isArr(v) && v.length > 500)) continue; try{ B.ws[f] = copy(v); }catch(e){} } };
  T.stop = B => { if(B && B.stop){ const s = B.stop; B.stop = null; try{ s(); }catch(e){} } };
  T.end = () => { const B = T.cur; T.cur = null; T.stop(B); };
  async function catchUp(B, snap){
    const raw = rawData(snap), r = Number(raw.tw && raw.tw.r) || 0;
    if(r < B.r) return; // older than what this browser already saved
    const ch = {}, forms = {};
    for(const f of new Set([...fieldsOf(raw), ...Object.keys(B.raw)])){
      const now = form(raw, f), was = B.raw[f] || {};
      if(!sameForm(was, now)){ ch[f] = await change(B, was, now, f); forms[f] = now; }
    }
    if(B !== T.cur) return;
    noteRaw(B.path, raw); B.r = r;
    if(!Object.keys(ch).length) return;
    const notes = [], sum = spread(B, ch, notes);
    Object.assign(B.raw, forms);
    T.onRemote(sum, raw.tw || {}, notes);
  }
  const canTeam = (path, data) => { const B = T.cur; if(!T.on || !B || B.path !== path || !isMap(data)) return false; for(const k of Object.keys(data)) if(/[.~*\/\[\]]/.test(k) || isMeta(k)) return false; return true; };
  // Returns null when this save has to go the old way.
  T.save = function(ref, data, whole){
    const path = ref.path, B = T.cur; if(!canTeam(path, data)) return null;
    const job = { data: {}, val: {}, n: {}, pl: plan(path, data), redo: new Set(), whole };
    try{ for(const k of Object.keys(data)){ if(k === 'tw' || data[k] === undefined) continue; job.data[k] = true; if(isArr(data[k])) job.n[k] = data[k].length; if(!job.pl[k] || job.pl[k].text === undefined) job.val[k] = copy(data[k]); } }
    catch(e){ return null; }
    B.jobs.push(job);
    return watch(path, run(path, async () => { B.jobs.splice(B.jobs.indexOf(job), 1); await commit(B, ref, job); return { p: Promise.resolve() }; }));
  };
  const code = e => String((e && e.code) || '').replace(/^firestore\//, '');
  const nap = ms => new Promise(r => setTimeout(r, ms));
  async function commit(B, ref, job){
    for(let n = 0;; n++){
      try{ return await attempt(B, ref, job); }
      catch(e){
        const c = code(e), off = c === 'unavailable' || (typeof navigator !== 'undefined' && navigator.onLine === false);
        if(!off && !(n < 7 && /^(aborted|failed-precondition|deadline-exceeded|cancelled|internal|unknown|resource-exhausted)$/.test(c)) && !(e && e.rbzMissing && n < 2)) throw e;
        await nap(off ? 3000 : 200 + Math.random() * 400 * (n + 1)); // no connection: keep trying, as an ordinary write does
      }
    }
  }
  async function attempt(B, ref, job){
    const path = B.path, done = await db.runTransaction(async tx => {
      const snap = await tx.get(ref);
      if(!snap.exists) throw Object.assign(new Error('This company no longer exists'), { code: 'not-found' });
      const raw = rawData(snap), ch = {}, notes = [], write = {}, pl = {}, mine = {};
      noteRaw(path, raw);
      for(const f of Object.keys(job.data)){
        const now = form(raw, f), was = B.raw[f] || {}, same = sameForm(was, now), text = job.pl[f] && job.pl[f].text !== undefined;
        if(!same) ch[f] = await change(B, was, now, f);
        const c = ch[f] || null, big = text && !job.redo.has(f);
        if(big && same){ write[f] = new Array(job.n[f]); pl[f] = job.pl[f]; continue; }  // untouched elsewhere: exactly as captured
        const v = mine[f] = text ? jobList(job, f) : job.val[f];
        if(isArr(v) && !KEEP.has(f) && (same || listy(c))){ const l = copy(v); if(c) intoList(l, c.was || [], c.now || [], B.ws[f], notes, f, c.part, c.lost); write[f] = l; }
        else { const cur = same ? (was.m ? await unform(B, was, f) : was.p) : null, at = same ? cur : c.now, w = same ? cur : c.was, x = blend(v, B.ws[f] === undefined ? w : B.ws[f], w, at, true, job.whole || T.isWhole(f), notes, f, f); write[f] = x === undefined ? null : x; }
      }
      const clash = notes.filter(x => x.kind === 'both' && isMap(x.theirs) && x.f !== 'vSeals'); // a seal follows its voucher, which is already in the list
      if(clash.length){
        const now = form(raw, 'teamClash'), old = (now.p || now.z || now.s) ? await unform(B, now, 'teamClash') : [], by = raw.tw || {}, me = T.who();
        write.teamClash = clash.slice(0, 10).map((x, i) => ({ id: 'tc_' + Date.now().toString(36) + i + T.dev.slice(0, 4), at: new Date().toISOString(), f: x.f, rid: x.theirs.id || '', theirs: copy(x.theirs), theirsBy: by.n || '', by: me.n || '' })).concat(isArr(old) ? old : []).slice(0, 40);
      }
      Object.assign(pl, plan(path, Object.fromEntries(Object.keys(write).filter(f => !pl[f]).map(f => [f, write[f]])), true));
      for(const f of Object.keys(write)) if(write[f] === null && raw['zm_' + f]) pl[f] = { mode: 'plain', map: true };
      const { out, after } = await pack(ref, path, write, true, pl, true);
      if(out.zgc){ for(const id of Object.keys(out.zgc)) out['zgc.' + id] = out.zgc[id]; delete out.zgc; }
      const r = Math.max(B.r, Number(raw.tw && raw.tw.r) || 0) + 1;
      out.tw = Object.assign({ r, at: new Date().toISOString(), d: T.dev }, T.who());
      tx.update(ref, out);
      return { out, after, ch, notes, r, by: raw.tw || {}, write, mine };
    });
    done.after(); B.r = done.r;
    // bring the open books, and saves still waiting, up to what others had changed
    const notes = [], has = Object.keys(done.ch).length;
    const wsNow = {};
    for(const f of Object.keys(job.data)) if(B.ws[f] !== undefined){ const v = f in done.mine ? done.mine[f] : jobList(job, f); wsNow[f] = isArr(v) && v.length > 500 ? undefined : copy(v); }
    const keepWs = Object.assign({}, B.ws);
    const sum = has ? spread(B, done.ch, notes) : null;
    for(const f of Object.keys(wsNow)){
      const c = done.ch[f]; let v = wsNow[f];
      if(v !== undefined && c){ if(isArr(v) && listy(c)) intoList(v, c.was || [], c.now || [], keepWs[f], null, f, c.part); else v = blend(v, keepWs[f], c.was, c.now, false, true, null, f, f); }
      if(v === undefined) delete B.ws[f]; else B.ws[f] = v;
    }
    for(const f of Object.keys(done.write)){ // the stored form now; a removed form is a delete marker, not a value
      const z = done.out['z_' + f], q = done.out['zs_' + f], m = done.out['zm_' + f];
      B.raw[f] = m && isArr(m.s) ? { m: m.s } : q && isArr(q.s) ? { s: q.s } : z && typeof z.toUint8Array === 'function' ? { z } : { p: done.out[f] };
    }
    if(done.write.teamClash) for(const h of T.target(B, 'teamClash') || []) if(h) h.o.teamClash = copy(done.write.teamClash);
    const seen = new Set(done.notes.map(x => x.f + (x.theirs || x.mine || {}).id));
    const all = done.notes.concat(notes.filter(x => !seen.has(x.f + (x.theirs || x.mine || {}).id)));
    if(has && B === T.cur) T.onRemote(sum, done.by, all);
    return true;
  }
  T.isWhole = () => false;
  T._ = { intoList, blend, eq, copy, keyList };
  R.afterWrite = function(){}; R.onTooBig = function(){};
  R.gzip = gzip; R.gzipStored = gzipStored; R.gunzip = gunzip; R.crc32 = crc32; R.cut = cut; R._map = { rowsOf, mapOf, overMap, leaves };
  R.core = { cut, rowsOf, mapOf, overMap, hashText, idHash, leaves, utf8, isPieces, isMeta, zable, mapable, MIN_ZIP, INLINE_RAW_MAX, PIECES }; return R;
})();
const BOOK_MAPS = ['spendControl','secretarial','gstCompliance','einvoiceRegister','einvHub','uaeTax','uaeCorp','afTax','afCorp','usTax','usCorp',
  'gbTax','gbCorp','inTax','aiBook','vEntry','modx','mfg','projx','cosx','firmx','finos'];
RBZ.maps = new Set([...BOOK_MAPS, 'invLinks', 'acLinks']);
return RBZ;
};
