const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {sample}=require("./lot-fixture.cjs");
const {pathToFileURL}=require("node:url");
const url=process.env.CALC_URL || pathToFileURL("release-assets/semi-finished-steel-charge-calculator-v0.2.10-pc.html").href;
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try{
  for(const [width,height] of [[1051,720],[1536,710],[1536,864],[1024,768],[390,844],[320,680],[1240,790],[1920,930]]){
   const page=await browser.newPage({locale:"ko-KR",timezoneId:"Asia/Seoul",viewport:{width,height},offline:url.startsWith("file:")});
   page.setDefaultTimeout(3000);
   await page.addInitScript(()=>{
     window.permissionCalls=0;
     if(window.Notification) Notification.requestPermission=()=>{window.permissionCalls++;return Promise.resolve("denied")};
   });
   await page.clock.setFixedTime(Date.parse("2026-12-20T18:05:00+09:00"));
   await page.goto(url);
   const tab=n=>page.click("#lot-tab-"+n);
   const paste=async text=>{
     await tab(1);
     await page.locator("#lot-paste").evaluate((area,text)=>{
       const dt=new DataTransfer();dt.setData("text/plain",text);
       area.dispatchEvent(new ClipboardEvent("paste",{clipboardData:dt,bubbles:true,cancelable:true}));
     },text);
   };
   const set=async(start,count)=>{
     await tab(2);await page.selectOption(".lot-controls select",String(start));
     await page.fill(".lot-controls input",String(count));
   };
   const measure=()=>page.evaluate(()=>{
     const boxes={};
     for(const sel of ["#pitch","#remaining","#check",".needed",".needed strong",".summary",".weight",".time-picker__trigger","footer",".language-selector",".alarm-settings__toggle",".variance"]){
       const r=document.querySelector(sel)?.getBoundingClientRect();
       if(r) boxes[sel]=[r.x+scrollX,r.y+scrollY];
     }
     return boxes;
   });
   await page.fill("#pitch","60");await page.fill("#remaining","60");
   const before=await measure();
   let checks=0,max=0;
   async function compare(label,visible,ref=before){
     await tab(0);
     await page.evaluate(()=>scrollTo(0,0));
     const actual=await measure();
     const diff=Object.keys(ref).map(k=>Math.max(...ref[k].map((v,i)=>Math.abs(actual[k][i]-v))));
     assert.equal(await page.locator(".lot-summary").count(),Number(visible));
     if(visible){
       assert.ok(await page.isVisible(".needed .lot-summary"));
       if(label==="normal")assert.match(await page.innerText(".lot-summary"),/53번 .*14본까지/);
     }
     const issues=await page.evaluate(()=>{
       const errors=[];
       if(document.documentElement.scrollWidth>innerWidth)errors.push("horizontal overflow");
       const visible=[...document.querySelectorAll(".lot-summary,.needed strong,.needed .split,.variance,.stop,.weight")];
       for(const el of visible){
         const r=el.getBoundingClientRect();
         if(el.scrollWidth>el.clientWidth+1 && el.clientWidth>0 || el.matches(".lot-summary,.split,.stop,.variance") && el.scrollHeight>el.clientHeight+1 && el.clientHeight>0)errors.push(el.className+" overflow");
         if(el.matches(".lot-summary") && (r.left<0||r.right>innerWidth || el.querySelector(".lot-endpoint")?.scrollWidth>el.clientWidth))errors.push("summary off screen");
         for(const other of visible){
           if(el===other) continue;
           const o=other.getBoundingClientRect();
           if(Math.min(o.right,r.right)-Math.max(o.left,r.left)>1 && Math.min(o.bottom,r.bottom)-Math.max(o.top,r.top)>1)errors.push(el.className+" overlaps "+other.className);
         }
       }
       return errors;
     });
     assert.deepEqual(issues,[],width+" "+label+" "+issues);
     max=Math.max(max,...diff);checks++;
     assert.ok(max<=1,JSON.stringify({width,height,label,ref,actual}));
     if(process.env.LOT_SHOTS && ["empty","normal","long","warning","three","large"].includes(label) && [1536,1024,390,320].includes(width)){
       await page.screenshot({path:"release-assets/"+(url.startsWith("file:")?"pc-file-":"pc-site-")+width+"x"+height+"-"+label+".png",fullPage:true});
     }
   }
   await compare("empty",false);
   await paste(sample);await set(52,6);await compare("normal",true);
   await set(52,"");await compare("cleared",false);
   await set(55,3);await compare("warning",true);
   await paste(sample);await set(53,4);await compare("across",true);
   await set(55,4);await compare("short",true);
   await set(55,20);await compare("invalid",false);
   await paste(sample.replace("DEMO-05","DEMO-02").replaceAll("DEMO-02","DEMO-LOT-"+"1234567890".repeat(9)));
   await compare("replaced",false);await set(52,6);await compare("long",true);
   await page.click(".lot-summary");assert.match(await page.innerText(".lot-outcome"),/DEMO-LOT-1234567890/);
   await set(55,4);await compare("long warning",true);
   await paste("Lot번호\t규격약호\t본수\t장입순서\n연습장표테스트ABC가나다\tX\t370\t1234\nBBB\tY\t230\t1236");
   await set(1234,355);await tab(0);
   await page.fill("#pitch","1");
   const large=await measure();
   await set(1234,"");await compare("large empty",false,large);
   await set(1234,355);await compare("large",true,large);
   assert.ok(await page.locator(".lot-endpoint").isVisible());
   assert.match(await page.innerText(".lot-summary"),/370본 중 370본까지/);
   assert.match(await page.getAttribute(".lot-summary","title"),/연습장표테스트ABC가나다/);
   await page.fill("#pitch","60");
   await paste("invalid");await compare("bad paste",true);
   await paste(sample.replace("\t54\t","\t58\t"));await set(53,3);await compare("gap",true);
   await paste(sample);await set(52,6);await compare("restored",true);
   let expanded=before;
   for(const n of [1,2]){
     await page.click(".add");await page.fill("#remaining"+n,"5");
     const ref=await measure();
     await set(52,"");await compare("remove summary "+n,false,ref);
     await set(52,6);await compare(n===2?"three":"two",true,ref);
     if(width>720){
       for(const k of ["#pitch","#remaining"])assert.deepEqual(ref[k],before[k],width+" pitch change "+k);
       if(width<=1050 && n===1){
         assert.ok(ref[".needed"][1]>before[".needed"][1]);
         expanded=ref;
       }
       for(const k of [".needed",".needed strong","footer"])assert.deepEqual(ref[k],expanded[k],width+" pitch change "+k);
     }
   }
   await page.click(".remove");await page.click(".remove");await compare("back",true);
   await tab(1);page.once("dialog",d=>d.accept());await page.getByText("장표 전체 삭제",{exact:true}).click();await compare("removed",false);
   await page.click(".alarm-settings__toggle button");
   await page.waitForSelector(".alarm-dialog");await page.click(".alarm-dialog button");
   assert.equal(await page.evaluate(()=>window.permissionCalls),0);
   console.log(width,height,checks+" states",max+"px drift","permission calls 0");
   await page.close();
  }
 }finally{await browser.close()}
})();
