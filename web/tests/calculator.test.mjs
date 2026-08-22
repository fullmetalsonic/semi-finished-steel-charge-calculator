import test from "node:test";
import assert from "node:assert/strict";
import { calculateRemaining, calculateRequired, normalizeAlarmThreshold } from "../src/domain/calculator.js";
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
