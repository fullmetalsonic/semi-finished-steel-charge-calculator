import test from "node:test";
import assert from "node:assert/strict";
import {run,forecast,advance} from "../src/domain/timeline.js";
import {chargeTail,stopDistance,stopCharging,cancelReservation,followLots,planRemaining,correctionLimit,
  manualPosition,furnaceLots,resumeCharging,editLots,canUndo,remapPosition,stopForecast} from "../pc/lotProgress.js";

const sheet=Array.from({length:35},(_,i)=>({order:i+1,count:20,lot:i===2||i===3?"SPLIT":"T"+i}));
const start=(remaining=10)=>({...manualPosition("2"),remaining:String(remaining),anchor:0,estimated:true});
const end=(id,through)=>({id,through});
const level=(p,s=sheet)=>[...furnaceLots(s,p).values()].reduce((a,b)=>a+b,0);
const step=(p,t,pitch=10)=>followLots(sheet,p,Math.floor(t/pitch),t,true,n=>(p.anchor+n)*pitch);
const plan=(rows,t=0)=>forecast(advance({at:0,auto:true,rows},t),t,{hour:18,minute:25});

test("default tail is identical to legacy stop, earlier stop accounts for uncharged material",()=>{
  const p=start();
  assert.deepEqual(chargeTail(sheet,p),end(5,6));
  assert.deepEqual(stopCharging(sheet,p),stopCharging(sheet,p,end(5,6)));
  const earlier=stopCharging(sheet,p,end(4,11));
  assert.equal(level(earlier),41);
  assert.equal(correctionLimit(sheet,earlier),20);
  assert.deepEqual([...furnaceLots(sheet,earlier)],[[2,10],[3,20],[4,11]]);
  const final=step(earlier,400);
  assert.deepEqual([final.start,final.remaining,planRemaining(sheet[3],final)],["4","1","10"]);
  const empty=step(final,500);
  assert.equal(empty.emptyAt,410);
  assert.equal(level(empty),0);
  assert.equal(step(empty,800).remaining,"0");
  const back=resumeCharging(sheet,empty,50,true,false,500);
  assert.equal(back.remaining,"9");
  assert.equal(level(step(back,559)),0);
  assert.equal(level(step(back,560)),1);
  assert.equal(step(back,560).remaining,"9");
});

test("ordinal inside the same LOT excludes previously extracted pieces and keeps plan intact",()=>{
  const p=start();
  for(const n of [0,9,10,21,NaN,2.5])assert.throws(()=>stopCharging(sheet,p,end(2,n)));
  const q=stopCharging(sheet,p,end(2,14));
  assert.equal(level(q),4);
  assert.equal(planRemaining(sheet[1],q),"10");
  assert.equal(step(q,30).remaining,"1");
  assert.equal(step(q,40).remaining,"0");
  assert.equal(resumeCharging(sheet,step(q,40),4,true,false,40).remaining,"6");
  const big=[{order:2,count:120}];
  const future=stopCharging(big,start(100),end(2,90));
  assert.equal(stopDistance(big,future,future.reservation),70);
  const stopped=followLots(big,future,16,160,true,n=>n*10);
  assert.deepEqual([stopped.remaining,stopped.stopAt,planRemaining(big[0],stopped)],["54",140,"84"]);
});

test("later LOT stops on the specified charge, excess background time can empty but cannot overshoot",()=>{
  const next=stopCharging(sheet,start(),end(6,14));
  for (const n of [0,1,27,28,29,31,70,83,84,85,300]) {
    const p=step(next,n*10);
    assert.equal(level(p),Math.min(56,Math.max(0,84-n)));
    assert.deepEqual(n<28?p.reservation:p.stop,end(6,14));
    assert.equal(!!p.arrived,n>=28);
    if(n>=28)assert.equal(p.stopAt,280);
    if(n>=84)assert.deepEqual([p.start,p.remaining,p.anchor,p.emptyAt],["6","0",null,840]);
  }
});

