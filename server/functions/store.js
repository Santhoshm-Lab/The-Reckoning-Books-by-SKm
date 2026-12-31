// Reads and writes one company in the storage form of the app (packed lists, pieces), inside one transaction.
const zlib = require('zlib'), core = require('./core.js');
class Ref { } Ref.prototype.get = Ref.prototype.set = Ref.prototype.update = Ref.prototype.delete = Ref.prototype.onSnapshot = function(){}; class Query { } Query.prototype.get = function(){}; class Snap { } Snap.prototype.data = function(){};
const RBZ = core.storage({ firestore:{ DocumentReference:Ref, DocumentSnapshot:Snap, QueryDocumentSnapshot:class extends Snap {}, Query, FieldValue:{}, Blob:{}, FieldPath:class {} } }, null), C = RBZ.core;
const bytes = b => b && b.toUint8Array ? b.toUint8Array() : b instanceof Uint8Array ? new Uint8Array(b) : null, text = u8 => new TextDecoder().decode(RBZ.gunzip(u8)), isMap = v => !!v && typeof v==='object' && !Array.isArray(v) && Object.getPrototypeOf(v)===Object.prototype;
async function open(tx, ref, fields){ // fields: only these are unpacked; the rest is left as it is
  const s = await tx.get(ref); if(!s.exists) return null; const raw = s.data(), d = {}; for(const k of Object.keys(raw)) if(!C.isMeta(k)) d[k] = raw[k];
  const need = Object.keys(raw).filter(C.isPieces).filter(k => fields.includes(k.slice(3))), got = await Promise.all(need.map(k => Promise.all((raw[k].s || []).map(id => tx.get(ref.collection(C.PIECES).doc(id))))));
  need.forEach((k, i) => { const parts = got[i].map(p => { if(!p.exists) throw new Error('a stored piece is missing'); return JSON.parse(text(bytes(p.data().b))); }); let v = [].concat(...parts); const f = k.slice(3); if(k.startsWith('zm_')){ v = C.mapOf(v); if(isMap(d[f])) v = C.overMap(v, d[f]); } else if(Array.isArray(d[f])) v = join(v, d[f]); d[f] = v; });
  for(const k of Object.keys(raw)) if(k.startsWith('z_') && fields.includes(k.slice(2))){ const f = k.slice(2), v = JSON.parse(text(bytes(raw[k]))); d[f] = Array.isArray(d[f]) ? join(v, d[f]) : v; }
  return { d, raw };
}
const join = (packed, plain) => { const at = new Map(packed.map((x, i) => [x && x.id, i])), out = packed.slice(); plain.forEach(x => { if(x && at.has(x.id)) out[at.get(x.id)] = x; else out.push(x); }); return out; };
function put(tx, ref, raw, change, FV, who){ // writes the changed lists and maps, and raises the revision number that open browsers listen to
  const out = {}, key = 'm', old = f => (raw['zs_' + f] || raw['zm_' + f] || { s:[] }).s || [], gc = {};
  for(const f of Object.keys(change)){ const v = change[f], list = Array.isArray(v), whole = JSON.stringify(v), size = C.utf8(whole), big = list ? size > C.INLINE_RAW_MAX : RBZ.maps.has(f) && RBZ.mapBig(size, C.leaves(v)); let keep = new Set();
    if(!list && !RBZ.maps.has(f)){ out[f] = v; continue; }
    if(big){ const ids = C_cut(list ? v : C.rowsOf(v, size)).map(t => { const id = f.replace(/[^A-Za-z0-9_]/g, '_') + '-' + key + '-' + C.hashText(t); if(!keep.has(id)){ keep.add(id); tx.set(ref.collection(C.PIECES).doc(id), { b:zlib.gzipSync(t), t:FV.serverTimestamp(), p:ref.path, f }); } return id; }); out[(list ? 'zs_' : 'zm_') + f] = { s:ids, n:list ? v.length : Object.keys(v).length, b:0 }; out[f] = FV.delete(); if(list) out['z_' + f] = FV.delete(); }
    else if(list && size >= C.MIN_ZIP){ out['z_' + f] = zlib.gzipSync(whole); out[f] = FV.delete(); out['zs_' + f] = FV.delete(); }
    else { out[f] = v; if(list){ out['z_' + f] = FV.delete(); out['zs_' + f] = FV.delete(); } else out['zm_' + f] = FV.delete(); }
    old(f).forEach(id => { if(!keep.has(id)) gc[id] = Date.now(); }); }
  for(const id in gc) out['zgc.' + id] = gc[id]; const tw = raw.tw || {}; out.tw = { r:(+tw.r || 0) + 1, at:new Date().toISOString(), d:'server', u:who.id, n:who.name || '' }; tx.update(ref, out);
}
const C_cut = C.cut; module.exports = { open, put, RBZ };
