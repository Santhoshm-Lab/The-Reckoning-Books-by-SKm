// Ask Your Books, stage A: a 200-question bank across five countries, plus the answer card's new buttons.
// New skills checked here:
//  · who paid me / whom did I pay (over a period), one party's payments, when a party last paid, a party's unpaid invoices
//  · follow-ups: "and expenses?", "only cash", "only bank", "show me the vouchers", "same for last year", "when did they last pay?"
//  · country wording: VAT (UAE, Saudi Arabia, UK, Russia) or sales tax (USA) instead of GST, the right currency in CSV headers
//  · every figure offers "See the vouchers behind this"; answers download as Excel or PDF; 👍 / 👎 with "Tell Support"
// Everything that was already answered (India demo books) is re-asked so nothing regresses.
// "Today" is pinned to 18 Dec 2026; the India demo books end on 30 Sep 2026, the others on 30 Nov 2026.
const { open } = require('./harness');
const FILE = process.env.RB_FILE || '/home/claude/rb/index.html';
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const clean = es => es.filter(e => !/favicon|net::|Failed to load resource/i.test(e));
const TODAY = '2026-12-18';
const hasAct = (a, act) => a.acts.some(x => x.act === act);

// [question, check, label]; a question starting with '>' is a follow-up to the one before
const INDIA = [
  ['What is my revenue this year?', a => a.intent === 'metric' && a.metric === 'revenue' && /FY 2026-27/.test(a.period), 'revenue this year'],
  ['revenue last year', a => a.metric === 'revenue' && /FY 2025-26/.test(a.period), 'revenue last year'],
  ['profit in August 2026', a => a.metric === 'profit' && /August 2026/.test(a.period), 'profit in a named month'],
  ['expenses in Q1', a => a.metric === 'expense' && /Q1 FY 2026-27/.test(a.period), 'expenses in Q1'],
  ['purchases this year', a => a.metric === 'purchase', 'purchases'],
  ['net margin this year', a => a.metric === 'margin', 'net margin'],
  ['revenue by month this year', a => a.intent === 'trend', 'revenue by month'],
  ['sales trend last year', a => a.intent === 'trend' && /FY 2025-26/.test(a.period), 'sales trend last year'],
  ['top 5 expenses last year', a => a.intent === 'top', 'top expenses'],
  ['expenses by category this year', a => a.intent === 'top', 'expenses by category'],
  ['where does my money go', a => a.intent === 'top', 'where the money goes'],
  ['why did profit change', a => a.intent === 'explain', 'why profit changed'],
  ['why did expenses go up in September 2026', a => a.intent === 'explain' && a.metric === 'expense', 'why expenses went up'],
  ['what is my cash position', a => a.intent === 'cash' && a.title === 'Cash & bank', 'cash position'],
  ['>only cash', a => a.intent === 'cash' && a.title === 'Cash in hand' && a.payMode === 'cash', 'follow-up: only cash'],
  ['>only bank', a => a.intent === 'cash' && a.title === 'Bank balances', 'follow-up: only bank'],
  ['cash flow this year', a => a.intent === 'cashflow', 'cash flow'],
  ['will I run out of cash', a => a.title === 'Cash outlook', 'cash outlook'],
  ['forecast expenses for the next 6 months', a => a.intent === 'forecast' && a.metric === 'expense', 'expense forecast'],
  ['anything unusual this month', a => a.intent === 'anomaly', 'anomalies'],
  ['how is my business doing', a => a.intent === 'summary', 'summary'],
  ['show all my ratios', a => a.intent === 'ratio', 'all ratios'],
  ['what is my current ratio', a => a.intent === 'ratio', 'current ratio'],
  ['what is my DSO', a => a.intent === 'ratio', 'DSO'],
  ['debt to equity ratio', a => a.intent === 'ratio', 'debt to equity'],
  ['balance sheet', a => a.intent === 'bs', 'balance sheet'],
  ['trial balance', a => a.intent === 'tb', 'trial balance'],
  ['total assets', a => a.intent === 'bs', 'total assets'],
  ['what is my GST position', a => a.intent === 'gst' && a.title === 'GST position', 'GST position (India keeps GST)'],
  ['What is my sales tax position?', a => a.intent === 'gst' && a.title === 'GST position', '"sales tax" in India is the GST position'],
  ['TDS', a => a.intent === 'tds', 'TDS'],
  ['how many vouchers this month', a => a.intent === 'count', 'voucher count'],
  ['how many payments last year', a => a.intent === 'count', 'payment count'],
  ['show the latest receipts', a => a.intent === 'txns', 'latest receipts'],
  ['largest payments this year', a => a.intent === 'txns', 'largest payments'],
  ['payments over 1 lakh last year', a => a.intent === 'txns' && a.min === 100000, 'payments over 1 lakh'],
  ['journals in September 2026', a => a.intent === 'txns' && /September 2026/.test(a.period), 'journals in a month'],
  ['How much rent did I pay last year?', a => a.intent === 'ledgerflow', 'rent last year'],
  ['what is my stock worth', a => a.intent === 'stock', 'stock value'],
  ['which items are not moving', a => a.intent === 'deadstock', 'dead stock'],
  ['which items are running low', a => a.intent === 'lowstock', 'low stock'],
  ['how do I reconcile my bank', a => a.kind === 'kb', 'help: reconcile'],
  ['how do I file GSTR-1', a => a.kind === 'kb' && /GST returns/.test(a.title), 'help: GST returns (India)'],
  ['what is input tax credit', a => a.kind === 'kb' && a.title === 'Input tax credit', 'help: ITC (India)'],
  ['what is depreciation', a => a.kind === 'kb', 'help: depreciation'],
  ['open day book', a => a.intent === 'nav', 'navigation'],
  ['hello', a => a.intent === 'greet', 'greeting'],
  ['thanks', a => a.intent === 'thanks', 'thanks'],
  ['what can you do', a => a.intent === 'capabilities', 'capabilities'],
  ['paid rent 5000 cash', a => a.intent === 'draft', 'draft a voucher'],
  ['Which customer pays the slowest?', a => a.intent === 'receivables', 'slow payers'],
  ['Unpaid invoices', a => a.intent === 'receivables', 'unpaid invoices, no party named'],
  ['What bills are due this week?', a => a.intent === 'payables', 'bills due'],
  // new: who paid / whom did I pay
  ['Who paid me in September 2026?', a => a.intent === 'payers' && a.title === 'Who paid you' && /September 2026/.test(a.period) && a.value !== '₹0' && hasAct(a, 'vouchers'), 'who paid me in a month'],
  ['>Only cash', a => a.intent === 'payers' && a.payMode === 'cash' && /· cash/.test(a.title), 'follow-up: only cash payments in'],
  ['>show me the vouchers', a => a.intent === 'txns' && /money-in/.test(a.title) && /September 2026/.test(a.title), 'follow-up: the vouchers behind it'],
  ['Who did I pay in September 2026?', a => a.intent === 'payers' && a.title === 'Who you paid' && a.value !== '₹0', 'whom did I pay'],
  ['>show me the vouchers', a => a.intent === 'txns' && /money-out/.test(a.title), 'follow-up: the payments behind it'],
  ['Who paid last week?', a => a.intent === 'payers' && /no entries after \*\*30 Sep 2026\*\*/.test(a.text), 'who paid last week: books end earlier'],
  ['whom did we pay last month', a => a.intent === 'payers' && a.title === 'Who you paid', 'whom did we pay'],
  ['Who paid me the most this year?', a => a.intent === 'payers' && /FY 2026-27/.test(a.period), 'who paid the most'],
  ['who payed me this year', a => a.intent === 'payers', '"payed" is understood'],
  ['receipts by customer this year', a => a.intent === 'payers', 'receipts by customer = who paid'],
  // new: follow-ups on figures
  ['Revenue in August 2026', a => a.metric === 'revenue' && /August 2026/.test(a.period) && hasAct(a, 'vouchers'), 'revenue offers the vouchers behind it'],
  ['>and expenses?', a => a.metric === 'expense' && /August 2026/.test(a.period), 'follow-up: and expenses?'],
  ['>same for last year', a => a.metric === 'expense' && /FY 2025-26/.test(a.period), 'follow-up: same for last year'],
  ['>show me the vouchers', a => a.intent === 'txns' && /expense entries/.test(a.title) && /FY 2025-26/.test(a.title), 'follow-up: expense vouchers for that year'],
  ['profit this year', a => a.metric === 'profit', 'profit this year'],
  ['>show me the vouchers', a => a.intent === 'txns' && /income and expense vouchers/.test(a.title), 'follow-up: the vouchers behind profit'],
  ['expenses in September 2026', a => a.metric === 'expense', 'expenses in a month'],
  ['>only cash', a => a.intent === 'txns' && /cash/.test(a.title) && a.payMode === 'cash', 'follow-up: expenses paid in cash'],
  ['sales last month', a => a.metric === 'revenue', 'sales last month'],
  ['>list them', a => a.intent === 'txns', 'follow-up: list them'],
  ['where does my money go', a => a.intent === 'top' && a.metric === 'expense', 'where my money goes = expenses by head (was: cash balance)'],
  ['what is input tax credit?', a => a.kind === 'kb', 'glossary even though a ledger is called "Input CGST"'],
  ['what is my depreciation this year', a => a.intent === 'ledgerflow', 'my depreciation this year is a figure, not the glossary'],
  ['What is the balance of the bank account?', a => a.intent === 'cash' || a.intent === 'ledger', 'bank balance question is not a help article'],
  ['What is a balance sheet?', a => a.kind === 'kb', 'balance sheet glossary'],
];
const UAE = [
  ['Who paid me last month?', a => a.intent === 'payers' && /AED/.test(a.value) && /Al Noor Supermarket/.test(a.text) && /November 2026/.test(a.period), 'who paid me last month'],
  ['>Only cash', a => a.intent === 'payers' && a.payMode === 'cash', 'follow-up: only cash'],
  ['>Only bank', a => a.intent === 'payers' && a.payMode === 'bank' && a.value !== 'AED 0', 'follow-up: only bank'],
  ['>show me the vouchers', a => a.intent === 'txns' && /bank money-in vouchers/.test(a.title) && a.value !== '0', 'follow-up: those vouchers'],
  ['Who did I pay last month?', a => a.intent === 'payers' && /Emirates Trading Supplies/.test(a.text), 'whom did I pay last month'],
  ['Which suppliers did we pay last month?', a => a.intent === 'payers' && a.title === 'Who you paid', 'which suppliers did we pay'],
  ['Who paid last week?', a => a.intent === 'payers' && /no entries after \*\*30 Nov 2026\*\*/.test(a.text), 'who paid last week (books end 30 Nov)'],
  ['Receipts by customer last quarter', a => a.intent === 'payers' && /last quarter/.test(a.period), 'receipts by customer'],
  ['Payments by supplier this year', a => a.intent === 'payers' && a.title === 'Who you paid', 'payments by supplier'],
  ['Who paid me the most this year?', a => a.intent === 'payers' && /Al Noor Supermarket/.test(a.text), 'who paid the most'],
  ['Who has paid us in October 2026?', a => a.intent === 'payers' && /October 2026/.test(a.period), 'who has paid us in a month'],
  ['How much has Al Noor Supermarket paid this year?', a => a.intent === 'partypaid' && /Al Noor Supermarket LLC paid you/.test(a.title) && /AED/.test(a.value) && hasAct(a, 'vouchers'), 'how much has a customer paid'],
  ['>and last year?', a => a.intent === 'partypaid' && /FY 2025(?!-)/.test(a.period) && /Al Noor/.test(a.title), 'follow-up: and last year? (a Jan–Dec year reads “FY 2025”)'],
  ['>show me the vouchers', a => a.intent === 'txns' && /money-in vouchers with Al Noor Supermarket/.test(a.title), 'follow-up: that customer’s payments'],
  ['When did Gulf Build Contracting last pay?', a => a.intent === 'partypaid' && /^Last payment from Gulf Build/.test(a.title) && /Nov 2026/.test(a.value), 'when did a customer last pay'],
  ['When was the last payment from Sharjah Home Centre?', a => a.intent === 'partypaid' && /^Last payment from Sharjah/.test(a.title), 'last payment from'],
  ['Last payment from Ajman Retail', a => a.intent === 'partypaid' && /^Last payment from Ajman/.test(a.title), 'last payment, short form'],
  ['when did al noor last pay', a => a.intent === 'partypaid' && /Al Noor/.test(a.title), 'lower-case, partial name'],
  ['How much have I paid Emirates Trading Supplies?', a => a.intent === 'partypaid' && /^You paid Emirates Trading/.test(a.title), 'how much have I paid a supplier'],
  ['Payments to Al Futtaim Packaging this year', a => a.intent === 'partypaid' && /^You paid Al Futtaim/.test(a.title), 'payments to a supplier'],
  ['How much did we pay Dubai Electricity this year?', a => a.intent === 'partypaid' && /^You paid Dubai Electricity/.test(a.title), 'how much did we pay a utility'],
  ['When did we last pay Al Moosa Properties?', a => a.intent === 'partypaid' && /^Last payment to Al Moosa/.test(a.title), 'when did we last pay'],
  ['Unpaid invoices for Sharjah Home Centre', a => a.intent === 'partyopen' && /^Unpaid invoices · Sharjah/.test(a.title) && /AED/.test(a.value), 'unpaid invoices of a customer'],
  ['What does Ajman Retail owe?', a => a.intent === 'partyopen' && /past due/.test(a.text), 'what does a customer owe'],
  ['Open bills from Emirates Trading Supplies', a => a.intent === 'partyopen' && /^Unpaid bills/.test(a.title), 'open bills of a supplier'],
  ['How much do I owe Shenzhen Smart Devices?', a => a.intent === 'partyopen' && /^Unpaid bills/.test(a.title), 'how much do I owe a supplier'],
  ['Outstanding invoices of Al Noor Supermarket', a => a.intent === 'partyopen', 'outstanding invoices of'],
  ['Tell me about Al Noor Supermarket', a => a.intent === 'party', 'party profile'],
  ['>When did they last pay?', a => a.intent === 'partypaid' && /Al Noor/.test(a.title), 'follow-up: when did they last pay?'],
  ['Show transactions with Gulf Build Contracting', a => a.intent === 'txns', 'transactions with a party'],
  ['Sales to Al Noor Supermarket this year', a => a.intent === 'metric', 'sales to a party'],
  ['Who owes me the most?', a => a.intent === 'receivables' && /AED/.test(a.value), 'receivables in AED'],
  ['Which invoices are overdue?', a => a.intent === 'receivables', 'overdue invoices'],
  ['What bills are due this week?', a => a.intent === 'payables' && !/MSME/.test(a.text), 'bills due (no Indian MSME rule)'],
  ['What is my VAT position?', a => a.intent === 'gst' && a.title === 'VAT position' && /AED/.test(a.value) && !/GST/.test(a.text) && /VAT position/.test(a.understood), 'VAT position'],
  ['What is my GST position?', a => a.title === 'VAT position', '"GST" in the UAE means VAT'],
  ['VAT payable', a => a.intent === 'gst' && a.title === 'VAT position', 'VAT payable'],
  ['How do I file my VAT return?', a => a.kind === 'kb' && a.title === 'Filing your VAT return', 'help: filing the VAT return'],
  ['How do I file GSTR-1?', a => a.kind === 'kb' && a.title === 'Filing your VAT return', 'help: GSTR-1 becomes the VAT return'],
  ['What is input tax credit?', a => a.kind === 'kb' && a.title === 'Input VAT', 'help: input VAT'],
  ['What is TDS?', a => a.kind === 'kb' && a.title === 'Withholding tax', 'help: withholding tax'],
  ['withholding tax', a => a.intent === 'tds' && a.title === 'Withholding tax', 'withholding tax position'],
  ['Revenue last month', a => a.metric === 'revenue' && /November 2026/.test(a.period) && hasAct(a, 'vouchers'), 'revenue last month'],
  ['>and expenses?', a => a.metric === 'expense' && /November 2026/.test(a.period), 'follow-up: and expenses?'],
  ['>Same for last year', a => a.metric === 'expense' && /FY 2025(?!-)/.test(a.period), 'follow-up: same for last year (a Jan–Dec year reads “FY 2025”)'],
  ['>show me the vouchers', a => a.intent === 'txns' && /expense entries/.test(a.title), 'follow-up: show me the vouchers'],
  ['Revenue by month this year', a => a.intent === 'trend' && /\(AED\)/.test(a.csvHead), 'CSV header in AED'],
  ['Who owes me the most', a => /\(AED\)/.test(a.csvHead), 'receivables CSV in AED'],
  ['What is my cash position?', a => a.intent === 'cash' && /AED/.test(a.value), 'cash in AED'],
  ['>only bank', a => a.title === 'Bank balances', 'follow-up: only bank'],
  ['Cash flow this year', a => a.intent === 'cashflow' && hasAct(a, 'vouchers'), 'cash flow'],
  ['>show me the vouchers', a => a.intent === 'txns' && /cash and bank vouchers/.test(a.title), 'follow-up: cash vouchers'],
  ['Who pays the slowest?', a => a.intent === 'receivables', 'slow payers'],
  ['Top customers this year', a => a.intent === 'top', 'top customers'],
  ['Top suppliers this year', a => a.intent === 'top', 'top suppliers'],
  ['How is my business doing?', a => a.intent === 'summary', 'summary'],
  ['Anything unusual this month?', a => a.intent === 'anomaly', 'anomalies'],
  ['What is my current ratio?', a => a.intent === 'ratio', 'ratio'],
  ['Expenses by category this year', a => a.intent === 'top', 'expenses by category'],
  ['Profit this year vs last year', a => a.metric === 'profit' && /last year/.test(a.cmp), 'profit vs last year'],
  ['المبيعات الشهر الماضي', a => a.metric === 'revenue' && /November 2026/.test(a.period), 'Arabic: sales last month'],
  ['ضريبة القيمة المضافة', a => a.title === 'VAT position', 'Arabic: VAT'],
  ['من دفع لي الشهر الماضي', a => a.intent === 'payers' && /November 2026/.test(a.period), 'Arabic: who paid me last month'],
  ['لمن دفعت الشهر الماضي', a => a.intent === 'payers' && a.title === 'Who you paid', 'Arabic: whom did I pay last month'],
  ['кто мне заплатил в прошлом месяце', a => a.intent === 'payers' && /November 2026/.test(a.period), 'Russian: who paid me last month'],
  ['Who paid me', a => a.intent === 'payers' && /last 30 days/.test(a.period), 'who paid me (no period = last 30 days)'],
  ['who all paid us this month', a => a.intent === 'payers' && /December 2026/.test(a.period), 'who all paid us this month'],
  ['hw much has al noor paid this yr', a => a.intent === 'partypaid' && /Al Noor/.test(a.title), 'typos: hw much … this yr'],
  ['when did gulf build pay last', a => a.intent === 'partypaid' && /^Last payment from Gulf/.test(a.title), 'when did … pay last'],
  ['payments from sharjah home centre', a => a.intent === 'partypaid' && /Sharjah Home Centre LLC paid you/.test(a.title), 'payments from a customer'],
  ['what have we paid emirates trading supplies this year', a => a.intent === 'partypaid' && /^You paid Emirates/.test(a.title), 'what have we paid a supplier'],
  ['unpaid bills of al futtaim packaging', a => a.intent === 'partyopen' && /^Unpaid bills/.test(a.title), 'unpaid bills of a supplier'],
  ['is ajman retail paid up?', a => a.intent === 'partyopen', 'is a customer paid up'],
  ['show me money received last month', a => a.intent === 'payers' && a.title === 'Who paid you', 'money received last month'],
  ['money paid out last month', a => a.intent === 'payers' && a.title === 'Who you paid', 'money paid out last month'],
  ['Who paid me in cash last month?', a => a.intent === 'payers' && a.payMode === 'cash' && /November 2026/.test(a.period), '"cash last month" is not the cash runway'],
  ['Who did I pay by bank last month?', a => a.intent === 'payers' && a.payMode === 'bank', 'who did I pay by bank'],
  ['Who paid me between 1 Oct 2026 and 31 Oct 2026?', a => a.intent === 'payers' && /October 2026/.test(a.period), 'who paid me between two dates'],
  ['last 5 receipts', a => a.intent === 'txns', 'last 5 receipts'],
  ['biggest receipts this year', a => a.intent === 'txns' && /Largest/.test(a.title), 'biggest receipts'],
  ['what did al noor pay in october 2026', a => a.intent === 'partypaid' && /October 2026/.test(a.period), 'what did a customer pay in a month'],
  ['>and in september 2026?', a => a.intent === 'partypaid' && /September 2026/.test(a.period), 'follow-up: and in another month?'],
  ['Who paid me last month?', a => a.intent === 'payers', 'who paid me last month (again)'],
  ['>what about the month before?', a => a.intent === 'payers' && /October 2026/.test(a.period), 'follow-up: the month before'],
  ['>show the entries', a => a.intent === 'txns' && /money-in/.test(a.title) && /October 2026/.test(a.title), 'follow-up: show the entries'],
  ['>only bank', a => a.intent === 'txns' && /bank money-in/.test(a.title), 'follow-up: only bank keeps money-in'],
  ['What is the balance of the bank account?', a => a.intent === 'cash' || a.intent === 'ledger', 'balance of the bank account is a balance, not a help article'],
  ['How long will my cash last?', a => a.title === 'Cash runway', 'cash runway still works'],
  ['money in and out this year', a => a.intent === 'cashflow', 'money in and out = cash flow'],
  ['What is my VAT liability?', a => a.title === 'VAT position', 'VAT liability'],
  ['How much VAT do I owe?', a => a.title === 'VAT position', 'how much VAT do I owe'],
  ['Revenue this year', a => a.metric === 'revenue', 'revenue this year'],
  ['>by month', a => a.intent === 'trend', 'follow-up: by month'],
  ['>why?', a => a.intent === 'explain', 'follow-up: why?'],
  ['Who is my biggest customer?', a => a.intent === 'top' && /Al Noor/.test(a.value), 'biggest customer'],
  ['Who is my biggest supplier?', a => a.intent === 'top' && /Emirates Trading/.test(a.value), 'biggest supplier'],
];
const US = [
  ['What is my sales tax position?', a => a.intent === 'gst' && a.title === 'Sales tax position' && /\$/.test(a.value), 'US: sales tax position'],
  ['What is my VAT position?', a => a.title === 'Sales tax position', 'US: VAT question gets sales tax'],
  ['What is my GST position?', a => a.title === 'Sales tax position', 'US: GST question gets sales tax'],
  ['How do I file my sales tax return?', a => a.kind === 'kb' && /sales tax return/.test(a.title), 'US: help on the sales tax return'],
  ['What is input tax credit?', a => a.kind === 'kb' && /no input tax credit/.test(a.text), 'US: no input tax credit'],
  ['Who paid me last month?', a => a.intent === 'payers' && /\$/.test(a.value) && /Lone Star Home Builders/.test(a.text), 'US: who paid me'],
  ['Who did I pay last month?', a => a.intent === 'payers' && a.title === 'Who you paid', 'US: whom did I pay'],
  ['When did Lone Star Home Builders last pay?', a => a.intent === 'partypaid' && /Nov \d+, 2026/.test(a.value), 'US: when did a customer last pay'],
  ['>show me the vouchers', a => a.intent === 'txns' && /Lone Star/.test(a.title), 'US: follow-up vouchers'],
  ['Unpaid invoices for Prairie Retail', a => a.intent === 'partyopen', 'US: unpaid invoices'],
  ['How much have we paid Amazon Web Services this year?', a => a.intent === 'partypaid' && /^You paid Amazon/.test(a.title), 'US: payments to a supplier'],
  ['Revenue by month this year', a => /\(USD\)/.test(a.csvHead), 'US: CSV header in USD'],
  ['What bills are due this week?', a => a.intent === 'payables' && !/MSME/.test(a.text), 'US: no MSME rule'],
  ['Revenue last month', a => a.metric === 'revenue' && /\$/.test(a.value), 'US: revenue in dollars'],
];
const SA = [
  ['What is my VAT position?', a => a.title === 'VAT position' && /SAR/.test(a.value), 'Saudi: VAT position in SAR'],
  ['ضريبة القيمة المضافة', a => a.title === 'VAT position', 'Saudi: VAT in Arabic'],
  ['كيف حال عملي', a => a.intent === 'summary', 'Saudi: how is my business, in Arabic'],
  ['من دفع الشهر الماضي', a => a.intent === 'payers', 'Saudi: who paid last month, in Arabic'],
  ['What is TDS?', a => a.title === 'Withholding tax', 'Saudi: withholding tax'],
  ['Who owes me the most?', a => a.intent === 'receivables' && /SAR/.test(a.value), 'Saudi: receivables in SAR'],
];
const GB = [
  ['What is my VAT position?', a => a.title === 'VAT position' && /£/.test(a.value), 'UK: VAT position in pounds'],
  ['Who paid me last month?', a => a.intent === 'payers' && /£/.test(a.value), 'UK: who paid me'],
];

