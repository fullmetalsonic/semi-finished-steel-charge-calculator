import { useState } from "react";
import { normalizeAlarmThreshold } from "../domain/calculator.js";
import { ToggleSwitch } from "./ToggleSwitch.jsx";

export function AlarmSettings({ alarmOn, threshold, onToggle, onThresholdChange, t }) {
  const [draft,setDraft]=useState(null);
  const commitThreshold=()=>{
    if(draft!==null) onThresholdChange(normalizeAlarmThreshold(draft,threshold));
    setDraft(null);
  };

  return (
    <section className={alarmOn ? "alarm-settings" : "alarm-settings is-off"} aria-labelledby="alarm-title">
      <div className="alarm-settings__controls">
        <div className="alarm-settings__toggle">
          <span id="alarm-title">{t("alarmToggleLabel")}</span>
          <ToggleSwitch checked={alarmOn} label={t("alarmToggleLabel")} onChange={onToggle} />
        </div>
        <label className="alarm-settings__threshold">
          <span>{t("alarmThreshold")}</span>
          <span className="alarm-settings__input-wrap">
            <input
              aria-label={t("alarmThreshold")}
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              value={draft ?? threshold}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commitThreshold} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.target.blur()}; if(e.key==="Escape")setDraft(null);}}
            />
            <span>{t("chargesOrLess")}</span>
          </span>
        </label>
      </div>
    </section>
  );
}
