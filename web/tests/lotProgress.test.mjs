import test from "node:test";
import assert from "node:assert/strict";
import {advance,run,forecast} from "../src/domain/timeline.js";
import {allocateLots,extractionAt,temperatureChange} from "../pc/lotSchedule.js";
import {restoreLot,chooseLot,completedPieces,manualPosition,followLots,visibleLots,remapPosition,rowId,furnaceLots,editLots,canUndo,stopCharging,planRemaining,correctionLimit,resumeCharging,emptyStart,fillInitial} from "../pc/lotProgress.js";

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

test("로내 추정은 현재 잔량부터 최대 56본, 0본은 건너뛰고 누락 앞에서 중지",()=>{
  const data=[20,0,30,15,60].map((count,i)=>({order:10+i,count}));
  assert.deepEqual([...furnaceLots(data,on(20))],[[10,20],[12,30],[13,6]]);
  assert.deepEqual([...furnaceLots(data,on(0))],[[12,30],[13,15],[14,11]]);
  assert.deepEqual([...furnaceLots(data.slice(1),{...on(59),start:"14"})],[[14,56]]);
  assert.deepEqual([...furnaceLots(data.filter(r=>r.order!==12),on(6))],[[10,6]]);
  for (const point of [on(""),on(21),on("abc"),{...on(0),halt:"중단"}])
    assert.equal(furnaceLots(data,point).size,0);
});

test("분할 뒤 앞뒤 삽입·삭제·복원, 동일 LOT의 규격/치수/온도와 합계 보존",()=>{
  const before=rows.map(r=>({...r,lot:"TEST",size:"Ø 30",temperature:"1200"}));
  const point={...on(2),load:2}; // Only the current row is in the furnace.
  const split=editLots(before,point,{kind:"split",id:13,value:3},0);
  const part=split.next[4];
  assert.equal(part.count,5);
  assert.deepEqual(split.next.map(r=>r.count),[5,3,0,3,5,4]);
  const moved=editLots(split.next,point,{kind:"move",ids:[rowId(part)],slot:1},1);
  assert.deepEqual(moved.next.map(r=>r.count),[5,5,3,0,3,4]);
  const back=editLots(moved.next,point,{kind:"move",ids:[rowId(part)],slot:6},2);
  assert.deepEqual(back.next.map(r=>r.count),[5,3,0,3,4,5]);
  const again=editLots(back.next,point,{kind:"split",id:rowId(part),value:1},3);
  const final=again.next;
  assert.equal(new Set(final.map(rowId)).size,final.length);
  assert.equal(final.reduce((s,r)=>s+r.count,0),20);
  assert.ok(final.every(r=>r.size==="Ø 30" && r.temperature==="1200"));
  assert.deepEqual(final.map(r=>r.spec),["0","1","2","3","4","3","3"]);
  const inPart=followLots(final,point,12);
  assert.throws(()=>editLots(final,inPart,{kind:"delete",ids:[rowId(part)]},4),/이전 행/);
  const later=followLots(final,point,13);
  assert.deepEqual(later.finished??[],[]); // Less than 20 pieces after any previous row.
  const del=editLots(final,later,{kind:"delete",ids:[10,13,rowId(part)]},4);
  const remapped=remapPosition(final,del.next,later);
  assert.equal(remapped.remaining,later.remaining);
  assert.deepEqual(remapPosition(del.next,del.entry.before,remapped),later);
  assert.equal(canUndo(again.entry,later,final),false);
  assert.equal(canUndo(moved.entry,point,moved.next),true);
  assert.equal(canUndo(moved.entry,{...point,start:"11"},moved.next),false);
  assert.deepEqual(before.map(r=>r.count),[5,3,0,8,4]);
});

