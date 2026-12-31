// Chrome, isolated browser contexts, synthetic paste events only.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const {sample,line}=require("./lot-fixture.cjs");
const url=process.env.CALC_URL || pathToFileURL("release-assets/semi-finished-steel-charge-calculator-v0.2.11-pc.html").href;
const head=sample.split("\r\n").slice(0,3);
const sheet=[...head,...Array.from({length:100},(_,i)=>line(i+10,i<2?"TEST-SPLIT":"DEMO-"+i,
  "SPEC-"+i,[8,3,0,40][i]??10,88))].join("\r\n");
const epoch=Date.parse("2026-12-20T18:05:00+09:00");
(async()=>{
 const browser=await chromium.launch({channel:"chrome"});
 try {
  for(const [width,height] of [[1536,710],[1024,768],[390,844],[320,680]]){
   const p=await browser.newPage({locale:"ko-KR",timezoneId:"Asia/Seoul",viewport:{width,height},offline:url.startsWith("file:")});
   const errors=[];
   p.on("pageerror",error=>errors.push(error.message));
   p.setDefaultTimeout(4000);
   await p.clock.setFixedTime(epoch);
   await p.goto(url);
   assert.equal(await p.locator('meta[name="version"]').getAttribute("content"),"v0.2.11-pc");
   const tab=n=>p.click("#lot-tab-"+n);
   const field=p.locator("#lot-remaining"),link=p.getByRole("switch",{name:"자동차감 연동"});
   const fill=(id,v)=>p.fill("#"+id,String(v));
   const select=n=>p.selectOption(".lot-controls select",String(n));
   const tick=async t=>{
     await p.clock.setFixedTime(epoch+t*1000);
     await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
     await p.waitForFunction(s=>document.querySelector(".app-clock__value").innerText===s,
       new Date(epoch+(t+32400)*1000).toISOString().slice(11,19));
   };
   async function check(order,n,on=true){
     assert.deepEqual([await p.inputValue(".lot-controls select"),await field.inputValue(),await link.getAttribute("aria-checked")],
       [String(order),String(n),String(on)],width+" at "+await p.innerText(".app-clock__value"));
     if(on)assert.equal(await p.innerText(".lot-remaining label"),n===""?"LOT 잔량":"LOT 예상 잔량");
   }
   const paste=async (text,on=true)=>{
     await tab(1);
     await p.locator("#lot-paste").evaluate((area,text)=>{
       const data=new DataTransfer();data.setData("text/plain",text);
       area.dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,bubbles:true,cancelable:true}));
     },text);
     await check("","",on);assert.ok(await link.isEnabled());
   };
   const enter=async v=>{await field.fill(String(v));await field.press("Enter");};
   const setup=async (order,n)=>{
     await select(order);await check(order,"");
     await enter(String(n));
   };
   await fill("pitch",60);await fill("remaining",50);
   await tick(75); // 1 before activation and 15 seconds of credit
   await paste(sheet);assert.match(await p.innerText(".lot-foot"),/연동 대기/);
   await setup(13,21);await check(13,21);
   assert.equal(await p.locator('[data-order="11"]').count(),1);
   assert.equal(await p.locator('.lot-controls option[value="11"]').count(),1);
   await enter(20);await check(13,20);
   assert.equal(await p.locator('[data-order="11"]').count(),0);
   assert.equal(await p.locator('.lot-controls option[value="11"]').count(),0);
   await enter(25);await check(13,25);
   assert.ok(await p.isDisabled(".lot-restore"));
   const end=/13번 .*행 전체 40본 중 34본까지/;
   assert.match(await p.innerText(".lot-outcome"),end);
   await p.mouse.move(0,0);
   const layout=await p.evaluate(()=>{
     const table=document.querySelector(".lot-table"),t=table.getBoundingClientRect();
     const controls=[...document.querySelector(".lot-controls").children].map(el=>el.getBoundingClientRect());
     const count=[...table.querySelectorAll("tbody tr")].filter(r=>r.getBoundingClientRect().bottom<=t.bottom-1).length;
     return {count,dy:document.documentElement.scrollHeight-innerHeight,dx:document.documentElement.scrollWidth-innerWidth,
       single:controls.every(r=>Math.abs(r.top-controls[0].top)<4),width:controls[0].width};
   });
   if(process.env.LOT_SHOTS)await p.screenshot({path:"release-assets/"+(url.startsWith("file:")?"pc-file":"pc-site")+"-linked-"+width+".png"});
   assert.equal(layout.dx,0);assert.equal(layout.dy,0);
   if(width>=1024){assert.ok(layout.single);assert.ok(layout.count>=(width===1536?15:16));}
   await tab(0);await tick(119);assert.match(await p.innerText(".lot-summary"),end);
   if(width===1536){
     const threshold=p.locator(".alarm-settings input");
     await threshold.fill("18");await threshold.press("Enter");
     await p.click(".alarm-settings__toggle button");
     assert.equal(await p.locator(".alarm-dialog").count(),0);
     await tab(2);
   }
   await tick(120);
   if(width===1536){
     await p.waitForSelector(".alarm-dialog");
     for(const color of ["🟥","🟨"])await p.waitForFunction(c=>document.title.startsWith(c),color);
     await p.click(".alarm-dialog button");
     await check(13,24);
     await tab(0);await p.click(".alarm-settings__toggle button");
   }
   assert.match(await p.innerText(".lot-summary"),end);
   await tab(2);await check(13,24);
   await link.click();await tick(240);await check(13,24,false);
   await link.click();await check(13,24);await tick(300);await check(13,23);
   await p.click(".lot-arrows button:first-child");await check(13,24);
   await field.press("ArrowDown");await check(13,23);
   await enter("20");await tick(360);await check(13,19);
   for(const order of [11,10]){
     assert.equal(await p.locator('[data-order="'+order+'"]').count(),0);
     assert.equal(await p.locator('.lot-controls option[value="'+order+'"]').count(),0);
     await p.click(".lot-restore");await check(order,"");
   }
   await enter("1");
   await tab(1);await tick(420);await tab(2);await check(11,3);
   await tick(600);await check(13,40);
   assert.ok(await p.isDisabled(".lot-restore"));
   await select(10);await check(10,"");
   await enter("0");await check(11,3);
   await field.press("ArrowDown");await tick(660);await check(11,1);
   await tab(0);await tick(690);await p.click(".auto button");
   await tick(790);await tab(2);await check(11,1);assert.match(await p.innerText(".lot-foot"),/일시정지/);
   await tab(0);await p.click(".auto button");await tick(819);await tab(2);await check(11,1);
   await tick(820);await check(13,40);
   await tab(0);
   await fill("remaining",2);await fill("pitch",10);await fill("check",1);
   await p.click(".add");await fill("remaining1",2);await fill("pitch1",20);await fill("change1",1);
   await p.click(".add");await fill("remaining2",500);await p.click(".remove");
   await p.click(".add");await fill("remaining2",3);await fill("pitch2",5);
   await tab(2);await check(13,40);
   for(const [t,n] of [[829,40],[830,39],[840,38],[899,38],[950,38],[979,38],[980,37],[1000,36],[1015,33],[1080,33]]){
     await tick(t);await check(13,n);
   }
   await tab(0);await fill("remaining",40);await fill("pitch",10);
   await p.click(".time-picker__trigger");await p.locator(".time-picker__presets button").first().click();await p.click(".time-picker__close");
   await tab(2);await check(13,33);
   await tick(1090);await check(13,32);
   await p.click(".lot-arrows button:last-child");await check(13,31);
   await field.press("ArrowUp");await check(13,32);
   await paste(sheet.replace("\t11\tunused-private-value","\t500\tunused-private-value"));
   await setup(10,1);await tick(1100);await check(10,0);assert.ok(await field.isEnabled());
   assert.match(await p.innerText(".lot-outcome"),/누락.*연동 멈춤/);
   await link.click();await link.click();await check(10,0);assert.ok(await field.isEnabled());
   assert.match(await p.innerText(".lot-outcome"),/다시 지정/);
   await tab(0);assert.match(await p.innerText(".lot-summary"),/누락.*멈춤.*재설정/);
   await tab(2);await tick(1120);await check(10,0);assert.ok(await field.isEnabled());
   await paste(sheet);await setup(109,1);await tick(1130);await check(109,0);assert.ok(await field.isEnabled());
   assert.match(await p.innerText(".lot-outcome"),/장표 끝.*연동 멈춤/);
   assert.match(await p.innerText(".lot-outcome"),/다시 지정/);
   await link.click();await select(10);await enter(4);await link.click();await check(10,4);await paste(sheet);await tick(1140);await check("","");
   await select(10);await tick(1150);await check(10,"");
   await field.fill("99");await tick(1160);assert.ok(await p.isVisible('[role="alert"]'));
   await enter("4");await check(10,4);await tick(1170);await check(10,3);
   await link.click();await paste(sheet,false);await select(10);await field.fill("6");
   await tick(1190);await check(10,6,false);await link.click();await tick(1200);await check(10,5);
   await link.click();await p.reload();await paste(sheet);await check("","");
   await setup(12,0);await check(13,40);
   // Hold the existing calculator stepper across repeated callbacks. These edits
   // must settle the same elapsed interval once, not once per repeat.
   if(width===1536){
     await tab(0);await tick(1220);
     const btn=p.locator("#remaining").locator("..").locator("button").first();
     const rect=await btn.boundingBox();
     await p.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
     const original=Number(await p.inputValue("#remaining"));
     await p.mouse.down();
     await p.waitForFunction(n=>Number(document.querySelector("#remaining").value)>=n+3,original);
     await p.mouse.up();await tab(2);await check(13,38);
   }
   assert.equal(await p.evaluate(()=>JSON.stringify(localStorage).includes("TEST-SPLIT")),false);
   assert.deepEqual(errors,[]);
   console.log("PASS linked LOT",width,layout);
   await p.close();
  }
 } finally {await browser.close()}
})();
