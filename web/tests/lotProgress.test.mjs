import test from "node:test";
import assert from "node:assert/strict";
import {advance,run,forecast} from "../src/domain/timeline.js";
import {allocateLots,extractionAt} from "../pc/lotSchedule.js";
import {completedPieces,manualPosition,followLots,visibleLots,remapPosition,rowId} from "../pc/lotProgress.js";

const rows=[5,3,0,8,4].map((count,i)=>({count,order:i+10,lot:i<2?"SPLIT":"DEMO"+i,spec:String(i)}));
const on=(remaining,anchor=0)=>({...manualPosition("10"),remaining:String(remaining),anchor,estimated:true});
const plan={at:0,auto:true,rows:[run(10,2,1),run(20,2,0,1),run(5,3)]};
test("only completed model pieces count, including partial pitches and both delays",()=>{
  for (const [t,n] of [[0,0],[9,0],[10,1],[20,2],[79,2],[100,2],[140,2],[159,2],[160,3],[180,4],[184,4],[185,5],[999,7]]) {
    assert.equal(completedPieces(plan,advance(plan,t)),n,"t="+t);
  }
  const pause={...advance(plan,15),auto:false};
  assert.equal(completedPieces(pause,advance(pause,500)),0);
  const resume={...advance(pause,500),auto:true};
  assert.equal(completedPieces(resume,advance(resume,504)),0);
  assert.equal(completedPieces(resume,advance(resume,505)),1);
});
test("manual edits are outside the advance interval",()=>{
  const edited={...advance(plan,15),rows:[run(12,45)]};
  assert.equal(completedPieces(edited,advance(edited,26)),0);
  assert.equal(completedPieces(edited,advance(edited,27)),1);
  const blank={at:0,auto:true,rows:[run(11,""),run(10,20)]};
  assert.equal(completedPieces(blank,advance(blank,900)),0);
});
test("off and corrections preserve their anchors; repeated model counts are idempotent",()=>{
  const off={...on(3),anchor:null};
  assert.equal(followLots(rows,off,40),off);
  const revised=followLots(rows,on(4,40),41);
  assert.equal(revised.remaining,"3");
  assert.equal(followLots(rows,revised,41),revised);
  assert.equal(followLots(rows,revised,42).remaining,"2");
});
test("exact rollover, zero rows, same LOT, different grades and multi-row catch-up",()=>{
  for(const [n,start,left] of [[0,"10","2"],[2,"11","3"],[5,"13","8"],[11,"13","2"],[13,"14","4"]]){
    const result=followLots(rows,on(2),n);
    assert.deepEqual([result.start,result.remaining],[start,left]);
  }
  assert.equal(followLots(rows,on(0),0).start,"11");
});
test("sequence gap and end stop exactly at zero, never carry a debt",()=>{
  for(const [sheet,reason] of [[rows.slice(0,1),/장표 끝/],[rows.filter(r=>r.order!==11),/11번 누락/]]){
    for(const n of [2,900]){
      const end=followLots(sheet,on(2),n);
      assert.deepEqual([end.start,end.remaining,end.anchor],["10","0",null]);
      assert.match(end.halt,reason);
      assert.equal(followLots(sheet,end,999),end);
    }
  }
});
test("absolute endpoint is stable within a row including after rollover",()=>{
  for(const [start,remaining,target] of [[10,3,5],[10,1,3],[11,3,2],[11,2,1]]){
    const {stop}=allocateLots(rows,start,remaining,target);
    assert.deepEqual([stop.order,stop.count,stop.through],[11,3,2]);
  }
});

test("LOT 시각은 마지막 추출까지, 이후 점검은 다음 본부터 반영",()=>{
  const at=Math.floor(new Date(2026,0,1,12).getTime()/1000);
  const target={hour:12,minute:5};
  const state={...plan,at};
  const stamps=[10,20,160,180,185,190,195];
  for (const elapsed of [0,9,10,15,20,60,80,100,139,140,159,160,180,182,185]){
    const now=at+elapsed;
    const f=forecast(advance(state,now),now,target);
    const future=stamps.filter(t=>t>elapsed);
    assert.deepEqual(future.map((_,i)=>extractionAt(f,now,i+1)-at),future);
    assert.equal(extractionAt(f,now,0),null);
    assert.equal(extractionAt(f,now,f.quantity+1),null);
  }
});

test("목표 전 일부만 추출, 미입력 차수, 0본과 잘못된 피치",()=>{
  const at=Math.floor(new Date(2026,0,1,12).getTime()/1000);
  const f=rows=>forecast(advance({at,auto:true,rows},at),at,{hour:12,minute:5});
  const partial=f([run(60,8,1),run(30,100,0,2)]);
  assert.equal(partial.quantity,4);
  assert.equal(extractionAt(partial,at,4),at+240);
  assert.equal(extractionAt(partial,at,5),null);
  const blank=f([run(40,""),run(12,"")]);
  assert.equal(extractionAt(blank,at,7),at+280);
  assert.equal(extractionAt(f([run("",12)]),at,1),null);
  assert.equal(extractionAt(f([run(40,0,1),run(15,5,0,1)]),at,1),at+135);
});

test("삭제한 행만 정리하고, 같은 LOT의 현재 줄과 기준 시점은 유지",()=>{
  const next=visibleLots(rows,[[10]]);
  const cursor=followLots(rows,on(1),2);
  assert.deepEqual(remapPosition(rows,next,cursor),{...cursor,start:"1"});
  const later=followLots(next,remapPosition(rows,next,cursor),5);
  assert.deepEqual([later.start,later.remaining,later.anchor],["3","7",5]);
  const restored=remapPosition(next,rows,later);
  assert.deepEqual(restored,{...later,start:"13"});
  assert.equal(followLots(rows,restored,6).remaining,"6");
  assert.throws(()=>remapPosition(rows,next,on(1)),/현재 LOT/);
  assert.deepEqual(visibleLots(rows,[]),rows);
});

test("비연속 선택, 여러 번 삭제와 복구, 실제 누락 및 중단 사유 보존",()=>{
  const original=[10,11,12,13,14,16].map(order=>({order,count:3}));
  const partial=visibleLots(original,[[10,12]]);
  assert.deepEqual(partial.map(r=>r.order),[1,2,3,5]);
  const trimmed=visibleLots(original,[[10,12],[11,13]]);
  assert.deepEqual(trimmed.map(rowId),[14,16]);
  assert.deepEqual(trimmed.map(r=>r.order),[1,3]);
  const stopped=followLots(original,{...on(1),start:"14"},2);
  const point=remapPosition(original,trimmed,stopped);
  assert.match(point.halt,/2번 누락/);
  assert.equal(point.anchor,null);
  assert.equal(followLots(trimmed,point,100),point);
  assert.match(remapPosition(trimmed,partial,point).halt,/4번 누락/);
  assert.equal(allocateLots(trimmed,"1","2",5).short,3);
  assert.deepEqual(original.map(r=>r.order),[10,11,12,13,14,16]);
});