test("현재·이전 행, 잘못된 분할, 누락 구간 이동을 거부하고 분할 후에도 누락 유지",()=>{
  const sheet=rows.filter(r=>r.order!==12);
  const point={...on(1),load:1};
  for(const action of [
    {kind:"move",ids:[10],slot:1},{kind:"move",ids:[11],slot:0},{kind:"move",ids:[11],slot:3},
    {kind:"delete",ids:[11]},{kind:"split",id:10,value:1},
    ...[0,1.5,3,4,NaN].map(value=>({kind:"split",id:11,value}))
  ])assert.throws(()=>editLots(sheet,action.kind==="delete"?on(1):point,action,0));
  const {next}=editLots(sheet,point,{kind:"split",id:11,value:1},0);
  assert.deepEqual(next.map(r=>r.order),[10,11,12,14,15]);
  assert.equal(allocateLots(next,"10","1",9).short,5);
  assert.match(followLots(next,point,4).halt,/13번 누락/);
});

test("장입 중지 후 추출분만 감소, 끝 LOT의 일부에서 정지, 계획 기준은 별도 유지",()=>{
  const data=[20,20,20,20,20].map((count,i)=>({order:10+i,count}));
  const start=stopCharging(data,on(10,5));
  assert.deepEqual(start.stop,{id:13,through:6});
  assert.equal(correctionLimit(data,start),10);
  assert.equal(followLots(data,start,5),start);
  for (const used of [0,1,2,10,30,50,55,56,80]) {
    const pos=followLots(data,start,used+5);
    const inside=furnaceLots(data,pos);
    assert.equal([...inside.values()].reduce((s,v)=>s+v,0),Math.max(0,56-used));
    assert.equal(inside.has(14),false);
    if (used>=50) {
      assert.equal(pos.start,"13");
      assert.equal(pos.remaining,String(Math.max(0,56-used)));
      assert.equal(planRemaining(data[3],pos),String(14+Math.max(0,56-used)));
    }
    if (used>=56) assert.equal(pos.anchor,null);
  }
  assert.throws(()=>editLots(data,start,{kind:"move",ids:[14],slot:1},0),/중지/);
  assert.throws(()=>editLots(data,start,{kind:"split",id:12,value:2},0),/중지/);
});

test("장표 부족·누락·단일 대형 LOT에서 확인된 장입만 차감",()=>{
  const data=[{order:10,count:90},{order:12,count:20}];
  const stop=stopCharging(data,on(80));
  assert.equal(stop.remaining,"56");
  assert.equal(stop.stop.through,66);
  assert.equal(planRemaining(data[0],followLots(data,stop,3)),"77");
  const short=stopCharging(data,on(3));
  assert.equal(short.stop.through,90);
  assert.equal(followLots(data,short,4).remaining,"0");
  assert.equal(furnaceLots(data,followLots(data,short,4)).size,0);
});

test("50본 재개 후 1:1 유지, 공로 도착 시점 기준 60초마다 1본, 수동 리셋",()=>{
  const sheet=Array.from({length:20},(_,i)=>({order:i+10,count:20}));
  const hold=followLots(sheet,stopCharging(sheet,on(20)),6);
  const resumed=resumeCharging(sheet,hold,6,true,false,60);
  const sample=(done,time)=>followLots(sheet,resumed,done,time,true,n=>60+n*10);
  for (const [sec,load] of [[550,50],[560,50],[619,50],[620,51],[680,52],[919,55],[920,56],[1200,56]]) {
    const actual=sample(Math.floor(sec/10),sec);
    assert.equal(actual.load??56,load);
    assert.equal([...furnaceLots(sheet,actual).values()].reduce((a,b)=>a+b,0),load);
  }
  const partial=sample(62,625);
  const reset=resumeCharging(sheet,partial,62,true,true,625);
  assert.equal(reset.gaps,undefined);
  assert.equal(reset.start,partial.start);
  assert.equal(reset.remaining,partial.remaining);
});

