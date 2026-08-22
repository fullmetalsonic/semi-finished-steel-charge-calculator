import { normalizeAlarmThreshold } from "../domain/calculator.js";
import { ToggleSwitch } from "./ToggleSwitch.jsx";

export function AlarmSettings({ alarmOn, threshold, onToggle, onThresholdChange, t }) {
  const commitThreshold = () => onThresholdChange(String(normalizeAlarmThreshold(threshold)));

  return (
    <section className="alarm-settings" aria-labelledby="alarm-title">
      <div className="alarm-settings__copy">
        <strong id="alarm-title">{t("alarmTitle")}</strong>
        <p>{t("alarmDescription")}</p>
      </div>
      <div className="alarm-settings__controls">
        <label className="alarm-settings__threshold">
          <span>{t("alarmThreshold")}</span>
          <span className="alarm-settings__input-wrap">
            <input
              aria-label={t("alarmThreshold")}
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              value={threshold}
              onChange={(event) => onThresholdChange(event.target.value)}
              onBlur={commitThreshold}
            />
            <span>{t("chargesOrLess")}</span>
          </span>
        </label>
        <div className="alarm-settings__toggle">
          <span>{t("alarmToggleLabel")}</span>
          <ToggleSwitch checked={alarmOn} label={t("alarmToggleLabel")} onChange={onToggle} />
        </div>
      </div>
    </section>
  );
}
