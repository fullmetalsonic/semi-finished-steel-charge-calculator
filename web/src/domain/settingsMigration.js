import { INITIAL_SETTINGS } from "./defaultSettings.js";

const LEGACY_REMAINING_DEFAULT = "120";
const SETTINGS_STORAGE_VERSION = 1;

export function migrateStoredSettings(stored) {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return stored;
  // v0.1.14 created extra runs with an empty pitch. Keep valid user values.
  if (Array.isArray(stored.extraStages)) {
    stored = { ...stored, extraStages: stored.extraStages.map(row =>
      Number(row.pitchSeconds) >= 1 ? row : { ...row, pitchSeconds: INITIAL_SETTINGS.pitchSeconds }
    ) };
  }
  if (stored.settingsStorageVersion === SETTINGS_STORAGE_VERSION) return stored;

  return {
    ...stored,
    // v0.1.10 and earlier stored their displayed default (120) immediately.
    // A one-time migration removes only that old automatic value.
    remainingQuantity: stored.remainingQuantity === LEGACY_REMAINING_DEFAULT ? "" : stored.remainingQuantity,
    settingsStorageVersion: SETTINGS_STORAGE_VERSION,
  };
}
