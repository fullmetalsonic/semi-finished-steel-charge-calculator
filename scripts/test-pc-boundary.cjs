// Browser simulations for the PC artifact only. No mobile build or real user profile.
const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const assert=require("node:assert/strict");
const url=process.env.CALC_URL || pathToFileURL("release-assets/semi-finished-steel-charge-calculator-v0.1.19-pc.html").href;
const cases=[
  ["android",390,844,"Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36",true,false],
  ["fold",1280,950,"Mozilla/5.0 (Linux; Android 15) Chrome/130 Safari/537.36",true,false],
  ["tablet",1536,864,"Mozilla/5.0 (Linux; Android 13; Tablet) Chrome/130",true,false],
  ["iphone",932,430,"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile",true,false],
  ["ipad",1366,1024,"Mozilla/5.0 (iPad; CPU OS 17) Mobile",true,false],
  ["ipad-desktop",1366,1024,"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/17 Safari/605",true,false],
  ["android-desktop",1280,900,"Mozilla/5.0 (X11; Linux x86_64) Chrome/130",true,false],
  ["win-touch",1536,864,"Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130",true,true],
  ["narrow-pc",390,844,"Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130",false,true],
  ["mac",1440,800,"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari/605",false,true],
];
(async()=>{
  const b=await chromium.launch({channel:"chrome"});
  try{
    for(const [name,width,height,userAgent,hasTouch,desktop] of cases){
      const p=await b.newPage({userAgent,hasTouch,locale:"ko-KR",timezoneId:"Asia/Seoul",offline:url.startsWith("file:"),viewport:{width,height}});
      p.setDefaultTimeout(3000);
      const epoch=Date.parse("2026-12-20T18:05:00+09:00");
      await p.clock.setFixedTime(epoch);
      await p.goto(url);await p.waitForSelector("#pitch");
      const check=async()=>{
        assert.equal(await p.locator(".lot-badge").count(),0);
        for(const [sel,n] of [[".lot-tabs",1],[".lot-slot",1],["#lot-paste",1],["[role=tab]",3]]){
          assert.equal(await p.locator(sel).count(),desktop?n:0,name+" "+sel);
        }
        assert.equal(await p.locator(".lot-summary").count(),0);
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name);
      };
      await check();
      await p.fill("#pitch","60");await p.fill("#remaining","60");
      await p.clock.setFixedTime(epoch+60000);
      await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
      await p.waitForFunction(()=>document.querySelector("#remaining").value==="59");
      assert.equal(await p.innerText(".needed strong"),"19");
      if(process.env.LOT_SHOTS && ["fold","android","narrow-pc"].includes(name))
        await p.screenshot({path:"release-assets/"+(url.startsWith("file:")?"pc-file-":"pc-site-")+"guard-"+name+".png",fullPage:true});
      await p.setViewportSize({width:height,height:width});await check();
      await p.click(".auto button");await p.clock.setFixedTime(epoch+120000);
      await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
      await p.waitForFunction(()=>document.querySelector(".needed strong").textContent==="18");
      assert.equal(await p.inputValue("#remaining"),"59");
      await p.close();console.log(name,desktop?"PC tabs":"calculator only","PASS");
    }
  }finally{await b.close()}
})();
