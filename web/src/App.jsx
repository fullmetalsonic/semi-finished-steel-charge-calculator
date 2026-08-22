import { useCallback, useEffect, useMemo, useState } from "react";
import { calculateRemaining, calculateRequired, normalizeAlarmThreshold } from "./domain/calculator.js";
import { formatClock, formatDuration, formatNumber, formatTime } from "./domain/format.js";
import { useStoredState } from "./hooks/useStoredState.js";
import { useAlarmAlert } from "./hooks/useAlarmAlert.js";
import { AlarmDialog } from "./components/AlarmDialog.jsx";
import { Metric } from "./components/Metric.jsx";
import { AlarmSettings } from "./components/AlarmSettings.jsx";
import { NumberField } from "./components/NumberField.jsx";
import { SectionHeading } from "./components/SectionHeading.jsx";
import { TimePicker } from "./components/TimePicker.jsx";

const INITIAL_STATE = {
  pitchSeconds: "88",
  checkMinutes: "0",
  remainingQuantity: "120",
  targetHour: 18,
  targetMinute: 25,
  alarmOn: false,
  alarmThreshold: "100",
  acknowledgedAlarmCycle: null,
};

function requestNotificationPermission() {
  if ("Notification" in window && Notification.permission === "default") {
    Notification.requestPermission();
  }
}

