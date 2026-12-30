const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const {sample}=require("./lot-fixture.cjs");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const url=process.env.CALC_URL || pathToFileURL("release-assets/semi-finished-steel-charge-calculator-v0.2.10-pc.html").href;
const before=process.argv.includes("--before");
const baseline="release-assets/tabs-before.json";
const refs=before?{}:fs.existsSync(baseline)?JSON.parse(fs.readFileSync(baseline)):null;
(async()=>{
 const b=await chromium.launch({channel:"chrome"});
 try{
  for(const [width,height] of [[1536,710],[1051,720],[1024,768],[820,750],[680,768],[390,844],[320,680]]){
   const p=await b.newPage({locale:"ko-KR",viewport:{width,height},timezoneId:"Asia/Seoul",offline:url.startsWith("file:")});
   p.setDefaultTimeout(4000);
   await p.clock.setFixedTime(Date.parse("2026-12-20T18:05:00+09:00"));await p.goto(url);
   await p.fill("#pitch","60");await p.fill("#remaining","60");
   const prefix="release-assets/"+(before?"before":url.startsWith("file:")?"after-file":"after-site")+"-"+width+"-";
   const shot=async name=>{
     await p.mouse.move(0,0);
     if(process.env.LOT_SHOTS)await p.screenshot({path:prefix+name+".png"});
   };
   const check=async n=>{
     assert.equal(await p.locator('[role=tab][aria-selected=true]').getAttribute("id"),"lot-tab-"+n);
     const info=await p.evaluate(()=>{
       const luminance=color=>color.match(/\d+/g).slice(0,3).map(v=>Number(v)/255)
        .map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((l,v,i)=>l+v*[.2126,.7152,.0722][i],0);
       const tabs=[...document.querySelectorAll("[role=tab]")];
       return {sizes:[document.querySelector("header").offsetHeight,...tabs.map(t=>[t.offsetWidth,t.offsetHeight])],
        overflow:document.documentElement.scrollWidth>innerWidth || tabs.some(t=>t.scrollWidth>t.clientWidth+1),
        contrast:tabs.map(t=>{const s=getComputedStyle(t),fg=luminance(s.color),bg=luminance(s.backgroundColor);
          return +((Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05)).toFixed(2)})};
     });
     assert.ok(!info.overflow);
     if(!before)assert.ok(info.contrast.every(c=>c>=4.5),JSON.stringify(info));
     return info;
   };
   await p.focus("#lot-tab-0");await p.keyboard.press("ArrowRight");await check(1);
   await p.keyboard.press("End");await check(2);await p.keyboard.press("Home");await check(0);
   await p.keyboard.press("ArrowLeft");await check(2);
   await p.click("#lot-tab-1");await shot("input");
   await p.locator("#lot-paste").evaluate((area,text)=>{
     const data=new DataTransfer();data.setData("text/plain",text);
     area.dispatchEvent(new ClipboardEvent("paste",{clipboardData:data,bubbles:true,cancelable:true}));
   },sample);
   await p.selectOption(".lot-controls select","52");await p.fill("#lot-remaining","6");await p.press("#lot-remaining","Enter");
   await shot("table");await check(2);
   await p.click("#lot-tab-0");await shot("calc");
   const info=await check(0);
   if(!before){
     await p.hover("#lot-tab-1");await check(0);
     await p.hover("#lot-tab-0");await check(0);
     await p.keyboard.press("ArrowRight");await p.keyboard.press("ArrowLeft");
     assert.ok(await p.locator("#lot-tab-0").evaluate(el=>el.matches(":focus-visible") && getComputedStyle(el).outlineStyle!=="none"));
   }
   const geometry=()=>p.evaluate(()=>Object.fromEntries(["#pitch","#remaining","#check",".add",".summary",".needed",".lot-summary","footer"].map(sel=>{
     const r=document.querySelector(sel).getBoundingClientRect();return [sel,[r.x,r.y,r.width,r.height]];
   })));
   const one=await geometry(),bottom=one[".lot-summary"][1]+one[".lot-summary"][3];
   if(!before && width>=680 && width<=1050)assert.ok(bottom<=height,JSON.stringify(one));
   await p.click(".add");await p.fill("#remaining1","5");const two=await geometry();
   await p.click(".add");await p.fill("#remaining2","5");const three=await geometry();
   if(before)refs[width]={one,two,three,sizes:info.sizes};
   else if(refs){
     const old=refs[width];
     assert.deepEqual(info.sizes,old.sizes);
     assert.deepEqual(two,old.two);assert.deepEqual(three,old.three);
     for(const k of ["#pitch","#remaining","#check",".add"])assert.deepEqual(one[k],old.one[k]);
     if(width>1050)assert.deepEqual(one,old.one);
     else assert.ok(bottom<old.one[".lot-summary"][1]+44);
   }
   console.log(width,"LOT bottom",bottom,"contrast",info.contrast);
   await p.close();
  }
  if(before)fs.writeFileSync(baseline,JSON.stringify(refs,null,2));
 }finally{await b.close()}
})();
