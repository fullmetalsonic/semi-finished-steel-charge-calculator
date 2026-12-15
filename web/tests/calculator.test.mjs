import test from "node:test";
import assert from "node:assert/strict";
import { calculatePlan, varianceTone, calculateRemaining, calculateRequired, normalizeAlarmThreshold } from "../src/domain/calculator.js";
import { createAlarmAlert, getAlarmCycleId } from "../src/domain/alarm.js";

const now = new Date("2026-08-22T07:54:00+09:00");

test("잔량으로 종료 예정 시각을 계산한다", () => {
  const result = calculateRemaining({ quantity: 120, pitchSeconds: 88, checkMinutes: 0, now });
  assert.equal(result.hours, 2);
  assert.equal(result.minutes, 56);
  assert.equal(result.endAt.toISOString(), "2026-08-22T01:50:00.000Z");
});

test("18:25 종료 기준 필요 소재 수와 톤수를 계산한다", () => {
  const result = calculateRequired({ targetHour: 18, targetMinute: 25, pitchSeconds: 88, checkMinutes: 0, now });
  assert.equal(result.quantity, 430);
  assert.equal(result.tons, 774);
});

test("현재 시각보다 이른 목표 시각은 다음 날로 처리한다", () => {
  const result = calculateRequired({ targetHour: 6, targetMinute: 25, pitchSeconds: 88, checkMinutes: 0, now });
  assert.equal(result.targetAt.toISOString(), "2026-08-22T21:25:00.000Z");
  assert.ok(result.quantity > 0);
});

test("알림 기준 본수는 양의 정수로 정규화한다", () => {
  assert.equal(normalizeAlarmThreshold("80.9"), 80);
  assert.equal(normalizeAlarmThreshold("0"), 100);
  assert.equal(normalizeAlarmThreshold("입력 오류"), 100);
  assert.equal(normalizeAlarmThreshold("2000000"), 1_000_000);
});

test("알림은 기준 이하에서 즉시 한 번만 만들고 목표 시각별로 구분한다", () => {
  const required = {
    quantity: 98,
    targetAt: new Date("2026-08-22T18:25:00+09:00"),
  };
  const cycleId = getAlarmCycleId(required.targetAt);

  const alert = createAlarmAlert({ alarmOn: true, threshold: 100, required, acknowledgedCycleId: null });
  assert.deepEqual(alert, { cycleId, quantity: 98, threshold: 100, targetAt: required.targetAt });
  assert.equal(createAlarmAlert({ alarmOn: true, threshold: 100, required, acknowledgedCycleId: cycleId }), null);
  assert.equal(createAlarmAlert({ alarmOn: false, threshold: 100, required, acknowledgedCycleId: null }), null);
  assert.equal(createAlarmAlert({ alarmOn: true, threshold: 100, required: { ...required, quantity: 101 }, acknowledgedCycleId: null }), null);
});


const start = new Date(2026, 11, 15, 16, 25);
const planSettings = {
  pitchSeconds: "90", remainingQuantity: "40", checkMinutes: "0", targetHour: 18, targetMinute: 25,
  extraStages: [
    { pitchSeconds: "60", remainingQuantity: "20", changeMinutes: "10" },
    { pitchSeconds: "75", remainingQuantity: "10", changeMinutes: "5" },
  ],
};

test("3차 예시의 시각, 본수, 중량과 알림 기준", () => {
  const plan = calculatePlan(planSettings, start);
  assert.deepEqual(plan.rows.map(r => [r.start, r.end]), [[0,3600],[4200,5400],[5700,6450]]);
  assert.equal(plan.duration,6450);
  assert.equal(plan.required.quantity,80);
  assert.deepEqual(plan.required.counts,[40,20,20]);
  assert.deepEqual(plan.comparison,{delta:10,tone:"red",tons:18});
  assert.equal(createAlarmAlert({alarmOn:true, threshold:80, required:plan.required}).quantity,80);
  assert.equal(createAlarmAlert({alarmOn:true, threshold:79, required:plan.required}),null);
});

