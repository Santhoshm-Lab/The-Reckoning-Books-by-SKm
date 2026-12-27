// Refuses new places in index.html that write a date, a month or an amount by hand (test/verify_h143_money_dates.js runs it).
//   dates    rbDate(d), rbDate(d, 'long'), rbMon('2026-09'), rbWhen(d, { weekday, day, month, year, hour, minute })
//   amounts  rbMoney(n), or the country's own afMoney(n), usMoney(n), giM(n): the minus stands before the currency
//   node tools/date-check.js            lists what it finds
const fs = require('fs'), path = require('path');
const RULES = [
  [/\.toLocale(?:Date|Time)String\((?!'en-CA')/, 'a date written by the browser: use rbDate, rbMon or rbWhen'],
  [/\.toLocaleString\('en-(?:IN|GB|US)', ?\{[^}]*(?:month|weekday|hour) ?:/, 'a date written by the browser: use rbWhen'],
  [/new Date\([^()]*\)\.toLocaleString\(/, 'a date written by the browser: use rbWhen'],
  [/(?:[Dd]ated|\bon|due|[Aa]s at|[Bb]efore|[Rr]esigned|[Ss]ince|from|until) (?:<[a-z]+>)?\$\{(?:escapeHtml\()?[\w.[\]]*(?:\.date|Date|\.due)\)?\}/, 'a year-month-day date on a screen: use rbDate'],
  [/(?:for|of|—) (?:<[a-z]+>)?\$\{(?:escapeHtml\(|cosE\()?(?:mk|payrollMonth|\w+\.mk|\w+\.month)\)?\}/, 'a year-month on a screen: use rbMon'],
  [/'-[$£€₹]'|\bsym \+ ' ?' \+ (?:\(?Number|n\.to|v\.to)/, 'a minus after the currency, or a plain hyphen: use the minus sign before the currency'],
];
// what may stay: names of months asked from the browser in the reader's language, and one check of the browser's time zone
const MAY = [/function rbMonthName\(/, /const tm = s => /];
function check(html){
  const from = html.indexOf('<body>'), out = [], first = html.slice(0, from).split('\n').length;
  html.slice(from).split('\n').forEach((l, i) => { if(/^const RB_I18N_DATA|^\s*(?:\/\/|\*)/.test(l) || MAY.some(r => r.test(l))) return; for(const [re, why] of RULES){ const m = re.exec(l); if(m && !/console\.|csv/i.test(l.slice(Math.max(0, m.index - 60), m.index))) out.push(`${first + i}: ${l.slice(Math.max(0, m.index - 40), m.index + 70).trim()}   → ${why}`); } });
  return out;
}
module.exports = { check };
if(require.main===module){ const r = check(fs.readFileSync(process.argv.find(a => /\.html$/.test(a)) || path.join(__dirname, '../index.html'), 'utf8')); console.log(r.length ? r.join('\n') : 'All dates and amounts use the shared functions.'); process.exit(r.length ? 1 : 0); }
