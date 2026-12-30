// Isolated Chrome, synthetic TSV and fixed time. Never access the system clipboard.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const {line,sample}=require("./lot-fixture.cjs");
const url=process.env.CALC_URL||pathToFileURL("release-assets/semi-finished-steel-charge-calculator-v0.2.10-pc.html").href;
const sheet=[...sample.split("\r\n").slice(0,3),...Array.from({length:100},(_,i)=>
  line(i+1,i>=9&&i<=11?"SPLIT":"DEMO-"+(i+1),"SPEC-"+(i+1),i===10?8:10,55))].join("\r\n");
const epoch=Date.parse("2026-12-20T18:05:00+09:00");
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try{
  for(const [width,height] of [[1536,800],[1024,768]]){
   const p=await browser.newPage({locale:"ko-KR",timezoneId:"Asia/Seoul",viewport:{width,height},deviceScaleFactor:width===1536?1.25:1,offline:url.startsWith("file:")});
   p.setDefaultTimeout(4000);
   const errors=[];p.on("pageerror",e=>errors.push(e.message));
   await p.clock.setFixedTime(epoch);await p.goto(url);
   const tab=i=>p.click("#lot-tab-"+i);
   const tick=async seconds=>{
     await p.clock.setFixedTime(epoch+1000*seconds);
     await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
     await p.waitForFunction(t=>document.querySelector(".app-clock__value").innerText===t,
       new Date(epoch+(seconds+32400)*1000).toISOString().slice(11,19));
   };
   const paste=async data=>{
     await tab(1);
     await p.locator("#lot-paste").evaluate((el,text)=>{
       const d=new DataTransfer();d.setData("text/plain",text);
       el.dispatchEvent(new ClipboardEvent("paste",{clipboardData:d,bubbles:true,cancelable:true}));
     },data);
   };
   const remove=p.locator(".lot-delete"),undo=p.locator(".lot-undo"),all=p.locator("thead input");
   const box=n=>p.locator('[data-order="'+n+'"] input');
   const choose=n=>p.selectOption(".lot-controls select",String(n));
   const count=async n=>{await p.fill("#lot-remaining",String(n));await p.press("#lot-remaining","Enter");};
   const state=()=>p.evaluate(()=>[document.querySelector("#remaining").value,document.querySelector(".needed strong").textContent,
     document.querySelector(".summary").textContent,localStorage.getItem("steel-charge-pc-v1")]);
   async function check(n,remaining,original){
     assert.equal(await p.inputValue(".lot-controls select"),String(n));
     assert.equal(await p.inputValue("#lot-remaining"),String(remaining));
     assert.equal(await p.locator(".lot-start").getAttribute("data-order"),String(n));
     assert.ok((await p.locator(".lot-start").innerText()).includes("SPEC-"+original));
     assert.ok(await box(n).isDisabled());
   }
   await p.fill("#pitch","60");await p.fill("#remaining","60");await paste(sheet);
   assert.ok(await all.isDisabled() && await remove.isDisabled() && await undo.isDisabled());
   await choose(11);await count(2);await tick(59);
   assert.equal(await p.locator(".lot-before").count(),2);
   assert.equal(await p.locator(".lot-controls option").count(),93);
   assert.match(await p.innerText(".lot-restore"),/\(8\)/);
   await p.click(".lot-link"); // Expose the full sheet for explicit bulk deletion.
   await all.check();assert.equal(await p.locator("tbody input:checked").count(),10);
   assert.ok(await box(12).isDisabled());
   assert.match(await remove.innerText(),/10/);
   const before=await state();
   const layout=()=>p.evaluate(()=>{
     const t=document.querySelector(".lot-table"),v=t.getBoundingClientRect();
     const visible=[...t.querySelectorAll("tbody tr")].filter(r=>r.getBoundingClientRect().bottom<=v.bottom-1).length;
     return [visible,document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight,
       ...[".lot-controls select","#lot-remaining",".lot-delete",".lot-undo",".lot-table"].map(s=>{
         const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height]})];
   });
   const start=await layout();
   assert.deepEqual(start.slice(0,3),[width===1536?18:16,0,0]);
   const shot=async name=>{
     await p.mouse.move(0,0);
     if(process.env.LOT_SHOTS)await p.screenshot({path:"release-assets/delete-"+(url.startsWith("file:")?"file":"site")+"-"+width+"-"+name+".png"});
   };
   await shot("selected");
   await remove.click();await check(1,2,11);
   assert.deepEqual(await state(),before);
   assert.deepEqual(await layout(),start);
   assert.equal(await p.locator("tbody tr").count(),90);
   assert.ok(await remove.isDisabled() && await undo.isEnabled());
   assert.match(await p.innerText(".lot-summary"),/3번 .*8본까지/);
   await shot("renumbered");
   await p.click(".lot-link");await tick(60);await check(1,1,11);
   await tick(120);await check(2,10,12);
   await undo.click();await check(12,10,12);
   assert.equal(await p.inputValue("#remaining"),"58");
   assert.match(await p.innerText(".lot-summary"),/13번 .*8본까지/);
   await p.click(".lot-link");await box(1).check();await box(3).check();
   assert.ok(await all.evaluate(e=>e.indeterminate));
   await remove.click();await check(10,10,12);await all.check();await remove.click();await check(1,10,12);
   await p.locator("#lot-remaining").press("ArrowDown");
   await undo.click();await check(10,9,12);await undo.click();await check(12,9,12);
   await all.check();await remove.click();await tick(240);
   await check(1,9,12);await undo.click();await check(12,9,12);
   assert.equal(await p.getAttribute(".lot-link","aria-checked"),"false");
   await all.check();await choose(5);assert.ok(await remove.isDisabled());
   await choose(12);await count(3);await p.click(".lot-link");
   await tab(0);await p.click(".auto button");await tab(2);
   await all.check();await remove.click();await tick(360);await check(10,3,12);await undo.click();await check(12,3,12);
   await tab(0);await p.click(".auto button");await tab(2);
   await all.check();
   // One full pitch between the previous render and the click, plus a LOT transition.
   await p.clock.setFixedTime(epoch+540000);await remove.click();await tick(540);await check(11,10,13);
   await undo.click();await check(13,10,13);
   await paste(sheet.replace("\t13\tunused-private-value","\t101\tunused-private-value"));
   await choose(12);await count(1);await tick(600);
   assert.match(await p.innerText(".lot-outcome"),/13번 누락/);
   await p.click(".lot-link");await all.check();await remove.click();await check(1,0,12);
   assert.equal(await p.locator('[data-order="1"]').count(),1);
   assert.match(await p.innerText(".lot-outcome"),/2번 누락/);
   await undo.click();assert.match(await p.innerText(".lot-outcome"),/13번 누락/);
   await all.check();await remove.click();await paste(sheet);
   assert.ok(await undo.isDisabled() && await remove.isDisabled() && await all.isDisabled());
   assert.equal(await p.inputValue("#lot-remaining"),"");
   await choose(51);await count(2);
   await p.getByRole("button",{name:"현재 줄",exact:true}).click();
   const inView=()=>p.locator(".lot-start").evaluate(r=>{
     const rect=r.getBoundingClientRect();
     return rect.top>=document.querySelector("thead th").getBoundingClientRect().bottom-.1 &&
       rect.bottom<=r.closest(".lot-table").getBoundingClientRect().bottom;
   });
   await all.check();await remove.click();await check(1,2,51);assert.ok(await inView());
   await undo.click();await check(51,2,51);assert.ok(await inView());
   assert.ok(!JSON.stringify(await p.evaluate(()=>({...localStorage,...sessionStorage}))).includes("SPLIT"));
   assert.deepEqual(errors,[]);
   console.log("PASS delete + undo",width,start.slice(0,3),"split LOT, rollover, correction, OFF, pause, gap, replace");
   await p.close();
  }
 }finally{await browser.close()}
})();
