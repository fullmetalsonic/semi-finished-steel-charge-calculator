import test from "node:test";
import assert from "node:assert/strict";
import {advance,forecast,run,restorePlan} from "../src/domain/timeline.js";
function sample(count, now) {
  const rows = count === 1 ? [run(90,80)] : count === 2
    ? [run(90,40), run(60,55,0,10)]
    : [run(90,40,5), run(60,20,0,10), run(75,10,10,5)];
  return { rows, at: now, auto: true };
}


const now=new Date(2026,11,15,16,25).getTime()/1000;
const initial=sample(3,now);
function plan(state,at=now){
  return forecast(advance(state,at),at,{hour:18,minute:25});
}
test("빈 잔량부터 보류하고 0본과 구별",()=>{
  const s=sample(3,now);
  s.rows[2].qty="";
  assert.equal(plan(s).quantity,85);
  assert.equal(plan(s).length,2);
  s.rows[1].qty="";
  assert.equal(plan(s).quantity,76);
  assert.equal(plan(s).length,1);
  s.rows[1].qty="20";
  s.rows[2].qty="0";
  assert.equal(plan(s).quantity,68);
  assert.equal(plan(s).delta,8);
});
test("백그라운드 경과, 점검과 교체, 마지막 완료",()=>{
  for(const [seconds,i,status] of [[0,0,"running"],[3600,0,"checking"],[3900,1,"changing"],[4500,1,"running"],[5700,2,"changing"],[6000,2,"running"],[6750,2,"checking"],[7350,2,"done"]]){
    const r=plan(initial,now+seconds);
    assert.equal(r.rows[i].mode,status);
    assert.equal(r.finish,now+7350);
    assert.equal(r.duration,7350-seconds);
  }
});
test("중간 정지해도 진행 중인 본의 45초 보존",()=>{
  const s=advance(initial,now+45);
  s.auto=false;
  const paused=advance(s,now+345);
  paused.auto=true;
  assert.equal(plan(paused,now+389).rows[0].qty,"40");
  assert.equal(plan(paused,now+390).rows[0].qty,"39");
  assert.equal(plan(paused,now+390).finish,now+7650);
});

test("기존 저장본의 정지된 시작 시각은 현재 시각으로, 완료 이력은 그대로",()=>{
  const stopped=advance(initial,now+4530);
  stopped.auto=false;
  const at=now+4830;
  const paused=plan(stopped,at);
  assert.equal(paused.rows[0].begin,now);
  assert.equal(paused.rows[0].finish,now+3900);
  assert.equal(paused.rows[1].begin,at);
  assert.equal(paused.rows[1].credit,30);
  assert.equal(paused.rows[2].begin,now+6300);
  assert.equal(paused.duration,2820);
  assert.equal(paused.finish,now+7650);
  const resumed=advance(stopped,at);
  resumed.auto=true;
  const next=plan(resumed,at+30);
  assert.equal(next.rows[1].begin,at);
  assert.equal(next.rows[1].qty,"19");
  assert.equal(next.finish,paused.finish);
  assert.equal(next.duration,paused.duration-30);
});

test("정지 중 잔량과 소요 시간은 그대로, 목표까지 필요 본수는 감소",()=>{
  const start={rows:[run(60,60)],at:now,auto:true};
  const stopped=advance(start,now+600);
  stopped.auto=false;
  for(const delta of [0,60,300]){
    const at=now+600+delta;
    const result=plan(stopped,at);
    assert.equal(result.rows[0].begin,at);
    assert.equal(result.rows[0].qty,"50");
    assert.equal(result.duration,3000);
    assert.equal(result.quantity,110-delta/60);
    assert.equal(result.finish,at+3000);
  }
});
