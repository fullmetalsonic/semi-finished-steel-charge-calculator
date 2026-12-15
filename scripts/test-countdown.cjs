// Run from the repository root after build:offline with Playwright and Chrome.
const {chromium} = require("playwright");
const {pathToFileURL} = require("node:url");
const assert = require("node:assert/strict");
const version = process.env.RELEASE_VERSION || require("../desktop/package.json").version;
const url = process.env.CALC_URL || pathToFileURL("release-assets/semi-finished-steel-charge-calculator-v"+version+".html").href;

(async()=>{
  const browser = await chromium.launch({channel:"chrome"});
  try {
    const context = await browser.newContext({locale:"ko-KR",timezoneId:"Asia/Seoul"});
    const epoch = Date.parse("2026-12-16T16:00:00+09:00");
    const start = async seconds=>{
      const page = await context.newPage();
      page.setDefaultTimeout(3000);
      await page.clock.setFixedTime(epoch+1000*seconds);
      await page.goto(url);
      await page.waitForSelector("#remaining");
      return page;
    };
    let p = await start(0);
    const time = async s=>{
      await p.clock.setFixedTime(epoch+1000*s);
      await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
      await p.waitForFunction(t=>document.querySelector(".app-clock__value").innerText===t,clock(s));
    };
    const clock = s=>new Date(epoch+1000*(s+9*3600)).toISOString().slice(11,19);
    const fill = (id,n)=>p.fill("#"+id,String(n));
    const toggle = ()=>p.click(".auto button");
    async function check(begin,qty,duration,finish,index=0) {
      const row = p.locator(".run").nth(index);
      const read = async el=>(await el.textContent()).slice(-8);
      const got = [await read(row.locator(".start")),await row.locator('[id^="remaining"]').inputValue(),
        await read(p.locator(".summary .start")),await read(p.locator(".summary .end"))];
      const expected = [clock(begin),String(qty),new Date(duration*1000).toISOString().slice(11,19),clock(finish)];
      assert.deepEqual(got,expected,"run "+(index+1)+" at "+await p.innerText(".app-clock__value")+" "+JSON.stringify({got,expected}));
    }
    await fill("pitch",60);
    await fill("remaining",60);
    await time(600);
    await check(0,50,3000,3600);
    await toggle();
    await check(600,50,3000,3600);
    await time(900);
    await check(900,50,3000,3900);
    await toggle();
    await time(1200);
    await check(900,45,2700,3900);
    await fill("remaining",30);
    await time(1225);
    await check(1200,30,1775,3000);
    await toggle();
    await p.close();
    p = await start(1500);
    await check(1500,30,1775,3275);
    await toggle();
    await time(1534);
    await check(1500,30,1741,3275);
    await p.reload();
    await time(1535);
    await check(1500,29,1740,3275);
    await p.locator("#remaining").locator("..").locator("button").first().click();
    await check(1535,30,1800,3335);
    console.log("PASS pause, resume, manual correction, partial pitch, reload and reopen");
    await fill("remaining",1);
    await fill("check",1);
    await p.click(".add");
    await fill("change1",1);
    await fill("pitch1",30);
    await fill("remaining1",2);
    await p.click(".add");
    await fill("change2",1);
    await fill("pitch2",45);
    await fill("remaining2",1);
    await time(1610);
    await check(1535,0,270,1880);
    await toggle();
    await time(1640);
    await check(1640,0,270,1910);
    await toggle();
    await time(1685);
    await check(1745,2,225,1910,1);
    await time(1700);
    await toggle();
    await time(1730);
    await check(1775,2,210,1940,1);
    await toggle();
    await time(1790);
    await check(1775,2,150,1940,1);
    await toggle();
    await time(1800);
    await check(1800,2,150,1950,1);
    await toggle();
    await time(1815);
    await check(1800,1,135,1950,1);
    await time(1905);
    await check(1905,1,45,1950,2);
    await time(2000);
    await toggle();
    await time(2100);
    await toggle();
    await p.reload();
    for(const [i,begin,end] of [[0,1640,1685],[1,1800,1845],[2,1905,1950]]){
      await check(begin,0,0,1950,i);
      assert.equal((await p.locator(".run .end").nth(i).textContent()).slice(-8),clock(end));
    }
    console.log("PASS inspection, changeovers, all three runs, completed history");
  } finally {await browser.close()}
})()
