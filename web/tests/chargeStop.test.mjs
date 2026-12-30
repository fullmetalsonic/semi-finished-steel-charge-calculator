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

// Cancelled work orders are removed by stable row identity, not by LOT text.
const remove=(data,p,ids,cancelStop=false)=>{
  const edit=editLots(data,p,{kind:"delete",ids,future:true,cancelStop},0);
  return {...edit,point:remapPosition(data,edit.next,p)};
};
test("only entirely uncharged future rows may be deleted, including non-adjacent rows",()=>{
  const p=start();
  for (const ids of [[2],[3],[5],[6,5],[1,6],[1],[999],[]]) assert.throws(()=>remove(sheet,p,ids));
  for (const remaining of ["","x","21"]) assert.throws(()=>remove(sheet,{...p,remaining},[8]));
  const {next,point,entry}=remove(sheet,p,[6,8,10]);
  assert.deepEqual(point,p);
  assert.deepEqual(next.slice(4,8).map(r=>[r.order,r.sourceOrder]),[[5,5],[6,7],[7,9],[8,11]]);
  assert.deepEqual(furnaceLots(next,point),furnaceLots(sheet,p));
  assert.equal(canUndo(entry,point,next),true);
  const rollover=followLots(next,point,70);
  assert.deepEqual([rollover.start,rollover.remaining,rollover.anchor],["6","20",70]);
  assert.equal(canUndo(entry,rollover,next),false);
  assert.throws(()=>remove(sheet,step(p,150),[6]),/로내/);
  assert.throws(()=>remove(sheet,step(p,910),[6]));
});

test("deleting before a reservation keeps its LOT and ordinal, reforecasts and undoes without rewinding",()=>{
  const p={...stopCharging(sheet,start(),end(9,14)),comparison:{target:1000,delta:44}};
  const {next,point,entry}=remove(sheet,p,[6,8]);
  assert.deepEqual(point.reservation,end(9,14));
  assert.equal(point.comparison.delta,4);
  assert.equal(stopDistance(next,point,point.reservation),104);
  const m=plan([run(10,200)]);
  assert.equal(stopForecast(m,0,point,104).stopAt,480);
  const progressed=followLots(next,point,14,140,true,n=>10*n);
  assert.ok(canUndo(entry,progressed,next));
  const restored=remapPosition(next,entry.before,progressed);
  assert.deepEqual(restored,step(p,140));
  assert.equal(canUndo(entry,followLots(next,point,15),next),false);
  for (const n of [47,48,49,104,145]) {
    const q=followLots(next,point,n,n*10,true,k=>k*10);
    assert.deepEqual(q.reservation??q.stop,end(9,14));
    assert.equal(q.stopAt,n>=48?480:undefined);
    assert.equal(level(q,next),Math.min(56,Math.max(104-n,0)));
    if(n>=104) assert.equal(q.emptyAt,1040);
  }
  assert.deepEqual(remove(sheet,p,[10,11]).point,p);
});

test("cancelling the reserved LOT is explicit and undo cannot rearm it or bypass a reached stop",()=>{
  const p={...stopCharging(sheet,start(),end(7,12)),comparison:{target:300,delta:1}};
  assert.throws(()=>remove(sheet,p,[7]),/예약/);
  const {next,point,entry}=remove(sheet,p,[6,7],true);
  assert.deepEqual(point,start());
  assert.deepEqual(remapPosition(next,entry.before,point),start());
  assert.equal(level(followLots(next,point,100),next),56);
  assert.throws(()=>remove(sheet,step(p,360),[7],true),/로내/);
  const hit=step(p,360);
  assert.deepEqual(remove(sheet,hit,[8]).point,hit);
});

test("a stopped furnace and a moving gap keep load, fill credit and arrival across a deletion",()=>{
  const stopped=step(stopCharging(sheet,start()),60);
  const revised=remove(sheet,stopped,[6,8]);
  assert.equal(level(revised.point,revised.next),50);
  assert.deepEqual(revised.point.stop,stopped.stop);
  const gap=resumeCharging(sheet,stopped,6,true,false,60);
  const p=stopCharging(sheet,gap,end(10,7));
  const {point,next}=remove(sheet,p,[6,8]);
  assert.deepEqual(point.gaps,gap.gaps);
  const advanceTo=t=>followLots(next,point,t/10,t,true,n=>(6+n)*10);
  assert.equal(level(advanceTo(610),next),50);
  assert.equal(advanceTo(610).credit,50);
  assert.equal(level(advanceTo(620),next),51);
  const hit=advanceTo(660);
  assert.equal(hit.stopAt,660);
  assert.deepEqual(hit.stop,end(10,7));
  assert.equal(level(hit,next),51);
  assert.equal(level(advanceTo(1170),next),0);
  const paused={...point,anchor:null};
  assert.deepEqual(followLots(next,paused,99,990),paused);
});

test("duplicate LOTs, split IDs, missing numbers and non-one starting order survive future deletion",()=>{
  const data=sheet.slice(0,10).map((r,i)=>({...r,lot:"SAME",order:10+i+Number(i>7)}));
  const p={...start(),start:"11"};
  const split=editLots(data,p,{kind:"split",id:15,value:5},0).next;
  const {next,point}=remove(split,p,[-1,16]);
  assert.deepEqual(next.map(r=>r.order),[10,11,12,13,14,15,16,18,19]);
  assert.equal(next[5].count,5);
  assert.deepEqual(point,p);
  assert.match(followLots(next,point,95).halt,/17번 누락/);
  const short=remove(sheet,p,[...sheet.slice(14).map(r=>r.order)]);
  assert.match(followLots(short.next,short.point,70).halt,/장표 끝/);
});
