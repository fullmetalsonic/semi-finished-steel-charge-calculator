const {chromium}=require('playwright'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url');
const {version}=require('../desktop/package.json');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 for(const [width,height,dpr] of [[1920,930,1],[1536,710,1.25],[1240,790,1],[1024,768,1],[820,750,1],[390,844,2],[320,650,2]]){
  const page=await browser.newPage({locale:'ko-KR',viewport:{width,height},deviceScaleFactor:dpr});
  page.setDefaultTimeout(3000);
  await page.clock.setFixedTime(new Date(2026,11,15,16,25));
  await page.goto(process.env.CALC_URL||pathToFileURL('release-assets/semi-finished-steel-charge-calculator-v'+version+'.html').href);
  await page.fill('#remaining','40');
  const measure=()=>page.evaluate(()=>{
    const pos=el=>{const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height]};
    const boxes={};
    for(const sel of ['.calculator-grid','.heading','.actions button','.labels','.run .field','.run b','.change .field','.summary','.summary b','.time-picker__trigger','.needed > div:first-child','.needed strong','.variance,.estimate','.weight','.weight div','.weight b','footer','.alarm-settings__toggle','.alarm-settings input','.language-selector']){
      document.querySelectorAll(sel).forEach((el,i)=>{const rect=pos(el); if(sel===".weight b"||sel===".needed strong")rect.splice(2,1); // Inline number width varies with digit count.
        boxes[sel+i]=rect;});
    }
    return boxes;
  });
  const compact=width>720 && width<=1050 && !!await page.locator('#lot-panel-0').count();
  for(const lang of ['ko','en','zh','hi','id']){
   await page.selectOption('select',lang);
   const snapshots=[await measure()];
   for(const [action,value] of [['.add',20],['.add',10],['.remove'],['.remove']]){
    await page.click(action);
    snapshots.push(await measure());
    if(action==='.add' && value===10){
      await page.fill('#remaining','200');
      assert.ok(await page.isVisible('.stop'));
      snapshots.push(await measure());
      await page.fill('#remaining','40');
    }
    if(value){
      await page.fill(value===20?'#remaining1':'#remaining2',String(value));
      snapshots.push(await measure());
    }
   }
   if(width<=720){
    assert.ok(snapshots[0]['footer0'][1]<snapshots[2]['footer0'][1] && snapshots[2]['footer0'][1]<snapshots[5]['footer0'][1]);
   }else{
    const full=snapshots[5];
    if(compact){
     assert.ok(snapshots[0].footer0[1]<full.footer0[1]);
     for(const [key,box] of Object.entries(snapshots[0])){
      if(/^(\.heading0|\.actions button|\.labels|\.run )/.test(key))assert.deepEqual(box,full[key]);
     }
    }
    for(const [i,boxes] of snapshots.entries()){
     for(const [key,box] of Object.entries(boxes)){
      const ref=compact && (i===0 || i===snapshots.length-1)?snapshots[0]:full;
      if(JSON.stringify(box)!==JSON.stringify(ref[key]))throw Error(JSON.stringify({width,lang,i,key,box,ref:ref[key]}));
     }
    }
    if(lang==='ko' && width>=1240)assert.ok(full.footer0[1]+full.footer0[3]<=height);
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  console.log(width,height,dpr,width<=720 || compact?'adaptive':'0px drift');
  await page.close();
 }
 }finally{await browser.close()}
})();