async function ask(page, cases){
  return page.evaluate(QS => { let ctx = null; return QS.map(q0 => {
    const fu = q0.startsWith('>'), q = fu ? q0.slice(1) : q0; if (!fu) ctx = null;
    const S = abResolve(q, ctx), a = abAnswer(q, ctx); ctx = a.ctx || ctx;
    return { q: q0, intent: (a.ctx && a.ctx.intent) || S.intent, metric: S.metric, min: S.min, payMode: a.ctx && a.ctx.payMode, period: (a.period || S.period || {}).label || '', cmp: (S.cmp || {}).label || '',
      kind: a.kind || '', title: a.title || '', value: a.value || '', text: a.text || '', understood: a.understood || '', acts: (a.actions || []).map(x => ({ act: x.act, arg: typeof x.arg === 'string' ? x.arg : '' })), csvHead: a.csv ? a.csv.header.join('|') : '' };
  }); }, cases.map(c => c[0]));
}
function check(country, cases, res){
  res.forEach((a, i) => { let good = false; try { good = cases[i][1](a); } catch (e) {}
    ok(good, `${country} — ${cases[i][2]}: “${a.q}” → [${a.intent}] ${a.title} ${a.value} · ${a.period}${a.cmp ? ' vs ' + a.cmp : ''} · ${a.text.slice(0, 120)}`); });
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
    await ensureSkDemoCompany(); await ensureGiDemoCompanies(); await loadCompanies(); });
  const ids = await page.evaluate(() => ({ uae: UAE_DEMO_COMPANY_ID, us: US_DEMO.id, all: companies.map(c => [c.id, c.country || 'India']) }));
  const sa = (ids.all.find(c => /Saudi/.test(c[1])) || [])[0], gb = (ids.all.find(c => /United Kingdom/.test(c[1])) || [])[0];

  await enter(page, 'co_skdemo'); check('India', INDIA, await ask(page, INDIA));
  await enter(page, ids.uae);    check('UAE', UAE, await ask(page, UAE));
  await enter(page, ids.us);     check('USA', US, await ask(page, US));
  if (sa) { await enter(page, sa); check('Saudi Arabia', SA, await ask(page, SA)); } else ok(false, 'Saudi demo company is listed');
  if (gb) { await enter(page, gb); check('UK', GB, await ask(page, GB)); } else ok(false, 'UK demo company is listed');

  // ---------- the answer card: vouchers behind it, Excel / PDF, 👍 / 👎, Tell Support ----------
  await enter(page, ids.uae);
  await page.evaluate(() => { qaOpen = true; qaMessages = []; qaCtx = null; render(); window.__printed = ''; printHTMLDocument = html => { window.__printed = html; }; });
  await page.evaluate(() => askQA('Who paid me last month?')); await page.waitForTimeout(1300);
  const card = await page.evaluate(() => { const c = [...document.querySelectorAll('#qaPanel .ab-card')].pop(); return { text: c.textContent, xlsx: !!c.querySelector('[data-ab-xlsx]'), pdf: !!c.querySelector('[data-ab-pdf]'), up: !!c.querySelector('[data-ab-fb$=":up"]'), down: !!c.querySelector('[data-ab-fb$=":down"]') }; });
  ok(/See the vouchers behind this/.test(card.text), 'Card offers “See the vouchers behind this”');
  ok(card.xlsx && card.pdf, 'Card has Excel and PDF buttons');
  ok(card.up && card.down, 'Card has 👍 and 👎');
  // vouchers behind it
  await page.evaluate(() => { const b = [...document.querySelectorAll('#qaPanel [data-ab-act]')].find(x => /See the vouchers/.test(x.textContent)); b.click(); });
  await page.waitForTimeout(500);
  const drill = await page.evaluate(() => ({ n: document.querySelectorAll('#qaPanel .ab-card').length, last: [...document.querySelectorAll('#qaPanel .ab-card')].pop().textContent, user: [...document.querySelectorAll('#qaPanel .ab-u')].pop().textContent, rows: [...document.querySelectorAll('#qaPanel .ab-card')].pop().querySelectorAll('tr[data-ab-voucher]').length }));
  ok(drill.n === 2 && /See the vouchers behind this/.test(drill.user) && /money-in vouchers/.test(drill.last) && drill.rows > 0, `“See the vouchers” adds the voucher list as a new answer (${drill.rows} rows)`);
  // PDF
  await page.evaluate(() => document.querySelector('#qaPanel .ab-card [data-ab-pdf]').click());
  const pdf = await page.evaluate(() => window.__printed);
  ok(/Who paid you/.test(pdf) && /Prepared with The Reckoning Books/.test(pdf) && /<table>/.test(pdf), 'PDF view has the title, the table and the footer');
  // Excel (falls back to CSV when the Excel library is not loaded)
  const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null);
  await page.evaluate(() => document.querySelector('#qaPanel .ab-card [data-ab-xlsx]').click());
  const file = await dl;
  ok(file && /Who_paid_you_2026-12-18\.(xlsx|csv)$/.test(file.suggestedFilename()), 'Excel button downloads the answer (' + (file ? file.suggestedFilename() : 'nothing') + ')');
  // 👎 then Tell Support: the feedback form opens with the question filled in
  await page.evaluate(() => document.querySelector('#qaPanel .ab-card [data-ab-fb$=":down"]').click());
  await page.waitForTimeout(200);
  const note = await page.evaluate(() => { const c = document.querySelector('#qaPanel .ab-card'); return { note: (c.querySelector('.ab-fbnote') || {}).textContent || '', on: c.querySelector('[data-ab-fb$=":down"]').classList.contains('on'), stored: JSON.parse(localStorage.getItem(abFbKey()) || '[]') }; });
  ok(note.on && /noted on this device/.test(note.note) && /Tell Support/.test(note.note), '👎 shows “noted on this device” and Tell Support');
  ok(note.stored.some(x => x.q === 'Who paid me last month?' && x.fb === 'down'), '👎 is kept on this device');
  await page.evaluate(() => document.querySelector('#qaPanel .ab-card [data-ab-tell]').click());
  await page.waitForTimeout(200);
  const fbForm = await page.evaluate(() => ({ open: !!document.querySelector('#fbRoot .fb-card'), msg: (document.getElementById('fbMsg') || {}).value || '', sent: Object.keys(__fsStore.supportTickets || {}).length }));
  ok(fbForm.open && /Who paid me last month\?/.test(fbForm.msg), 'Tell Support opens Send feedback with the question filled in');
  ok(fbForm.sent === 0, 'Nothing is sent until the user presses Send');
  await page.evaluate(() => fbClose());
  // a question it cannot answer is noted on this device, and offers Tell Support
  await page.evaluate(() => askQA('zxqv blorp frobnicate')); await page.waitForTimeout(1200);
  const miss = await page.evaluate(() => ({ note: ([...document.querySelectorAll('#qaPanel .ab-card')].pop().querySelector('.ab-fbnote') || {}).textContent || '', stored: JSON.parse(localStorage.getItem(abFbKey()) || '[]') }));
  ok(/noted this question on this device/.test(miss.note), 'Unanswered question shows Tell Support');
  ok(miss.stored.some(x => x.q === 'zxqv blorp frobnicate' && x.fb === 'miss'), 'Unanswered question is kept on this device');
  // 👍 toggles
  await page.evaluate(() => document.querySelector('#qaPanel .ab-card [data-ab-fb$=":up"]').click());
  ok(await page.evaluate(() => document.querySelector('#qaPanel .ab-card [data-ab-fb$=":up"]').classList.contains('on')), '👍 is shown as chosen');
  // welcome chips mention the new questions, and the panel still says nothing leaves the device
  await page.evaluate(() => { qaMessages = []; render(); });
  ok(await page.evaluate(() => /Who paid me last week\?/.test(document.getElementById('qaPanel').textContent) && /no data leaves your browser/.test(document.getElementById('qaPanel').textContent)), 'Welcome screen suggests “Who paid me last week?”');
  // UAE suggestions say VAT
  ok(await page.evaluate(() => abSuggestList().includes('What is my VAT position?') && !abSuggestList().some(s => /GST/.test(s))), 'UAE suggestions say VAT, never GST');

  ok(clean(errors).length === 0, 'No page errors ' + clean(errors).slice(0, 3).join(' | '));
  const total = INDIA.length + UAE.length + US.length + SA.length + GB.length;
  await browser.close();
  console.log(`\nQuestion bank: ${total} questions\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
