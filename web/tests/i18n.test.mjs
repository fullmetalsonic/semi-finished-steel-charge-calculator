import assert from "node:assert/strict";
import test from "node:test";
import { formatDuration } from "../src/domain/format.js";
import { createTranslator, resolveLanguage } from "../src/domain/i18n.js";
import { INITIAL_SETTINGS } from "../src/domain/defaultSettings.js";

test("uses the saved language before the system language", () => {
  assert.equal(resolveLanguage("en", ["ko-KR"]), "en");
  assert.equal(resolveLanguage("ko", ["en-US"]), "ko");
});

test("uses the primary system language in auto mode", () => {
  assert.equal(resolveLanguage("auto", ["ko-KR", "en-US"]), "ko");
  assert.equal(resolveLanguage("auto", ["en-US", "ko-KR"]), "en");
  assert.equal(resolveLanguage("auto", ["en-US"]), "en");
});

test("translates dynamic titles and duration format", () => {
  const korean = createTranslator("ko");
  const english = createTranslator("en");
  assert.equal(korean("dynamicTitle", { quantity: "120" }), "필요 소재 수 : 120본 | 소재 잔량 계산기");
  assert.equal(english("dynamicTitle", { quantity: "120" }), "Required charges: 120 | Steel Charge Calculator");
  assert.equal(korean("clockLabel"), "현재 시각 (로컬 기준)");
  assert.equal(english("clockLabel"), "Current time (local)");
  assert.equal(formatDuration(2, 5, "ko"), "2시간 05분");
  assert.equal(formatDuration(2, 5, "en"), "2h 05m");
});

test("starts a new calculator with no remaining material value", () => {
  assert.equal(INITIAL_SETTINGS.remainingQuantity, "");
  assert.equal(INITIAL_SETTINGS.targetMinute, 25);
});
