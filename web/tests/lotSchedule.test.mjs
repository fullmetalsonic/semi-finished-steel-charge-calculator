import test from "node:test";
import assert from "node:assert/strict";
import {parseLots,allocateLots,sizeChanged,manualLot,deadlineStatus,localDay} from "../pc/lotSchedule.js";
import {editLots} from "../pc/lotProgress.js";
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

test("Q 추출온도 원문 보존, 순서별 분할 LOT, 인접 열과 H 무시",()=>{
  const wide=(base,temp)=>[base,"","","","","999",temp,"888"].join("\t");
  const header=wide(data.split("\r\n")[2],'"추출 \n 온도"');
  const lines=[row("SAME","A",10,99,2),row("SAME","B",20,88,1),row("SAME","A",5,70,3)];
  const raw=[header,...lines.map((r,i)=>wide(r,["1,210.0 ℃","1195",""][i]))].join("\r\n");
  const parsed=parseLots(raw);
  assert.deepEqual(parsed.map(r=>[r.order,r.temperature,r.count]),[[1,"1195",20],[2,"1,210.0 ℃",10],[3,undefined,5]]);
  const without=parseLots(raw.replace('"추출 \n 온도"',"추출온도예정"));
  assert.ok(without.every(r=>r.temperature===undefined));
  const quantities=rows=>allocateLots(rows,"1","6",12).rows.map(r=>[r.take,r.total,r.left]);
  assert.deepEqual(quantities(parsed),quantities(without));
  assert.deepEqual(quantities(parsed),[[6,6,0],[6,12,4],[0,12,5]]);
});
test("추출온도 헤더가 없거나 모호하거나 오류인 경우 수량만 사용",()=>{
 const header="Lot번호\t규격약호\t본수\t장입순서";
 const read=(names,values)=>parseLots(header+"\t"+names+"\nX\tA\t5\t1\t"+values)[0].temperature;
 assert.equal(read("추출온도\t추출 온도","1010\t1020"),undefined);
 assert.equal(read("예열온도\t온도","1010\t1020"),undefined);
 for(const v of ["#N/A","=1+1","온도"," "])assert.equal(read("추출온도",v),undefined);
 assert.equal(read("추출온도","1170.50°C"),"1170.50°C");
});

test("주문치수만 표시하고 생산치수나 인접 열을 대신 읽지 않는다",()=>{
  const read=(name,value)=>parseLots([
    ["번호",name,"Lot번호","규격약호","생산치수","생산 사이즈","본수","편성본수","장입순서"].join("\t"),
    ["9",value,"SPLIT","ABC","88","99","45","87","3"].join("\t")
  ].join("\r\n"))[0];
  for (const value of ["Ø 35.0","22.5","0012","120×130","16 mm"]) {
    const r=read('"주문 \n치수"',value);
    assert.equal(r.size,value);
    assert.equal(r.count,45);
  }
  for (const name of ["주문 치수","주문칫수",'"주문\n칫수"','"주문\r\n 칫수"']) {
    assert.equal(read(name,"Ø 35.0").size,"Ø 35.0");
  }
  for (const name of ["치수","생산치수","생산 사이즈","주문사이즈",""]) assert.equal(read(name,"45").size,undefined);
  for (const value of ["","#REF!","=5+5","<img>","1".repeat(25)]) assert.equal(read("주문치수",value).size,undefined);
});

test("두 주문치수 표기가 섞이거나 같은 열이 중복되면 선택하지 않는다",()=>{
  for(const [b,e] of [['"주문\n칫수"',"주문 치수"],["주문치수","주문칫수"],["주문칫수","주문 칫수"],["주문치수","주문 치수"]]){
    const rows=parseLots(data.replace("주문치수",b).replace("C성분",e));
    assert.ok(rows.every(r=>r.size===undefined));
    assert.deepEqual(rows.map(r=>r.count),[50,15,18,9]);
    assert.equal(allocateLots(rows,2,"4",11).stop.take,7);
  }
});

test("재질 헤더 호환 및 기존 엑셀 규격약호 열 우선",()=>{
  assert.deepEqual(parseLots(data.replace("규격약호","재질")),parseLots(data));
  assert.deepEqual(parseLots(data.replace("C성분","재질")),parseLots(data));
  assert.throws(()=>parseLots(data.replace("규격약호","재질").replace("C성분","재질")),/중복/);
});

test("주문치수는 연속된 두 행의 실제 치수가 다를 때만 강조하고 원문을 보존한다",()=>{
  const sizes=["22","22.00","Ø 22","22,50","22.5 mm","150×150","150 X 150.0","150x151","","33","33.0","35"];
  const sheet=parseLots(["Lot번호\t규격약호\t주문치수\t본수\t장입순서",
    ...sizes.map((size,i)=>["TEST","A",size,10,i+1].join("\t"))].join("\n"));
  const marked=sheet.filter((row,i)=>sizeChanged(sheet[i-1],row));
  assert.deepEqual(marked.map(row=>row.order),[4,6,8,12]);
  assert.deepEqual(sheet.map(row=>row.size??""),sizes);
  assert.equal(sizeChanged(sheet[0],sheet[3]),false);
  assert.deepEqual(allocateLots(sheet,"1","10",21).stop.order,3);
});

