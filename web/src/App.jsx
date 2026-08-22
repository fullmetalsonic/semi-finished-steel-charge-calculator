import { useCallback, useEffect, useMemo, useState } from "react";
import { calculateRemaining, calculateRequired, normalizeAlarmThreshold } from "./domain/calculator.js";
import { formatClock, formatDuration, formatNumber, formatTime } from "./domain/format.js";
import { createTranslator, resolveLanguage } from "./domain/i18n.js";
import { useStoredState } from "./hooks/useStoredState.js";
import { useAlarmAlert } from "./hooks/useAlarmAlert.js";
import { AlarmDialog } from "./components/AlarmDialog.jsx";
import { Metric } from "./components/Metric.jsx";
import { AlarmSettings } from "./components/AlarmSettings.jsx";
import { NumberField } from "./components/NumberField.jsx";
import { SectionHeading } from "./components/SectionHeading.jsx";
import { TimePicker } from "./components/TimePicker.jsx";
import { LanguageSelector } from "./components/LanguageSelector.jsx";

const INITIAL_STATE = {
  pitchSeconds: "88",
  checkMinutes: "0",
  remainingQuantity: "120",
  targetHour: 18,
  targetMinute: 25,
  alarmOn: false,
  alarmThreshold: "100",
  languageMode: "auto",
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
  const language = resolveLanguage(settings.languageMode);
  const t = useMemo(() => createTranslator(language), [language]);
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
    const quantityText = required ? formatNumber(required.quantity, language) : "—";
    const title = t("dynamicTitle", { quantity: quantityText });
    document.title = title;
    window.desktopBridge?.setWindowTitle?.(title);
  }, [required, t]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    window.AndroidBridge?.updateConfig?.(
      Number(settings.targetHour),
      Number(settings.targetMinute),
      Number(settings.pitchSeconds),
      Number(settings.checkMinutes),
      Boolean(settings.alarmOn),
      alarmThreshold,
      language,
    );
  }, [alarmThreshold, language, settings.alarmOn, settings.checkMinutes, settings.pitchSeconds, settings.targetHour, settings.targetMinute]);

  const raiseAlarm = useCallback((alert) => {
    const message = t("alarmNotice", {
      quantity: formatNumber(alert.quantity, language),
      threshold: formatNumber(alert.threshold, language),
    });
    setSettings((current) => ({ ...current, acknowledgedAlarmCycle: alert.cycleId }));
    setAlarmNotice(message);
    window.desktopBridge?.raiseAlarm?.();
    if ("Notification" in window && Notification.permission === "granted") {
      const notification = new Notification(t("notificationTitle"), { body: message });
      notification.onclick = () => {
        window.focus();
        window.desktopBridge?.raiseAlarm?.();
      };
    }
  }, [language, setSettings, t]);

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
    if (!settings.alarmOn) {
      requestNotificationPermission();
      window.AndroidBridge?.requestNotificationPermission?.();
    }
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
          <h1>{t("appTitle")}</h1>
          <p>{t("appSubtitle")}</p>
        </div>
        <div className="app-clock" aria-label={t("clockLabel")}>{formatClock(now, language)}</div>
      </header>

      <main className="app-main">
        <div className="calculator-grid">
          <section className="work-section work-section--settings" aria-labelledby="settings-title">
            <SectionHeading id="settings-title" number="1" tone="amber" title={t("setup")} />
            <div className="section-content">
              <NumberField id="pitch" label={t("pitch")} value={settings.pitchSeconds} onChange={update("pitchSeconds")} unit={t("seconds")} min={1} />
              <NumberField id="check" label={t("extraInspection")} value={settings.checkMinutes} onChange={update("checkMinutes")} unit={t("minutes")} min={0} />
            </div>
          </section>

          <section className="work-section work-section--current" aria-labelledby="remaining-title">
            <SectionHeading id="remaining-title" number="2" tone="blue" title={t("remainingAndFinish")} />
            <div className="section-content">
              <NumberField id="remaining" label={t("remaining")} value={settings.remainingQuantity} onChange={update("remainingQuantity")} unit={t("charges")} min={0} emphasized />
              <hr className="divider" />
              <div className="paired-metrics">
                <Metric label={t("remainingTime")} value={remaining ? formatDuration(remaining.hours, remaining.minutes, language) : "—"} tone="blue" helper={t("basedOnRemaining")} />
                <Metric label={t("expectedFinish")} value={remaining ? formatClock(remaining.endAt, language) : "—"} tone="red" helper={t("basedOnCurrentTime")} />
              </div>
            </div>
          </section>

          <section className="work-section work-section--target" aria-labelledby="target-title">
            <SectionHeading id="target-title" number="3" tone="green" title={t("targetCharge")} />
            <div className="section-content">
              <TimePicker hour={settings.targetHour} minute={settings.targetMinute} onChange={setTarget} open={pickerOpen} onToggle={() => setPickerOpen((open) => !open)} onClose={() => setPickerOpen(false)} t={t} />
              <Metric label={t("requiredCharges")} value={required ? formatNumber(required.quantity, language) : "—"} unit={t("charges")} tone="green" large />
              <Metric label={t("additionalProduction")} value={required ? formatNumber(required.tons, language) : "—"} unit="ton" tone="green" helper={t("productionRate")} />
            </div>
          </section>
        </div>

        <AlarmSettings
          alarmOn={settings.alarmOn}
          threshold={settings.alarmThreshold}
          onToggle={toggleAlarm}
          onThresholdChange={update("alarmThreshold")}
          t={t}
        />
        {alarmNotice && <p className="alarm-notice" role="status">{alarmNotice}</p>}
        <footer className="app-footer">
          <LanguageSelector mode={settings.languageMode} onChange={update("languageMode")} t={t} />
          <p>{t("footerHint", { first: formatTime(6, 25), second: formatTime(18, 25) })}</p>
        </footer>
      </main>
      {activeAlert && <AlarmDialog alert={activeAlert} language={language} onConfirm={confirmAlarm} t={t} />}
    </div>
  );
}