export function App() {
  const [settings, setSettings] = useStoredState("sojae-calc-v1", INITIAL_STATE);
  const [now, setNow] = useState(() => new Date());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [alarmNotice, setAlarmNotice] = useState("");
  const alarmThreshold = normalizeAlarmThreshold(settings.alarmThreshold);

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const refreshWhenVisible = () => {
      if (!document.hidden) refresh();
    };
    const intervalId = window.setInterval(refresh, 1_000);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = window.desktopBridge?.onResume?.(() => setNow(new Date()));
    return () => unsubscribe?.();
  }, []);

  const remaining = useMemo(() => calculateRemaining({
    quantity: settings.remainingQuantity,
    pitchSeconds: settings.pitchSeconds,
    checkMinutes: settings.checkMinutes,
    now,
  }), [settings.checkMinutes, settings.pitchSeconds, settings.remainingQuantity, now]);

  const required = useMemo(() => calculateRequired({
    targetHour: settings.targetHour,
    targetMinute: settings.targetMinute,
    pitchSeconds: settings.pitchSeconds,
    checkMinutes: settings.checkMinutes,
    now,
  }), [settings.checkMinutes, settings.pitchSeconds, settings.targetHour, settings.targetMinute, now]);

  useEffect(() => {
    const quantityText = required ? formatNumber(required.quantity) : "—";
    const title = `필요 소재 수 : ${quantityText}본 | 소재 잔량 계산기`;
    document.title = title;
    window.desktopBridge?.setWindowTitle?.(title);
  }, [required]);

  useEffect(() => {
    window.AndroidBridge?.updateConfig?.(
      Number(settings.targetHour),
      Number(settings.targetMinute),
      Number(settings.pitchSeconds),
      Number(settings.checkMinutes),
      Boolean(settings.alarmOn),
      alarmThreshold,
    );
  }, [alarmThreshold, settings.alarmOn, settings.checkMinutes, settings.pitchSeconds, settings.targetHour, settings.targetMinute]);

  const raiseAlarm = useCallback((alert) => {
    const message = `목표 종료까지 약 ${formatNumber(alert.quantity)}본 남았습니다. (기준 ${formatNumber(alert.threshold)}본 이하)`;
    setSettings((current) => ({ ...current, acknowledgedAlarmCycle: alert.cycleId }));
    setAlarmNotice(message);
    window.desktopBridge?.raiseAlarm?.();
    if ("Notification" in window && Notification.permission === "granted") {
      const notification = new Notification("잔량 최종 확인 필요", { body: message });
      notification.onclick = () => {
        window.focus();
        window.desktopBridge?.raiseAlarm?.();
      };
    }
  }, [setSettings]);

  const { activeAlert, dismissAlert } = useAlarmAlert({
    alarmOn: settings.alarmOn,
    threshold: alarmThreshold,
    required,
    acknowledgedCycleId: settings.acknowledgedAlarmCycle,
    onRaise: raiseAlarm,
  });

  const update = (field) => (value) => setSettings((current) => ({ ...current, [field]: value }));
  const setTarget = ({ hour, minute }) => setSettings((current) => ({ ...current, targetHour: hour, targetMinute: minute }));
  const toggleAlarm = () => {
    if (!settings.alarmOn) requestNotificationPermission();
    if (settings.alarmOn) window.desktopBridge?.clearAlarmAttention?.();
    setSettings((current) => ({ ...current, alarmOn: !current.alarmOn }));
    setAlarmNotice("");
  };

  const confirmAlarm = () => {
    dismissAlert();
    window.desktopBridge?.clearAlarmAttention?.();
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1>소재 잔량 계산기</h1>
          <p>작업 종료 시각 기준 장입량 계산 · 모든 계산은 이 기기에서 처리</p>
        </div>
        <div className="app-clock" aria-label="현재 시각">{formatClock(now)}</div>
      </header>

      <main className="app-main">
        <div className="calculator-grid">
          <section className="work-section work-section--settings" aria-labelledby="settings-title">
            <SectionHeading id="settings-title" number="1" tone="amber" title="기준 설정" />
            <div className="section-content">
              <NumberField id="pitch" label="Pitch" value={settings.pitchSeconds} onChange={update("pitchSeconds")} unit="초" min={1} />
              <NumberField id="check" label="추가 점검" value={settings.checkMinutes} onChange={update("checkMinutes")} unit="분" min={0} />
            </div>
          </section>

          <section className="work-section work-section--current" aria-labelledby="remaining-title">
            <SectionHeading id="remaining-title" number="2" tone="blue" title="잔량 및 종료 예정 시간" />
            <div className="section-content">
              <NumberField id="remaining" label="잔량" value={settings.remainingQuantity} onChange={update("remainingQuantity")} unit="본" min={0} emphasized />
              <hr className="divider" />
              <div className="paired-metrics">
                <Metric label="잔여 시간" value={remaining ? formatDuration(remaining.hours, remaining.minutes) : "—"} tone="blue" helper="잔량 입력 기준" />
                <Metric label="종료 예정 시간" value={remaining ? formatClock(remaining.endAt) : "—"} tone="red" helper="현재 시각 기준" />
              </div>
            </div>
          </section>

          <section className="work-section work-section--target" aria-labelledby="target-title">
            <SectionHeading id="target-title" number="3" tone="green" title="목표 종료까지 장입할 소재" />
            <div className="section-content">
              <TimePicker hour={settings.targetHour} minute={settings.targetMinute} onChange={setTarget} open={pickerOpen} onToggle={() => setPickerOpen((open) => !open)} onClose={() => setPickerOpen(false)} />
              <Metric label="필요 소재 수" value={required ? formatNumber(required.quantity) : "—"} unit="본" tone="green" large />
              <Metric label="추가 생산량" value={required ? formatNumber(required.tons) : "—"} unit="ton" tone="green" helper="1본 = 1.8ton" />
            </div>
          </section>
        </div>

        <AlarmSettings
          alarmOn={settings.alarmOn}
          threshold={settings.alarmThreshold}
          onToggle={toggleAlarm}
          onThresholdChange={update("alarmThreshold")}
        />
        {alarmNotice && <p className="alarm-notice" role="status">{alarmNotice}</p>}
        <footer className="app-footer">목표 종료 시각은 5분 단위로 선택할 수 있습니다. 빠른 선택: {formatTime(6, 25)}, {formatTime(18, 25)}</footer>
      </main>
      {activeAlert && <AlarmDialog alert={activeAlert} onConfirm={confirmAlarm} />}
    </div>
  );
}