const dueSheet=(date,header='"생산\n기한일"',extra="기타")=>[
  "가상 장표","편성일시",
  ["번호","주문칫수","Lot번호","재질","","","본수","편성본수","장입순서",...Array(7).fill(""),"추출온도","","",header,extra],
  ["","25","ABC000","A","","",19,99,1,...Array(7).fill(""),980,"","2030-01-01",date,"2030-02-02"]
].map(r=>Array.isArray(r)?r.join("\t"):r).join("\r\n");

test("T열 생산기한일은 이름으로 읽고 추출 예정과 G열 본수는 그대로",()=>{
  for (const date of ["2028-02-29","20280229","2028/2/29","2028. 2. 29.","2028년 2월 29일"]) {
    const [r]=parseLots(dueSheet(date));
    assert.deepEqual([r.deadline.date,r.count,r.temperature,r.size],["2028-02-29",19,"980","25"]);
    assert.equal(allocateLots([r],"1","8",6).stop.left,2);
  }
  const [other]=parseLots("생산 기한 일\tlot번호\t재질\t본수\t장입순서\n2027-01-01\tBBX399\tB\t12\t1");
  assert.equal(other.deadline.date,"2027-01-01");
});
test("기한 열 누락·중복·빈 값은 추정하지 않으며 잘못된 날짜는 구분",()=>{
  for (const sheet of [dueSheet("20261223","납기일"),dueSheet("20261223","생산기한일","생산 기한일"),dueSheet(""),dueSheet("—")])
    assert.equal(parseLots(sheet)[0].deadline,undefined);
  for (const date of ["2027-02-29","2026/13/01","2026-04-31","12/1/26","230109","=NOW()","#REF!"])
    assert.equal(parseLots(dueSheet(date))[0].deadline,null);
});
test("D-day는 현지 달력 기준 자정·연말·윤일과 단계 경계를 지킨다",()=>{
  const day=(y,m,d,h=0,min=0)=>localDay(new Date(y,m-1,d,h,min).getTime()/1000);
  const due=parseLots(dueSheet("20270101"))[0].deadline.day;
  assert.equal(due-day(2026,12,31,23,59),1);
  assert.equal(due-day(2027,1,1),0);
  assert.equal(day(2028,3,1)-day(2028,2,28),2);
  assert.equal(day(2026,3,9)-day(2026,3,8),1);
  for (const [days,tone,label] of [[16,"normal","D-16"],[15,"near","D-15"],[8,"near","D-8"],[7,"soon","D-7"],[1,"soon","D-1"],[0,"today","D-Day"],[-1,"late","D+1"],[-30,"late","D+30"]])
    assert.deepEqual(deadlineStatus(days),{tone,label});
});
test("수동 입력·분할·이동해도 기한은 해당 LOT와 함께 이동",()=>{
  const fields={lot:"ZZZ888",spec:"B",count:"20",size:"",temperature:"",deadline:"2027-01-01"};
  assert.throws(()=>manualLot({...fields,deadline:"2027-02-29"}),/생산기한일/);
  const items=[...parseLots(dueSheet("20261223")),{...manualLot(fields),order:2},{...manualLot({...fields,deadline:""}),order:3}];
  const point={start:"1"};
  const split=editLots(items,point,{kind:"split",id:2,value:7},0).next;
  const moved=editLots(split,point,{kind:"move",ids:[3],slot:1},1).next;
  assert.deepEqual(moved.map(r=>[r.count,r.deadline?.date]),[[19,"2026-12-23"],[20,undefined],[7,"2027-01-01"],[13,"2027-01-01"]]);
});

test("결함 등급은 헤더로 인식하고 G열 본수와 추출온도를 그대로 유지한다",()=>{
  const sheet=(label,grade)=>'제목\r\n일시\r\nA\t주문치수\tLot번호\t규격약호\tX\tY\t본수\t편성본수\t장입순서\t'+label+'\t추출온도\r\n'+
    ['1','2등급','３ 등급','04','', '5','12','1/2'].map((v,i)=>row('ABC001','DEMO',20,99,i+1).replace(/\t\t$/, '\t'+(grade??v)+'\t980')).join('\r\n');
  const items=parseLots(sheet('"결함\n 등급"'));
  assert.deepEqual(items.map(r=>r.grade),['1','2','3','4',undefined,undefined,undefined,undefined]);
  assert.ok(items.every(r=>r.count===20 && r.temperature==='980'));
  for (const label of ['결함','품질등급','결함등급\t결함 등급']) {
    const without=parseLots(sheet(label,label.includes('\t')?'1\t2':'3'));
    assert.ok(without.every(r=>r.grade===undefined));
    const {order,through}=allocateLots(without,"1","10",25).stop;
    assert.deepEqual([order,through],[2,15]);
  }
  const split=editLots(items,{start:"1",remaining:"10"},{kind:"split",id:4,value:10},0);
  assert.deepEqual(split.next.slice(3,5).map(r=>r.grade),["4","4"]);
});
test("수동 생성 결함등급은 선택 사항",()=>{
  const fields={lot:"ABC001",spec:"DEMO",count:"10",temperature:"980",size:"22"};
  assert.equal(manualLot(fields).grade,undefined);
  for (const grade of ["1","2","3","4"]) assert.equal(manualLot({...fields,grade}).grade,grade);
  assert.throws(()=>manualLot({...fields,grade:"9"}),/결함등급/);
});
