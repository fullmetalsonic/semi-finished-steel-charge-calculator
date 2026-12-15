// Run from repository root after build:offline with Playwright and Chrome available.
const {version}=require("../desktop/package.json");
const {chromium}=require("playwright"),assert=require("node:assert/strict"),{pathToFileURL}=require("node:url");
(async()=>{
const b=await chromium.launch({channel:"chrome"});
try {
const p=await b.newPage({locale:"ko-KR",viewport:{width:1536,height:710},deviceScaleFactor:1.25,hasTouch:true});
p.setDefaultTimeout(3000);
await p.clock.setFixedTime(new Date(2026,11,15,16,25));
await p.goto(process.env.CALC_URL||pathToFileURL(`release-assets/semi-finished-steel-charge-calculator-v${version}.html`).href);
const num=()=>p.innerText(".needed strong");
assert.equal(await p.inputValue("#pitch"),"88");assert.equal(await num(),"81");
await p.click(".add");assert.equal(await num(),"81");assert.match(await p.innerText(".estimate"),/1차 기준 예상/);
await p.fill("#remaining","40");assert.equal(await num(),"81");
await p.fill("#pitch","90");assert.equal(await num(),"80");
await p.fill("#remaining1","20");await p.click(".add");assert.equal(await num(),"80");
assert.equal(await p.inputValue("#remaining2"),"");
for(const id of ["pitch1","pitch2"])assert.equal(await p.inputValue("#"+id),"88");
for(const id of ["pitch","remaining","pitch1","remaining1","pitch2","remaining2","change1","change2","check","check1","check2"]){
 const field=p.locator("#"+id),buttons=field.locator("..").locator("button"),up=buttons.first(),down=buttons.last();
 assert.equal(await buttons.count(),2);
 await field.fill("60");await up.click();assert.equal(await field.inputValue(),"61");
 await down.click();assert.equal(await field.inputValue(),"60");
 for(const [button,sign] of [[up,1],[down,-1]]){
   await field.fill("60");await button.hover();await p.mouse.down();await p.waitForTimeout(740);await p.mouse.up();
   const n=Number(await field.inputValue());assert.ok((n-60)*sign>=3,id+" hold "+n);
   await p.waitForTimeout(145);assert.equal(Number(await field.inputValue()),n);
 }
 await field.fill(id.startsWith("pitch")?"1":"0");await down.click();
 assert.equal(await field.inputValue(),id.startsWith("pitch")?"1":"0");
 await field.fill("120");console.log(id,"PASS");
}
await p.reload();await p.waitForSelector("#pitch2");assert.equal(await p.inputValue("#pitch2"),"120");
for(const width of [1920,1536,1240,1051,920,768,390,320]){
await p.setViewportSize({width,height:width===1536?710:930});
for(const lang of ["en","hi","id","zh","ko"]){
 await p.selectOption("select",lang);
 const bad=await p.evaluate(()=>[...document.querySelectorAll(".run input,.run .field,.run .steps")].filter(el=>el.scrollWidth>el.clientWidth+2||el.scrollHeight>el.clientHeight+2).map(el=>[el.id||el.className,el.scrollWidth,el.clientWidth,el.clientHeight,el.scrollHeight]));
 assert.deepEqual(bad,[],width+" "+lang+" clipped inputs");
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}

if(width<=390)for(const id of ["pitch","remaining","pitch1","remaining1","pitch2","remaining2"]){
 const f=p.locator("#"+id),btn=f.locator("..").locator("button");
 await btn.first().tap();assert.equal(await f.inputValue(),"121");await btn.last().tap();assert.equal(await f.inputValue(),"120");
}
}
console.log("PASS");
}finally{await b.close()}
})()