test("gap and zero rows, previous deletion renumber, stable identity, protected edits, cancel",()=>{
  const gap=sheet.filter(r=>r.order!==4);
  assert.throws(()=>stopCharging(gap,start(),end(6,1)),/누락/);
  const zero=sheet.map(r=>r.order===4?{...r,count:0}:r);
  assert.throws(()=>stopCharging(zero,start(),end(4,1)));
  assert.equal(stopDistance(zero,start(),end(6,14)),64);
  const p=stopCharging(sheet,start(),end(6,14));
  const {next}=editLots(sheet,p,{kind:"delete",ids:[1]},0);
  const q=remapPosition(sheet,next,p);
  assert.equal(stopDistance(next,q,q.reservation),84);
  assert.equal(followLots(next,q,84).start,"5");
  assert.equal(canUndo({kind:"move",first:6},q,next),true);
  assert.equal(canUndo({kind:"move",first:5},q,next),false);
  assert.throws(()=>editLots(sheet,p,{kind:"split",id:6,value:5},0),/예약/);
  assert.throws(()=>editLots(sheet,p,{kind:"move",ids:[7],slot:4},0),/예약/);
  const changed=stopCharging(sheet,p,end(5,7));
  assert.equal(step(changed,10).stop.through,7);
  assert.equal(level(step(cancelReservation(changed),500)),56);
});

test("project beyond target using partial pitch, inspection, changeover and last pitch",()=>{
  const p=start(),m=plan([run(30,3,2),run(20,6,1,1),run(10,80,0,1)],15);
  const f=stopForecast(m,15,p,60);
  assert.equal(f.finish,90+120+60+120+60+60+51*10);
  assert.equal(f.stopAt,90+120+60+20);
  assert.equal(stopForecast(m,15,p,3).finish,90);
  assert.equal(stopForecast({...m,quantity:1},15,p,100).finish,90+120+60+120+60+60+91*10);
  assert.equal(stopForecast({...m,quantity:null},15,p,100).finish,undefined);
});

test("repeated stops retain separate gaps, and normal advance agrees with a large background jump",()=>{
  const s=stopCharging(sheet,start());
  const a=resumeCharging(sheet,step(s,60),6,true,false,60);
  const b=stopCharging(sheet,step(a,80));
  const c=resumeCharging(sheet,step(b,100),10,true,false,100);
  assert.deepEqual(c.gaps,[{ahead:46,size:6},{ahead:48,size:2}]);
  for (const d of [49,91,94,95,96,97,98,99,100,103,110,121,140,205]) {
    const id=3+Math.floor((d-1)/20);
    const goal=end(id,(d-1)%20+1);
    const initial=stopCharging(sheet,c,goal);
    const expected=stopForecast(plan([run(10,400)],100),100,c,d);
    let q=initial;
    for(let t=101;t<=100+d*10+10;t++){
      q=step(q,t);
      if(t%10 && ![619,620,621,679,680,681].includes(t))continue;
      const jump=step(initial,t);
      const snapshot=x=>[x.start,x.remaining,x.stop,x.reservation,x.stopAt,x.emptyAt,level(x),x.gaps,x.credit];
      assert.deepEqual(snapshot(jump),snapshot(q),"distance "+d+" at "+t);
      if(q.stop)assert.equal(q.stopAt,expected.stopAt);
      assert.ok(level(q)>=0&&level(q)<=56);
    }
    assert.equal(q.emptyAt,expected.finish);
  }
});

test("replenishment alone reaches the boundary, pause freezes its partial minute",()=>{
  const p=resumeCharging(sheet,step(stopCharging(sheet,start()),60),6,true,false,60);
  const arrived=step(p,560);
  const next=stopCharging(sheet,arrived,end(7,17));
  assert.equal(stopDistance(sheet,next,next.reservation),51);
  const partial=followLots(sheet,next,56,590,true);
  assert.equal(partial.credit,30);
  const pause=followLots(sheet,partial,56,800,false);
  assert.equal(pause.credit,30);
  const done=followLots(sheet,pause,56,830,true);
  assert.equal(done.stopAt,830);
  assert.equal(level(done),51);
  assert.equal(level(followLots(sheet,done,56,2000)),51);
});
