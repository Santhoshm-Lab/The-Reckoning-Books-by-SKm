// Builds the h49 sample files: a Tally Masters XML (UTF-16, like Tally writes it) and a Tally-style Trial Balance in Excel.
const fs = require('fs'); const XLSX = require('/tmp/claude-0/-home-claude/4746b6cd-5272-56dd-95ae-19ea55fc55a5/scratchpad/vend/node_modules/xlsx');
const L = (name, parent, ob, extra='') => `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER NAME="${name}" RESERVEDNAME=""><PARENT>${parent}</PARENT>${extra}<OPENINGBALANCE>${ob}</OPENINGBALANCE><LANGUAGENAME.LIST><NAME.LIST TYPE="String"><NAME>${name}</NAME></NAME.LIST></LANGUAGENAME.LIST></LEDGER></TALLYMESSAGE>`;
const xml = `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>All Masters</REPORTNAME></REQUESTDESC><REQUESTDATA>
<TALLYMESSAGE xmlns:UDF="TallyUDF"><GROUP NAME="Chennai Debtors" RESERVEDNAME=""><PARENT>Sundry Debtors</PARENT></GROUP></TALLYMESSAGE>
<TALLYMESSAGE xmlns:UDF="TallyUDF"><GROUP NAME="Chennai Retail" RESERVEDNAME=""><PARENT>Chennai Debtors</PARENT></GROUP></TALLYMESSAGE>
${L('Cash','Cash-in-Hand','-10000.00')}
${L('HDFC Bank','Bank Accounts','-250000.00')}
${L('Ravi Traders','Chennai Retail','-42000.00', `<ADDRESS.LIST TYPE="String"><ADDRESS>12 Anna Salai</ADDRESS><ADDRESS>Chennai</ADDRESS></ADDRESS.LIST><LEDSTATENAME>Tamil Nadu</LEDSTATENAME><PINCODE>600002</PINCODE><PARTYGSTIN>33ABCDE1234F1Z5</PARTYGSTIN><INCOMETAXNUMBER>ABCDE1234F</INCOMETAXNUMBER><LEDGERMOBILE>9876543210</LEDGERMOBILE><EMAIL>accounts@ravitraders.in</EMAIL><BILLCREDITPERIOD> 30 Days</BILLCREDITPERIOD><BILLALLOCATIONS.LIST><NAME>INV-9</NAME><OPENINGBALANCE>-99999.00</OPENINGBALANCE></BILLALLOCATIONS.LIST>`)}
${L('S &amp; S Stores','Sundry Debtors','-5000.00')}
${L('Lakshmi Suppliers','Sundry Creditors','15500.00', `<LEDMAILINGDETAILS.LIST><ADDRESS.LIST TYPE="String"><ADDRESS>4 Mount Road</ADDRESS></ADDRESS.LIST><STATE>Tamil Nadu</STATE></LEDMAILINGDETAILS.LIST><LEDGSTREGDETAILS.LIST><GSTIN>33AAACL1234K1Z2</GSTIN></LEDGSTREGDETAILS.LIST><LEDGERPHONE>044-2345678</LEDGERPHONE>`)}
${L('Capital Account','Capital Account','291500.00')}
${L('Profit &amp; Loss A/c','','0')}
${L('Office Rent','Indirect Expenses','0')}
</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
fs.writeFileSync('tally-masters.xml', Buffer.concat([Buffer.from([0xFF,0xFE]), Buffer.from(xml, 'utf16le')]));
// Trial Balance as Tally exports it to Excel: title rows first, then Particulars / Debit / Credit
const aoa = [['Priya Traders'],['Trial Balance'],['1-Apr-2026 to 4-Dec-2026'],[],['Particulars','Group','Debit','Credit','Mobile'],
  ['Cash','Cash-in-Hand',8000,'',''],['ICICI Bank','Bank Accounts',60000,'',''],['Meena Stores','Sundry Debtors',12000,'','98400 12345'],
  ['Arun Agencies','Sundry Creditors','',20000,''],['Capital Account','Capital Account','',60000,''],['Grand Total','',80000,80000,'']];
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Trial Balance'); XLSX.writeFile(wb, 'trial-balance.xlsx');
// a sheet typed the other way round (Dr shown as Cr)
fs.writeFileSync('flipped.csv', 'Ledger Name,Group,Opening Balance,Dr/Cr\nPetty Cash,Cash-in-Hand,500,Cr\nSBI Current,Bank Accounts,9000,Cr\nRaj & Co,Sundry Debtors,2500,Cr\nOwner Capital,Capital Account,12000,Dr\n');
fs.writeFileSync('not-accounts.csv', 'Fruit,Colour\nApple,Red\n');
console.log('fixtures ok');
