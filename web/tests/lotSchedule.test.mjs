import test from "node:test";
import assert from "node:assert/strict";
import {parseLots,allocateLots} from "../pc/lotSchedule.js";
const row=(lot,spec,g,h,n)=>["","30",lot,spec,"x","y",g,h,n,"",""].join("\t");
const data=["장입 Schedule",'"최종\n편성일시"',["번호","주문치수","Lot번호","규격약호","C성분","Mn성분","본수","편성본수",'"장입\n순서"',"모델","저장위치"].join("\t"),row("PRE","ABC",50,1,1),row("0012","ABC",15,10,2),row("0012","ABC",18,5,3),row("123","XYZ",9,9,4),"합계\t\t\t\t\t\t92"].join("\r\n");
test("full Excel paste detects header, keeps LOT as text and uses G",()=>{const r=parseLots(data);assert.equal(r[1].lot,"0012");assert.equal(r[2].count,18);assert.equal(r.length,4);});
test("middle row uses entered remainder and reports partial final lot",()=>{const q=allocateLots(parseLots(data),"2","4",11);assert.equal(q.stop.order,3);assert.equal(q.stop.take,7);assert.equal(q.stop.left,11);assert.equal(q.rows[0].take,0);});
test("base lot can itself be final",()=>{const q=allocateLots(parseLots(data),"2","12",7);assert.equal(q.stop.order,2);assert.equal(q.stop.left,5);});
test("규격이 두 번 바뀌어도 G 본수로 누적하고 마지막 LOT의 일부만 사용",()=>{
  const rows=parseLots(data.replace(row("0012","ABC",18,5,3),row("0012","Q",18,5,3)));
  const q=allocateLots(rows,2,4,25);
  assert.deepEqual(q.rows.map(r=>r.take),[0,4,18,3]);
  assert.equal(q.stop.order,4);
  assert.equal(q.stop.left,6);
  assert.equal(q.limit,null);
  assert.equal(q.short,0);
});
test("missing sequence, zero target, insufficient count",()=>{const r=parseLots(data);assert.equal(allocateLots(r.filter(x=>x.order!==3),"2","2",8).limit.reason,"장입순서 누락");assert.equal(allocateLots(r,"2","2",0).stop,null);assert.equal(allocateLots(r,"2","2",40).short,11);});
test("reject bad counts and duplicate sequence; require input",()=>{assert.throws(()=>parseLots(data+"\n"+row("Z","Z",3,3,3)),/중복/);assert.throws(()=>parseLots(data+"\n"+row("Z","Z","7.5",3,5)),/확인/);assert.equal(allocateLots(parseLots(data),"2","",12),null);assert.ok(allocateLots(parseLots(data),"2","16",12).error);});


test("24열, 상단 두 행, 줄바꿈 헤더, 숫자 서식, 역순 장표의 가상 자료",()=>{
  const wide=c=>[...c,...Array(24-c.length).fill("")].join("\t");
  const head=wide(["번호","주문치수","Lot번호","규격약호","항목1","항목2","본수","편성본수",'"장입\n순서"']);
  const rows=parseLots(["가상 장표","가상 편성일시",head,wide(["","","X","B","","","1,000","8",8]),wide(["","","X","B","","","0","90",7])].join("\r\n"));
  assert.deepEqual(rows,[{order:7,lot:"X",spec:"B",count:0},{order:8,lot:"X",spec:"B",count:1000}]);
  const q=allocateLots(rows,7,0,1000);
  assert.equal(q.stop.order,8);
  assert.equal(q.stop.left,0);
  assert.equal(q.short,0);
});
test("합계 불일치, 헤더 중복, G/H 뒤바뀜, 빈 셀 및 엑셀 오류 차단",()=>{
  for (const value of [data.replace("92","90"),data.replace("편성본수","본수"),data.replace("본수\t편성본수","편성본수\t본수"),
    data.replace("PRE",""),data.replace("PRE","#N/A"),data.replace("PRE\tABC","PRE\t"),data.replace("50\t1\t1","50\t1\t"),
    data.replace("50\t1\t1","\t1\t1"),data.replace("50\t1\t1","-1\t1\t1"),data.replace("50\t1\t1","1,2\t1\t1"),data+'"']) assert.throws(()=>parseLots(value));
});
test("0본, 0 필요, 규격 직전 충족, 규격과 무관하게 누락 앞 정지",()=>{
  const rows=parseLots(data);
  assert.equal(allocateLots(rows,2,0,0).total,0);
  assert.equal(allocateLots(rows,2,0,18).stop.order,3);
  assert.equal(allocateLots(rows,2,0,18).limit,null);
  assert.equal(allocateLots(rows,2,0,19).short,0);
  assert.equal(allocateLots(rows,2,0,19).stop.take,1);
  assert.equal(allocateLots(rows,2,"-1",5).error.length>0,true);
  assert.equal(allocateLots(rows,2,"1.2",5).error.length>0,true);
  assert.equal(allocateLots(rows,2,4,null),null);
  assert.equal(allocateLots(rows,2,4,3.1),null);
  assert.equal(allocateLots(rows.filter(r=>r.order!==3),2,0,2).limit.reason,"장입순서 누락");
});
test("구간별 불변식 및 비변경, 각 줄의 잔여·누계·부족 검산",()=>{
  const rows=parseLots(data);
  const copy=structuredClone(rows);
  for(const plan of [rows,rows.map(r=>({...r,spec:"ABC"}))]) for(let n=0;n<=15;n++) for(let goal=0;goal<55;goal++){
    const q=allocateLots(plan,2,n,goal);
    const expected=Math.min(goal,n+18+9);
    assert.equal(q.total,expected);
    assert.equal(q.short,goal-expected);
    let sum=0;
    for(const r of q.rows){
      sum+=r.take;
      assert.equal(r.total,sum);
      assert.equal(r.left+r.take,r.available);
      assert.ok(r.left>=0 && r.take>=0);
    }
    assert.equal(sum,q.total);
    assert.equal(q.stop?.order,expected===0?undefined:expected<=n?2:expected<=n+18?3:4);
  }
  assert.deepEqual(rows,copy);
});