test("두 공로가 연달아 도착해도 같은 1분을 중복 사용하지 않음",()=>{
  const sheet=Array.from({length:20},(_,i)=>({order:i+10,count:20}));
  const first=resumeCharging(sheet,followLots(sheet,stopCharging(sheet,on(20)),6),6,true,false,60);
  const stop=stopCharging(sheet,followLots(sheet,first,8,80));
  const second=resumeCharging(sheet,followLots(sheet,stop,10,100),10,true,false,100);
  assert.deepEqual(second.gaps,[{ahead:46,size:6},{ahead:48,size:2}]);
  const step=(sec)=>followLots(sheet,second,Math.floor(sec/10),sec,true,n=>100+n*10);
  for (const [t,n] of [[560,48],[619,48],[620,49],[920,54],[979,54],[980,55],[1040,56]]) {
    assert.equal(step(t).load??56,n);
  }
  let point=second;
  for(let t=101;t<=1040;t++) {
    point=followLots(sheet,point,Math.floor(t/10),t);
    assert.equal(point.load??56,step(t).load??56);
  }
});

test("빈 로에서 보충 전에 지난 추출분을 차감하지 않음",()=>{
  const sheet=Array.from({length:20},(_,i)=>({order:i+10,count:20}));
  const empty=followLots(sheet,stopCharging(sheet,on(20)),56);
  const resumed=resumeCharging(sheet,empty,56,true,false,560);
  const next=followLots(sheet,resumed,62,620,true,n=>560+n*10);
  assert.equal(next.load,1);
  assert.equal(next.remaining,"4");
  assert.equal(followLots(sheet,next,63,630).remaining,"3");
});

test("빈 로는 첫 유효 행부터 60초마다 한 본, 정지 시간 제외 후 만로에서 재기준화",()=>{
  const data=[0,12,14,40,30].map((count,i)=>({order:5+i,count}));
  const begin=emptyStart(data,100);
  assert.equal(begin.start,"6");
  const tick=(t,point=begin,enabled=true,full=false)=>fillInitial(point,t,enabled,at=>Math.floor(at/10),full);
  assert.equal(furnaceLots(data,begin).size,0);
  assert.equal(tick(159).load,0);
  assert.equal(tick(160).load,1);
  assert.deepEqual([...furnaceLots(data,tick(1900))],[[6,12],[7,14],[8,4]]);
  const timed=tick(1909);
  const held={...timed,initial:{...timed.initial,paused:true}};
  assert.equal(tick(2070,held),held);
  const resume={...held,initial:{...held.initial,paused:false,at:2070}};
  assert.equal(tick(2120,resume).load,30);
  assert.equal(tick(2121,resume).load,31);
  assert.equal(tick(3460).anchor,346);
  assert.equal(tick(4000).anchor,346);
  assert.equal(tick(4000,begin,false).anchor,null);
  const full=tick(500,begin,true,true);
  assert.equal(full.anchor,50);
  assert.equal(full.remaining,"12");
  assert.equal(followLots(data,full,51).remaining,"11");
  assert.equal(begin.initial.at,100);
});
test("장표 끝·순번 누락과 전량 0본은 빈 로 장입 한계로 처리",()=>{
  const data=[{order:4,count:5},{order:6,count:80}];
  const p=fillInitial(emptyStart(data,0),3600,true,()=>123);
  assert.equal(p.load,5);
  assert.equal(p.initial.paused,true);
  assert.equal(p.anchor,null);
  assert.deepEqual([...furnaceLots(data,p)],[[4,5]]);
  assert.equal(emptyStart([{order:1,count:0}],0),null);
  assert.equal(emptyStart([{order:1,count:0},{order:3,count:12}],0),null);
});

