import assert from "node:assert/strict";
import test from "node:test";
import { migrateStoredSettings } from "../src/domain/settingsMigration.js";

test("clears the legacy automatically stored remaining default once", () => {
  assert.deepEqual(migrateStoredSettings({ remainingQuantity: "120" }), {
    remainingQuantity: "",
    settingsStorageVersion: 1,
  });
});

test("preserves a legacy quantity other than the old default", () => {
  assert.deepEqual(migrateStoredSettings({ remainingQuantity: "87" }), {
    remainingQuantity: "87",
    settingsStorageVersion: 1,
  });
});

test("does not clear a value again after migration", () => {
  assert.deepEqual(migrateStoredSettings({ remainingQuantity: "120", settingsStorageVersion: 1 }), {
    remainingQuantity: "120",
    settingsStorageVersion: 1,
  });
});

test("기존 추가 피치의 공란과 0만 기본 88초로 복원하고 유효한 작업값을 유지한다", () => {
  for (const pitchSeconds of ["", "0", 0]) {
    const saved = { settingsStorageVersion: 1, pitchSeconds: "92", extraStages: [
      { pitchSeconds, remainingQuantity: "", changeMinutes: "10" },
      { pitchSeconds: "75", remainingQuantity: "32", changeMinutes: "5" },
    ] };
    const migrated = migrateStoredSettings(saved);
    assert.equal(migrated.pitchSeconds, "92");
    assert.deepEqual(migrated.extraStages[0], { pitchSeconds: "88", remainingQuantity: "", changeMinutes: "10" });
    assert.deepEqual(migrated.extraStages[1], saved.extraStages[1]);
  }
});
