const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const {sample,line}=require("./lot-fixture.cjs");
const url=process.env.CALC_URL || pathToFileURL("release-assets/semi-finished-steel-charge-calculator-v0.2.11-pc.html").href;
const sheet=[...sample.split("\r\n").slice(0,3),...Array.from({length:100},(_,i)=>line(i+1,"DEMO-"+String(i+1).padStart(3,"0"),"TEST-A",1,51))].join("\r\n");
// Paste a synthetic 24-column Excel selection. Only Q is discharge temperature.
const withTemperature=sheet.split("\r\n").map((row,i)=>{
  const cells=row.split("\t");
  cells[1]=i===2?'"주문 \n치수"':i===4?"":i===3?"Ø 35.0":"22.5";
  cells[10]=i===2?'"결함\n등급"':String((i-3)%4+1)+"등급";
  cells[12]=i===2?"생산치수":"999";
  cells[15]="999";cells[17]="888";
  cells[16]=i===2?'"추출 \n온도"':i===4?"":i===5?"#N/A":i===3?"1,210.0 ℃":"1190";
  return cells.join("\t");
}).join("\r\n");
(async()=>{
 const b=await chromium.launch({channel:"chrome"});
 try {
  for(const [width,height] of [[1536,864],[1536,800],[1536,710],[1024,768]]){
   const p=await b.newPage({viewport:{width,height},deviceScaleFactor:height>=800?1.25:1,locale:"ko-KR",timezoneId:"Asia/Seoul",offline:url.startsWith("file:")});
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
   const set=async n=>{await p.selectOption(".lot-controls select",String(n));await p.fill(".lot-controls input","1");await p.press("#lot-remaining","Enter");await p.mouse.move(0,0)};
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
   const outcome=await p.innerText(".lot-outcome");
   assert.equal(await p.locator("tbody tr:first-child td:nth-child(3)").innerText(),"—");
   assert.equal(await p.innerText("tbody tr:first-child td:nth-child(7)"),"—");
   const original=withTemperature.replace('"주문 \n치수"','"주문\n칫수"');
   const restored=withTemperature.replace('"주문 \n치수"',"주문 치수");
   for(const [data,size] of [[withTemperature,"Ø 35.0"],[restored,"Ø 35.0"],[original.replace("생산치수","주문치수"),"—"],[original,"Ø 35.0"]]){
     await p.click("#lot-tab-1");await paste(data);await set(1);
     assert.deepEqual(await p.locator("tbody tr:first-child > *").allTextContents(),
       ["","1현재",size,"DEMO-001","TEST-A","1","1,210.0 ℃","1","1","18:06:00","0","—"]);
     assert.equal(await p.innerText(".lot-outcome"),outcome);
   }
   assert.equal(await p.innerText("tbody tr:nth-child(2) td:nth-child(3)"),"—");
   assert.equal(await p.innerText(".lot-outcome"),outcome);
   assert.deepEqual(await p.locator("thead th").allTextContents(),["","순서","주문치수","LOT","재질","결함등급","추출온도","본수","추출 예정(본)","마지막 추출 시각","잔여 본수","생산기한일"]);
   assert.equal(await p.innerText("tbody tr:nth-child(3) td:nth-child(3)"),"22.5");
   assert.deepEqual((await p.locator("tbody td:nth-child(7)").allTextContents()).slice(1,4),["—","—","1190"]);
   assert.deepEqual((await p.locator("tbody td:nth-child(6)").allTextContents()).slice(0,4),["1","2","3","4"]);
   const shown=await measure();
   if(width===1536){
     const alignment=await p.evaluate(()=>{
       const rows=[...document.querySelectorAll("tbody tr")];
       const centers=[...document.querySelectorAll(".lot-order > :first-child")].map(el=>{
         const range=document.createRange();range.selectNodeContents(el);
         const r=range.getBoundingClientRect();return (r.left+r.right)/2;
       });
       return [Math.max(...centers)-Math.min(...centers)<=1,
         rows.filter(r=>r.hasAttribute("data-inside")).every(r=>getComputedStyle(r).backgroundColor==="rgb(255, 246, 191)"),
         getComputedStyle(rows[0].cells[7]).fontWeight===getComputedStyle(rows[1].cells[7]).fontWeight];
     });
     assert.deepEqual(alignment,[true,true,true]);
   }
   assert.ok(await p.locator(".lot-table").evaluate(t=>{
     const cells=[...t.querySelectorAll("tr:first-child > *, tr:last-child > *")];
     return cells.every(c=>getComputedStyle(c).textAlign==="center") &&
       [...t.querySelectorAll("tr > :last-child")].every(c=>{
         const range=document.createRange();range.selectNodeContents(c);
         const text=range.getBoundingClientRect(),box=c.getBoundingClientRect();
         return box.right-text.right>=16 && Math.abs(text.left+text.right-box.left-box.right)<2;
       });
   }));
   assert.equal(await p.innerText('[data-order="20"] td:nth-child(10)'),"18:25:00");
   assert.equal(await p.innerText('[data-order="21"] td:nth-child(10)'),"—");
   assert.equal(shown.visible,before.visible);assert.equal(shown.first,before.first);
   assert.equal(shown.pageScroll,0);
   if(height>=800){
     assert.ok(shown.visible>=18);
     assert.ok(await p.locator(".lot-table").evaluate(t=>t.scrollWidth<=t.clientWidth &&
       document.documentElement.scrollWidth<=innerWidth && [...t.querySelectorAll("th,td")].every(c=>c.scrollWidth<=c.clientWidth && c.offsetHeight<=32)));
   }
   console.log("size + temperature",width,height,shown.visible,"rows, first",shown.first,"overflow",shown.pageScroll);
   const prefix="release-assets/"+(url.startsWith("file:")?"pc-file-":"pc-site-")+width+"x"+height;
   if(process.env.LOT_SHOTS)await p.screenshot({path:prefix+"-100.png"});
   {
     assert.match(await p.innerText(".lot-outcome"),/20번 .*1본까지/);
     assert.equal(before.pageScroll,0);assert.ok(before.tableOverflow);
     assert.ok(before.visible>=14 && before.first<230 && before.footTop-before.tableBottom<=7 && height-before.footBottom<=14);
     await set(81);
     await p.getByRole("button",{name:"목표 줄",exact:true}).click();
     const after=await measure();
     assert.equal(after.scrollY,0);assert.equal(after.head,before.head);assert.ok(after.visibleEnd);
     assert.equal(await p.locator(".lot-end").getAttribute("data-order"),"100");
     await p.getByRole("button",{name:"현재 줄",exact:true}).click();
     assert.ok(await p.locator(".lot-start").evaluate(r=>r.getBoundingClientRect().top>=document.querySelector("thead th").getBoundingClientRect().bottom));
     await p.click("#lot-tab-1");await paste(sheet.replace("\t9\tunused-private-value","\t101\tunused-private-value"));
     assert.ok(await p.isVisible('[role="status"]'));
     await set(1);assert.match(await p.innerText(".lot-outcome"),/누락.*12본 부족/);
     assert.equal((await measure()).pageScroll,0);
     if(process.env.LOT_SHOTS)await p.screenshot({path:prefix+"-gap.png"});
   }
   if(width===1536 && height===800){
     const time=order=>p.innerText('[data-order="'+order+'"] td:nth-child(10)');
     const tick=async iso=>{
       await p.clock.setFixedTime(Date.parse("2026-12-20T"+iso+"+09:00"));
       await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
       await p.waitForFunction(v=>document.querySelector(".app-clock__value").innerText===v,iso);
     };
     await p.click("#lot-tab-0");
     await p.fill("#pitch","60");await p.fill("#remaining","2");await p.fill("#check","1");
     await p.click(".add");await p.fill("#pitch1","90");await p.fill("#remaining1","2");await p.fill("#change1","2");
     await p.click(".add");await p.fill("#pitch2","120");await p.fill("#remaining2","8");await p.fill("#change2","1");
     await p.click("#lot-tab-1");await paste(original);await set(1);
     assert.deepEqual(await Promise.all([1,2,3,4,5,9,10].map(time)),
       ["18:06:00","18:07:00","18:11:30","18:13:00","18:16:00","18:24:00","—"]);
     await tick("18:05:30");assert.equal(await time(1),"18:06:00");
     await tick("18:07:15");assert.equal(await time(2),"—");assert.equal(await time(3),"18:11:30");
     await tick("18:09:15");assert.equal(await time(3),"18:11:30");
     await p.click("#lot-tab-0");await p.click(".auto button");await p.click("#lot-tab-2");
     await tick("18:09:45");assert.equal(await time(3),"18:12:00");
     await p.click("#lot-tab-0");await p.click(".auto button");await p.click("#lot-tab-2");
     await tick("18:10:59");assert.equal(await time(3),"18:12:00");
     await tick("18:12:00");assert.equal(await time(3),"—");assert.equal(await time(4),"18:13:30");
     await tick("23:59:50");await p.click("#lot-tab-1");await paste(original);await set(1);
     assert.equal(await time(1),"내일 00:01:50");
     console.log("PASS three pitches, inspection, both changes, partial, pause/resume, midnight");
   }
   await p.close();
  }
 }finally{await b.close()}
})();