const form={lot:"DEMO",spec:"A",count:"5",temperature:"1,180 ℃",size:"Ø 22"};
test("수동 생성 · 첫 행, 중간, 맨 끝, 고유 행 ID, 롤오버, 취소",()=>{
  const blank=manualPosition();
  const add=(data,point,slot,n)=>editLots(data,point,{kind:"add",slot,value:form},n);
  const first=add([],blank,0,0);
  assert.equal(first.next[0].order,1);
  assert.ok(canUndo(first.entry,blank,first.next));
  const second=add(first.next,blank,1,1);
  const active={...on(2,4),start:"1",load:2};
  const third=add(second.next,active,1,2);
  assert.deepEqual(third.next.map(rowId),[-1,-3,-2]);
  assert.deepEqual(third.next.map(r=>r.order),[1,2,3]);
  assert.equal(third.next[1].temperature,form.temperature);
  assert.equal(third.next[1].size,form.size);
  assert.deepEqual(remapPosition(second.next,third.next,active),active);
  assert.equal(allocateLots(third.next,"1","2",10).stop.through,3);
  const later=followLots(third.next,active,7);
  assert.deepEqual([later.start,later.remaining],["2","4"]);
  assert.equal(canUndo(third.entry,later,third.next),false);
  assert.throws(()=>add(third.next,later,1,3),/현재 LOT/);
  const end=followLots(first.next,active,6);
  assert.match(remapPosition(first.next,second.next,end).halt,/장표 변경/);
});
test("수동 입력 오류 및 초기 장입, 중지 시 고정된 구간 보호",()=>{
  const add=(value,point={...on(2),load:2},slot=1)=>editLots(rows,point,{kind:"add",slot,value:{...form,...value}},0);
  for(const bad of [{count:"0"},{count:"2.3"},{count:"9007199254740991"},{spec:" "},{lot:"#REF!"},{size:"text"},{temperature:"?"}])
    assert.throws(()=>add(bad));
  assert.throws(()=>add({},emptyStart(rows,0)),/초기/);
  assert.throws(()=>add({},stopCharging(rows,on(2))),/중지/);
  assert.throws(()=>add({},on(1),rows.length+1));
  const optional=add({temperature:"",size:""}).next[1];
  assert.equal(optional.temperature,undefined);
  assert.equal(optional.size,undefined);
});
test("다중 이동은 체크 순서 무관, 앞뒤 끼워넣기·합계·보호·취소",()=>{
  const point={...on(2,7),load:2};
  const move=(ids,slot,data=rows)=>editLots(data,point,{kind:"move",ids,slot},0);
  const front=move([14,12],1);
  assert.deepEqual(front.next.map(rowId),[10,12,14,11,13]);
  assert.deepEqual(front.next.map(r=>r.order),rows.map(r=>r.order));
  assert.deepEqual(front.entry.before,rows);
  assert.deepEqual(remapPosition(rows,front.next,point),point);
  assert.deepEqual(move([13,11],5).next.map(rowId),[10,12,14,11,13]);
  assert.deepEqual(move([14,11],3).next.map(rowId),[10,12,11,14,13]);
  assert.equal(front.next.reduce((s,r)=>s+r.count,0),20);
  for(const ids of [[10,12],[12,999],[]]) assert.throws(()=>move(ids,1));
  assert.throws(()=>move([12,13],2),/같은 위치/);
  assert.throws(()=>move([14,11],3,rows.filter(r=>r.order!==12)),/누락/);
  assert.throws(()=>editLots(rows,followLots(rows,point,9),{kind:"move",ids:[11,14],slot:4},0));
});
test("열별 온도 비교는 같은 값·빈칸·누락 순번 제외, 순서 변경 시 재판정",()=>{
  const data=["1,180.0 ℃","1180","1210 °C","1210","1190",undefined,"1100"].map((temperature,i)=>({order:i+1,temperature,count:1}));
  const flags=rr=>rr.map((r,i)=>temperatureChange(rr[i-1],r));
  assert.deepEqual(flags(data),["","","↑","","↓","",""]);
  assert.equal(temperatureChange(data[0],data[2]),"");
  const moved=editLots(data,manualPosition("1"),{kind:"move",ids:[3,4],slot:5},0);
  assert.deepEqual(flags(moved.next),["","","↑","↑","","",""]);
});

