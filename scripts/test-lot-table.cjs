const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const {sample,line}=require("./lot-fixture.cjs");
const url=process.env.CALC_URL || pathToFileURL("release-assets/semi-finished-steel-charge-calculator-v0.1.19-pc.html").href;
const sheet=[...sample.split("\r\n").slice(0,3),...Array.from({length:100},(_,i)=>line(i+1,"DEMO-"+String(i+1).padStart(3,"0"),"TEST-A",1,51))].join("\r\n");
(async()=>{
 const b=await chromium.launch({channel:"chrome"});
 try {
  for(const [width,height] of [[1536,710],[1024,768]]){
   const p=await b.newPage({viewport:{width,height},locale:"ko-KR",timezoneId:"Asia/Seoul",offline:url.startsWith("file:")});
   p.setDefaultTimeout(4000);
   await p.clock.setFixedTime(Date.parse("2026-12-20T18:05:00+09:00"));
   await p.goto(url);
   await p.fill("#pitch","60");await p.fill("#remaining","60");
   await p.click("#lot-tab-1");
   const paste=async text=>p.locator("#lot-paste").evaluate((area,text)=>{
     const data=new DataTransfer();data.setData("text/plain",text);
     area.dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,bubbles:true,cancelable:true}));
   },text);
   await paste(sheet);
   const set=async n=>{await p.selectOption(".lot-controls select",String(n));await p.fill(".lot-controls input","1");await p.mouse.move(0,0)};
   await set(1);
   const measure=()=>p.evaluate(()=>{
     const rect=e=>e.getBoundingClientRect();
     const table=document.querySelector(".lot-table");
     const top=rect(table.querySelector("thead th"));
     const rows=[...table.querySelectorAll("tbody tr")].map(rect);
     return {first:rows[0].y,visible:rows.filter(r=>r.top>=top.bottom-.1 && r.bottom<=Math.min(innerHeight,rect(table).bottom-1)+.1).length,
       pageScroll:document.documentElement.scrollHeight-innerHeight,scrollY,head:top.y,tableBottom:rect(table).bottom,footTop:rect(document.querySelector(".lot-foot")||table).top,footBottom:rect(document.querySelector(".lot-foot")||table).bottom,
       tableOverflow:table.scrollHeight>table.clientHeight,visibleEnd:!!table.querySelector(".lot-end") && rect(table.querySelector(".lot-end")).top>=top.bottom && rect(table.querySelector(".lot-end")).bottom<=rect(table).bottom};
   });
   const before=await measure();
   console.log("current",width,height,before);
   const prefix="release-assets/"+(url.startsWith("file:")?"pc-file-":"pc-site-")+width+"x"+height;
   if(process.env.LOT_SHOTS)await p.screenshot({path:prefix+"-100.png"});
   {
     assert.match(await p.innerText(".lot-outcome"),/20번 .*1본까지/);
     assert.equal(before.pageScroll,0);assert.ok(before.tableOverflow);
     assert.ok(before.visible>=14 && before.first<230 && before.footTop-before.tableBottom<=7 && height-before.footBottom<=14);
     await set(81);
     await p.getByRole("button",{name:"마지막 줄",exact:true}).click();
     const after=await measure();
     assert.equal(after.scrollY,0);assert.equal(after.head,before.head);assert.ok(after.visibleEnd);
     assert.equal(await p.locator(".lot-end").getAttribute("data-order"),"100");
     await p.getByRole("button",{name:"시작 줄",exact:true}).click();
     assert.ok(await p.locator(".lot-start").evaluate(r=>r.getBoundingClientRect().top>=document.querySelector("thead th").getBoundingClientRect().bottom));
     await p.click("#lot-tab-1");await paste(sheet.replace("\t9\tunused-private-value","\t101\tunused-private-value"));
     assert.ok(await p.isVisible('[role="status"]'));
     await set(1);assert.match(await p.innerText(".lot-outcome"),/누락.*12본 부족/);
     assert.equal((await measure()).pageScroll,0);
     if(process.env.LOT_SHOTS)await p.screenshot({path:prefix+"-gap.png"});
   }
   await p.close();
  }
 }finally{await b.close()}
})();
