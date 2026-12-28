const { open } = require('./harness');
const assert = require('assert').strict;
(async()=>{
  const {browser,page} = await open(process.env.RB_FILE || process.argv[2]);
  try{
    const result = await page.evaluate(async()=>{
      if(typeof __rbWant==='function') await __rbWant('in');
      const items = [
        {status:'done',title:'<Annual>',due:'2026-11-01'},
        {status:'overdue',title:'GST',due:'2026-10-01'},
        {status:'done',title:'Payroll',ev:{ref:'Ref1'}},
        {status:'soon',title:'TDS',due:'2026-12-30',owner:'Pat',ev:{ref:'Ref2'}}
      ];
      const panel = rbIndiaReview(items);
      const v = {id:'v1',type:'Sales',date:'2026-04-01'};
      state.vouchers=[v]; state.einvoiceRegister={};
      const DocNo = salesVoucherInvoiceNumber(v), Irn='a'.repeat(64);
      const valid = einvImportResponses({DocNo,Irn});
      const conflict = einvImportResponses({DocNo,Irn:'b'.repeat(64)});
      return [rbIndiaReviewRows(items).map(r=>r[6]),panel.includes('3 of 4'),panel.includes('&lt;Annual&gt;'),panel.includes('data-cos="indiareview"'),
        rbInvoiceIndex([{n:' X '},{n:'x'}],v=>v.n).get('X'),valid.matched.length,conflict.unmatched.length,einvRegister().v1.irn];
    });
    assert.deepEqual(result,[['Overdue · Assign owner','Check evidence','Due within 30 days · Confirm status',''],true,true,true,null,1,1,'a'.repeat(64)]);
    console.log('India review and IRN matching passed');
  }finally{ await browser.close(); }
})().catch(e=>{ console.error(e); process.exit(1); });
