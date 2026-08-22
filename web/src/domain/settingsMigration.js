const LEGACY_REMAINING_DEFAULT = "120";
const SETTINGS_STORAGE_VERSION = 1;

export function migrateStoredSettings(stored) {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return stored;
  if (stored.settingsStorageVersion === SETTINGS_STORAGE_VERSION) return stored;

  return {
    ...stored,
    // v0.1.10 and earlier stored their displayed default (120) immediately.
    // A one-time migration removes only that old automatic value.
    remainingQuantity: stored.remainingQuantity === LEGACY_REMAINING_DEFAULT ? "" : stored.remainingQuantity,
    settingsStorageVersion: SETTINGS_STORAGE_VERSION,
  };
}