test("작업 중, 교체 중, 정확한 종료 경계에서 뒤 차수를 제외한다", () => {
  for (const [hour, minute, stop, counts] of [
    [16,55,0,[20,0,0]], [17,25,0,[40,0,0]], [17,30,0,[40,0,0]],
    [17,35,0,[40,0,0]], [17,45,1,[40,10,0]], [17,55,1,[40,20,0]],
    [18,0,1,[40,20,0]], [18,5,2,[40,20,4]],
  ]) {
    const plan = calculatePlan({...planSettings,targetHour:hour,targetMinute:minute},start);
    assert.equal(plan.stop,stop);
    assert.deepEqual(plan.required.counts,counts);
    assert.equal(plan.comparison.delta,plan.required.quantity-70);
  }
});

test("점검은 한 번만 적용하고, 교체는 각각 반영한다", () => {
  const plan = calculatePlan({...planSettings,checkMinutes:"5"},start);
  assert.equal(plan.duration,6750);
  assert.deepEqual(plan.required.counts,[40,20,16]);
  const pair = calculatePlan({...planSettings,extraStages:planSettings.extraStages.slice(0,1)},start);
  assert.equal(pair.duration,5400);
  assert.deepEqual(pair.required.counts,[40,50]);
  assert.equal(pair.comparison.delta,30);
});

test("마지막 잔량 공란은 미정, 0은 확정 수량으로 처리한다", () => {
  const first = {...planSettings,extraStages:[],remainingQuantity:""};
  const single = calculatePlan(first,start);
  assert.equal(single.required.quantity,80);
  assert.equal(single.comparison,null);
  assert.equal(single.duration,null);
  assert.equal(calculatePlan({...first,remainingQuantity:"0"},start).comparison.delta,80);
  const multi = structuredClone(planSettings);
  multi.extraStages[1].remainingQuantity = "";
  assert.equal(calculatePlan(multi,start).required.quantity,80);
  assert.equal(calculatePlan(multi,start).comparison,null);
  multi.extraStages[0].remainingQuantity = "";
  assert.equal(calculatePlan(multi,start).required,null);
  assert.equal(calculatePlan({...first,pitchSeconds:""},start).required,null);
});

test("부족과 초과에 같은 색상 경계 적용", () => {
  for(const sign of [1,-1]) {
    for(const [n,tone] of [[0,"green"],[4,"green"],[5,"amber"],[9,"amber"],[10,"red"]])
      assert.equal(varianceTone(sign*n),tone);
  }
});

test("익일 목표, 점검으로 생산 불가, 초 단위 내림", () => {
  const overnight = calculatePlan({...planSettings,targetHour:6},start);
  assert.equal(overnight.required.targetAt.getDate(),16);
  assert.equal(calculatePlan({...planSettings,checkMinutes:"125"},start).required.quantity,0);
  assert.equal(calculatePlan(planSettings,new Date(+start+1000)).required.quantity,79);
});

test("정식 릴리스 버전 비교 및 오프라인·제한·시간초과 처리", async () => {
  const { checkRelease } = await import("../src/domain/release.js");
  const check = (tag_name, overrides = {}) => checkRelease("0.1.14", async () => ({
    ok:true, json:async () => ({tag_name, draft:false, prerelease:false, ...overrides})
  }));
  assert.equal((await check("v0.1.14")).newer,false);
  assert.equal((await check("v0.1.9")).newer,false);
  assert.equal((await check("v0.2.0")).newer,true);
  assert.equal(await check("v1.0.0",{prerelease:true}),null);
  assert.equal(await check("v1.0.0",{draft:true}),null);
  assert.equal(await check("v1.0.0-beta"),null);
  assert.equal(await checkRelease("0.1.14",async()=>({ok:false,status:429})),null);
  assert.equal(await checkRelease("0.1.14",async()=>{throw new Error("offline")}),null);
  assert.equal(await checkRelease("0.1.14",(_, {signal})=>new Promise((_,reject)=>signal.addEventListener("abort",reject)),5),null);
});