const sheetOf=(...counts)=>counts.map((count,i)=>({order:10+i,count,lot:"SAME",spec:"TEST"}));
const atRow=(order,left,anchor=0)=>({...on(left,anchor),start:String(order)});
test("최초 확정 시 직전 LOT의 마지막 본 이후 19 / 20 / 21본, 큰 LOT 전체 보존",()=>{
  const sheet=sheetOf(7,200,50,60);
  const waiting=manualPosition("12");
  assert.equal(followLots(sheet,waiting,100),waiting);
  for(const [left,expected] of [[50,[10]],[31,[10]],[30,[10,11]],[29,[10,11]]]){
    const point=followLots(sheet,atRow(12,left,123),123);
    assert.deepEqual(point.finished,expected);
    assert.equal(point.remaining,String(left));
    assert.equal(followLots(sheet,point,123),point);
    assert.equal([...furnaceLots(sheet,point).values()].reduce((a,b)=>a+b,0),56);
  }
  const twenty=followLots(sheet,atRow(12,31),1);
  assert.deepEqual(twenty.finished,[10,11]);
  const revised=followLots(sheet,{...twenty,remaining:"31",anchor:5},5);
  assert.deepEqual(revised.finished,[10]);
  assert.deepEqual(followLots(sheet,revised,6).finished,[10,11]);
});
test("same LOT split, 0 count, small rows, timed rollover and jump all use the end of each row",()=>{
  const sheet=sheetOf(60,8,0,7,5,40);
  const start=on(1);
  for (const [done,ids] of [[1,[]],[20,[]],[21,[10]],[28,[10]],[29,[10,11]],[35,[10,11]],[36,[10,11,13]],[41,[10,11,13,14]]]) {
    const jumped=followLots(sheet,start,done);
    assert.deepEqual(jumped.finished??[],ids);
    let step=start;
    for(let i=1;i<=done;i++) step=followLots(sheet,step,i);
    assert.deepEqual(step,jumped);
    assert.deepEqual(followLots(sheet,atRow(jumped.start,jumped.remaining,900),900).finished??[],ids);
  }
});
test("restore one per click and wait for a fresh count without retroactive extraction",()=>{
  const sheet=sheetOf(25,30,50);
  const b=followLots(sheet,atRow(12,30),0);
  assert.deepEqual(b.finished,[10,11]);
  const c=restoreLot(sheet,b);
  assert.deepEqual([c.start,c.remaining,c.anchor,c.finished],["11","",null,[10]]);
  assert.equal(followLots(sheet,c,450),c);
  const d=restoreLot(sheet,c);
  assert.deepEqual([d.start,d.finished],["10",[]]);
  assert.equal(restoreLot(sheet,d),d);
  assert.deepEqual(b.finished,[10,11]);
  const corrected=followLots(sheet,{...c,remaining:"30",anchor:450},451);
  assert.equal(corrected.remaining,"29");
  assert.deepEqual(corrected.finished,[]);
  assert.deepEqual(followLots(sheet,corrected,470).finished,[10]);
  assert.deepEqual(chooseLot(sheet,b,"10").finished,[]);
});
test("gap and end retain the last row, never count surplus time or invent missing pieces",()=>{
  for(const data of [sheetOf(10,20),[...sheetOf(10,20),{order:13,count:90}]]){
    const end=followLots(data,on(1),999);
    assert.ok(end.halt);
    assert.deepEqual([end.start,end.remaining,end.finished],["11","0",[10]]);
    assert.deepEqual(restoreLot(data,end),{...manualPosition("10"),finished:[]});
    assert.equal(followLots(data,end,1000),end);
  }
  const sheet=[...sheetOf(20,45),{order:14,count:30}];
  assert.deepEqual(followLots(sheet,atRow(14,11),0).finished??[],[]);
  const off={...atRow(14,1),anchor:null};
  assert.equal(followLots(sheet,off,800),off);
  assert.equal(restoreLot(sheet,off),off);
});
test("a partial stop stays visible, restoring before the stop preserves the charged boundary",()=>{
  const sheet=[{order:1,count:30},{order:2,count:60},{order:3,count:50}];
  const stopped=stopCharging(sheet,{...on(30),start:"1"});
  assert.deepEqual(followLots(sheet,stopped,49).finished??[],[]);
  assert.deepEqual(followLots(sheet,stopped,50).finished,[1]);
  const empty=followLots(sheet,stopped,56);
  assert.deepEqual([empty.start,empty.remaining,empty.finished],["2","0",[1]]);
  assert.equal(planRemaining(sheet[1],empty),"34");
  const prior=restoreLot(sheet,empty);
  assert.deepEqual(prior.stop,{id:2,through:26});
  assert.equal(correctionLimit(sheet,prior),30);
  assert.deepEqual([...furnaceLots(sheet,{...prior,remaining:"1"})],[[1,1],[2,26]]);
  const resumed=resumeCharging(sheet,empty,100,true,false,500);
  assert.equal(resumed.remaining,"34");
  assert.deepEqual(resumed.finished,[1]);
  const gapRestore=restoreLot(sheet,resumed);
  assert.deepEqual(gapRestore.gaps,resumed.gaps);
  assert.equal(gapRestore.load,resumed.load);
});
test("full stop, reset and resumption cannot archive an ID twice",()=>{
  const sheet=[{order:1,count:56},{order:2,count:60}];
  const done=followLots(sheet,stopCharging(sheet,{...on(56),start:"1"}),56);
  assert.deepEqual(done.finished??[],[]);
  const next=resumeCharging(sheet,done,60,true,true,500);
  assert.deepEqual([next.start,next.finished??[]],["2",[]]);
  assert.deepEqual(followLots(sheet,next,79).finished??[],[]);
  assert.deepEqual(followLots(sheet,next,80).finished,[1]);
  assert.equal(restoreLot(sheet,done),done);
});
test("split and renumber preserve archived identity without allowing a hidden delete",()=>{
  const {next}=editLots(sheetOf(5,3,0,30,4),{...on(1),load:1},{kind:"split",id:11,value:2},0);
  const p=followLots(next,on(1),24);
  assert.deepEqual(p.finished,[10,11,-1]);
  assert.throws(()=>editLots(next,p,{kind:"delete",ids:[-1]},1));
  const revised=visibleLots(next,[[12]]);
  const restored=restoreLot(revised,remapPosition(next,revised,p));
  assert.equal(rowId(revised.find(r=>String(r.order)===restored.start)),-1);
  assert.deepEqual(restored.finished,[10,11]);
});

