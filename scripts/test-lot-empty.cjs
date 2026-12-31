// Exercise the actual PC entry points with synthetic Excel data and a fixed clock.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {pathToFileURL}=require("node:url");
const {sample,line}=require("./lot-fixture.cjs");
const url=process.env.CALC_URL||pathToFileURL("release-assets/semi-finished-steel-charge-calculator-v0.2.11-pc.html").href;
const head=sample.split("\r\n").slice(0,3);
const sheet=[...head,...Array.from({length:100},(_,i)=>line(i+1,"DEMO-"+(101+i),"TEST-"+String.fromCharCode(65+Math.floor(i/3)%3),[12,14,18,24,18][i%5],77))].map((r,i)=>{
  const cells=r.split("\t");
  if(i>=2){
    cells[1]=i===2?"주문치수":"Ø "+[18,22,25][Math.floor((i-3)/3)%3];
    cells[16]=i===2?"추출온도":String([1170,1180,1190][Math.floor((i-3)/3)%3])+" ℃";
  }
  return cells.join("\t");
}).join("\r\n");
const epoch=Date.parse("2026-12-21T16:45:00+09:00");
(async()=>{
 const b=await chromium.launch({channel:"chrome"});
 try{
  const p=await b.newPage({locale:"ko-KR",timezoneId:"Asia/Seoul",viewport:{width:1536,height:800},deviceScaleFactor:1.25,offline:url.startsWith("file:")});
  const errors=[];
  p.setDefaultTimeout(4000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",r=>{if(r.url()!==url && (url.startsWith("file:") || !r.url().startsWith(url+"assets/"))) errors.push("external request")});
  await p.clock.setFixedTime(epoch);await p.goto(url);
  const tick=async t=>{
    await p.clock.setFixedTime(epoch+t*1000);
    await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await p.waitForFunction(t=>document.querySelector(".app-clock__value").textContent===t,
      new Date(epoch+(t+32400)*1000).toISOString().slice(11,19));
  };
  const click=s=>p.click(s),tab=i=>click("#lot-tab-"+i);
  const paste=async text=>{
    await tab(1);
    await p.locator("#lot-paste").evaluate((e,s)=>{
      const dt=new DataTransfer();dt.setData("text/plain",s);
      e.dispatchEvent(new ClipboardEvent("paste",{clipboardData:dt,bubbles:true,cancelable:true}));
    },text);
  };
  const start=()=>click(".lot-empty"),toggle=()=>click(".lot-charge"),full=()=>click(".lot-reset");
  const level=async n=>{
    assert.equal(await p.innerText(".lot-legend b"),String(n));
    assert.equal(await p.locator("tbody tr[data-inside]").evaluateAll(rr=>rr.reduce((v,r)=>v+Number(r.dataset.inside),0)),n);
  };
  const layout=async count=>{
    const result=await p.evaluate(()=>{
      const get=s=>document.querySelector(s),t=get(".lot-table").getBoundingClientRect();
      const whole=[...document.querySelectorAll("tbody tr")].filter(r=>r.getBoundingClientRect().bottom<=t.bottom-1 && r.getBoundingClientRect().top>=t.top);
      return [whole.length,get(".lot-controls").offsetHeight,get(".lot-foot").offsetHeight,
        document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight,
        get(".lot-charge").getBoundingClientRect().bottom<=t.top,get(".lot-reset").getBoundingClientRect().top>=t.bottom,
        [".lot-move",".lot-split",".lot-delete",".lot-undo"].every(s=>{
          const button=get(s).getBoundingClientRect(),charge=get(".lot-charge").getBoundingClientRect();
          return button.top===charge.top && button.bottom===charge.bottom && button.left>charge.right && button.right<=innerWidth;
        })];
    });
    assert.deepEqual(result,[count,38,30,0,0,true,true,true]);
  };
  const shot=async name=>{
    await p.mouse.move(0,0);
    if(process.env.LOT_SHOTS)await p.screenshot({path:"release-assets/pc-empty-"+name+".png",scale:"css"});
  };
  await p.fill("#pitch","88");await p.fill("#remaining","160");await paste(sheet);
  const saved=await p.evaluate(()=>JSON.stringify(localStorage));
  await start();await level(0);await layout(18);await shot("zero");
  assert.equal(await p.inputValue("#lot-remaining"),"0");
  assert.equal(await p.inputValue(".lot-controls select"),"1");
  assert.equal(await p.locator(".lot-replace").count(),0);
  assert.ok(await p.isDisabled("#lot-remaining"));
  await tick(59);await level(0);await tick(60);await level(1);
  await tab(0);await tick(1812);await tab(2);await level(30);await layout(18);
  assert.equal(await p.inputValue("#lot-remaining"),"12");
  assert.equal(await p.getAttribute('[data-order="3"]',"data-inside"),"4");
  assert.deepEqual(await p.locator('[data-order="3"] th[scope=row]').evaluate(el=>
    [el.textContent,el.title,getComputedStyle(el).textAlign,getComputedStyle(el).backgroundColor]),["DEMO-103","","center","rgb(255, 246, 191)"]);
  assert.equal(await p.innerText('[data-order="1"] td:nth-child(10)'),"—");
  await shot("start");
  await toggle();await tick(1912);await level(30);assert.equal(await p.innerText(".lot-charge"),"장입 재개");
  await toggle();await tick(1959);await level(30);await tick(1960);await level(31);
  await tick(3459);await level(55);await tick(3460);await level(56);await layout(18);await shot("full");
  assert.ok(await p.isEnabled("#lot-remaining"));assert.equal(await p.inputValue("#lot-remaining"),"12");
  await tick(3520);assert.equal(await p.inputValue("#lot-remaining"),"11");
  await p.setViewportSize({width:1024,height:768});await layout(16);await shot("small");
  p.once("dialog",d=>d.dismiss());await start();await level(56);
  p.once("dialog",d=>d.accept());await start();await level(0);await tick(3580);await level(1);
  p.once("dialog",d=>d.accept());await full();await level(56);assert.equal(await p.inputValue("#lot-remaining"),"12");
  await paste(sheet);await start();await tab(1);await tick(7010);await tab(2);await level(56);
  assert.equal(await p.inputValue("#lot-remaining"),String(12-Math.floor(7010/88)+Math.floor(6940/88)));
  assert.equal(await p.evaluate(()=>JSON.stringify(localStorage)),saved);
  await paste(sheet);await click(".lot-link");await start();await tick(10430);await level(56);
  assert.equal(await p.getAttribute(".lot-link","aria-checked"),"false");
  assert.equal(await p.inputValue("#lot-remaining"),"12");
  await paste([...head,line(1,"DEMO-A","TEST",5,70),line(3,"DEMO-B","TEST",70,90)].join("\r\n"));
  await start();await tick(10800);await level(5);assert.ok(await p.isDisabled(".lot-charge"));
  assert.match(await p.innerText(".lot-state"),/장표 범위 끝/);
  await paste([...head,line(1,"DEMO-Z","TEST",0,30)].join("\r\n"));
  await start();assert.match(await p.innerText(".lot-view"),/첫 LOT/);
  assert.deepEqual(errors,[]);
  console.log("PASS empty furnace, initial 0/59/60s, pause/resume, 56, manual full, background, link OFF, gap, zero, layout 18/16 rows");
 }finally{await b.close()}
})();
