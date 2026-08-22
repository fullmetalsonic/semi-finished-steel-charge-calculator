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
