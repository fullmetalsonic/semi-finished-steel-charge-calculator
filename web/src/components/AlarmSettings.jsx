import { normalizeAlarmThreshold } from "../domain/calculator.js";

export function AlarmSettings({ alarmOn, threshold, onToggle, onThresholdChange }) {
  const commitThreshold = () => onThresholdChange(String(normalizeAlarmThreshold(threshold)));

  return (
    <section className="alarm-settings" aria-labelledby="alarm-title">
      <div className="alarm-settings__copy">
        <strong id="alarm-title">잔량 최종 확인 알림</strong>
        <p>필요 소재 수가 설정 기준 이하가 되면 알려줍니다.</p>
      </div>
      <div className="alarm-settings__controls">
        <label className="alarm-settings__threshold">
          <span>알림 기준</span>
          <span className="alarm-settings__input-wrap">
            <input
              aria-label="알림 기준 본수"
              type="number"
              inputMode="numeric"
              min="1"
              step="1"
              value={threshold}
              onChange={(event) => onThresholdChange(event.target.value)}
              onBlur={commitThreshold}
            />
            <span>본 이하</span>
          </span>
        </label>
        <button className={alarmOn ? "is-on" : ""} type="button" aria-pressed={alarmOn} onClick={onToggle}>
          알림 {alarmOn ? "켜짐" : "꺼짐"}
        </button>
      </div>
    </section>
  );
}