test("every visible cut matches a forward sum, independent of LOT number or a corrected baseline",()=>{
  const sheet=sheetOf(4,80,1,1,9,0,8,3,50,11,38,20,10);
  let checks=0;
  for(let i=0;i<sheet.length;i++) for(let left=0;left<=sheet[i].count;left++){
    const point=followLots(sheet,atRow(sheet[i].order,left,200),200);
    const expected=sheet.slice(0,i).filter((r,j)=>r.count>0 &&
      sheet.slice(j+1,i+1).reduce((n,row)=>n+row.count,0)-left>=20);
    assert.deepEqual(point.finished??[],expected.map(rowId));
    checks++;
  }
  assert.ok(checks>240);
});

test("로내 LOT 이동·삽입 차단, 부분 장입 수량 보존 및 장입 진행 후 취소 차단",()=>{
  const data=sheetOf(20,20,20,20,20,20);
  const p=on(10);
  assert.deepEqual([...furnaceLots(data,p)],[[10,10],[11,20],[12,20],[13,6]]);
  for (const action of [{kind:"move",slot:6,ids:[13]},{kind:"move",slot:2,ids:[14]},
    {kind:"add",slot:3,value:form},{kind:"split",id:13,value:5},{kind:"split",id:11,value:10}])
    assert.throws(()=>editLots(data,p,action,0),/로내/);
  for (const action of [{kind:"split",id:13,value:6},{kind:"add",slot:4,value:form},{kind:"move",slot:4,ids:[15]}]){
    const {next,entry}=editLots(data,p,action,0);
    assert.deepEqual(furnaceLots(next,p),furnaceLots(data,p));
    assert.ok(canUndo(entry,p,next));
    assert.equal(canUndo(entry,followLots(next,p,15),next),false);
  }
});
