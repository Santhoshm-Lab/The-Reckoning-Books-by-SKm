// Counts the style values typed by hand in index.html, so that the number can only go down (test/verify_h138_lists.js).
// The lists: text 12 13 14 16 19 23 28 40 px, corners 0 2 6 8 12 20 px or fully round, and the names at the top of index.html for colours,
// shadows (--sh-menu --sh-pop), movement (--d1 --d2 --d3 --ease) and layers. Printed documents and the front page have their own rules.
//   node tools/style-count.js            shows the counts
//   node tools/style-count.js --save     keeps them as the new limit, after a clean-up
const fs = require('fs'), path = require('path');
const TEXT = new Set(['12', '13', '14', '16', '19', '23', '28', '40']), CORNER = new Set(['0', '2', '6', '8', '12', '20', '50', '99', '100', '999', '9999']);
const OWN = /landing|\.lp-(?!(sec|opt|name|meta|create|empty|foot|list|chev|input|native)\b)|\.ln-|\.lx-|\.fx-|\.fd-|\.lm-|\.ak-|\.rb-boot|\.rb-splash|\.login|\.auth|rb-waves|\.lg-|\.rba|\.ra-|\.navic|\.ts2|rb-opening|rb-maint|print|pdfInvoice|cheque|\.is-present|preso|slide|rbp-|\.lbl-|chat-|\.gbt/i;
function count(html){
  const head = html.slice(0, html.indexOf('<body>')), css = [...head.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const C = new Set(), S = new Set(), T = new Set(), Z = new Set(), out = { text:[], corner:[] };
  for(const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
    const sel = m[1].trim().replace(/\s+/g, ' '), body = m[2]; if(OWN.test(sel) || /^(from|to|[\d.]+%)/.test(sel) || /@font-face|@page/.test(sel)) continue;
    for(const d of body.split(';')){
      const i = d.indexOf(':'); if(i < 0) continue; const p = d.slice(0, i).trim().toLowerCase(), v = d.slice(i + 1).trim();
      if(!/url\(/.test(v)) (v.match(/#[0-9a-f]{3,8}\b/gi) || []).forEach(x => C.add(x.toLowerCase()));
      if(p==='font-size' || p==='font'){ const n = (v.match(/(?<![\w.-])(\d*\.?\d+)px/) || [])[1]; if(n && !TEXT.has(n)) out.text.push(sel.slice(-60) + ' ' + n); }
      if(/^border(-\w+)*-radius$/.test(p) && !/calc|var/.test(v)) for(const x of v.matchAll(/(?<![\w.-])(\d*\.?\d+)px/g)) if(!CORNER.has(x[1])) out.corner.push(sel.slice(-60) + ' ' + x[1]);
      if(p==='box-shadow' && !/^(none|inherit|var\()/.test(v) && !/inset|(^|[\s,])0(px)? 0(px)? 0(px)? /.test(v)) S.add(v);
      if(/^transition/.test(p)) (v.match(/(?<![\w.])\d*\.?\d+m?s\b/g) || []).forEach(x => parseFloat(x) && T.add(x));
      if(p==='z-index' && /^\d+$/.test(v)) Z.add(v);
    }
  }
  return { colours:C.size, shadows:S.size, times:T.size, layers:Z.size, text:out.text.length, corners:out.corner.length, where:out };
}
module.exports = { count };
if(require.main===module){
  const c = count(fs.readFileSync(process.argv.find(a => /\.html$/.test(a)) || path.join(__dirname, '../index.html'), 'utf8')); if(process.argv.includes('--where')) console.log(c.where); delete c.where; console.log(c);
  if(process.argv.includes('--save')) fs.writeFileSync(path.join(__dirname, 'style-limit.json'), JSON.stringify(c, null, 1) + '\n');
}
