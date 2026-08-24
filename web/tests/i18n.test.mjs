import assert from "node:assert/strict";
import test from "node:test";
import { formatDuration } from "../src/domain/format.js";
import { createTranslator, LANGUAGE_OPTIONS, resolveLanguage } from "../src/domain/i18n.js";
import { INITIAL_SETTINGS } from "../src/domain/defaultSettings.js";

test("uses the saved language before the system language", () => {
  assert.equal(resolveLanguage("en", ["ko-KR"]), "en");
  assert.equal(resolveLanguage("ko", ["en-US"]), "ko");
  assert.equal(resolveLanguage("zh", ["ko-KR"]), "zh");
  assert.equal(resolveLanguage("id", ["en-US"]), "id");
  assert.equal(resolveLanguage("hi", ["en-US"]), "hi");
});

test("uses the primary system language in auto mode", () => {
  assert.equal(resolveLanguage("auto", ["ko-KR", "en-US"]), "ko");
  assert.equal(resolveLanguage("auto", ["en-US", "ko-KR"]), "en");
  assert.equal(resolveLanguage("auto", ["en-US"]), "en");
  assert.equal(resolveLanguage("auto", ["zh-CN", "en-US"]), "zh");
  assert.equal(resolveLanguage("auto", ["id-ID", "en-US"]), "id");
  assert.equal(resolveLanguage("auto", ["hi-IN", "en-US"]), "hi");
});

test("translates dynamic titles and duration format", () => {
  const korean = createTranslator("ko");
  const english = createTranslator("en");
  const chinese = createTranslator("zh");
  const indonesian = createTranslator("id");
  const hindi = createTranslator("hi");
  assert.equal(korean("dynamicTitle", { quantity: "120" }), "필요 소재 수 : 120본 | 소재 잔량 계산기");
  assert.equal(english("dynamicTitle", { quantity: "120" }), "Required charges: 120 | Steel Charge Calculator");
  assert.equal(korean("clockLabel"), "현재 시각 (로컬 기준)");
  assert.equal(english("clockLabel"), "Current time (local)");
  assert.equal(formatDuration(2, 5, "ko"), "2시간 05분");
  assert.equal(formatDuration(2, 5, "en"), "2h 05m");
  assert.equal(chinese("languageLabel"), "语言");
  assert.equal(indonesian("languageLabel"), "Bahasa");
  assert.equal(hindi("languageLabel"), "भाषा");
  assert.equal(formatDuration(2, 5, "zh"), "2小时 05分");
  assert.equal(formatDuration(2, 5, "id"), "2 jam 05 menit");
  assert.equal(formatDuration(2, 5, "hi"), "2 घंटे 05 मिनट");
});

test("offers every supported system and manual language choice", () => {
  assert.deepEqual(LANGUAGE_OPTIONS.map(({ value }) => value), ["auto", "ko", "en", "zh", "id", "hi"]);
});

test("starts a new calculator with no remaining material value", () => {
  assert.equal(INITIAL_SETTINGS.remainingQuantity, "");
  assert.equal(INITIAL_SETTINGS.targetMinute, 25);
});
