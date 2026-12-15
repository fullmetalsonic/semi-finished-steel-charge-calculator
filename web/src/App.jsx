import { useCallback, useEffect, useMemo, useState } from "react";
import { calculatePlan, normalizeAlarmThreshold } from "./domain/calculator.js";
import { INITIAL_SETTINGS } from "./domain/defaultSettings.js";
import { migrateStoredSettings } from "./domain/settingsMigration.js";
import { formatClock, formatNumber } from "./domain/format.js";
import { createTranslator, resolveLanguage } from "./domain/i18n.js";
import { useStoredState } from "./hooks/useStoredState.js";
import { useAlarmAlert } from "./hooks/useAlarmAlert.js";
import { useAlarmAttentionTitle } from "./hooks/useAlarmAttentionTitle.js";
import { AlarmDialog } from "./components/AlarmDialog.jsx";
import { AlarmSettings } from "./components/AlarmSettings.jsx";
import { ProductionPlan } from "./components/ProductionPlan.jsx";
import { LanguageSelector } from "./components/LanguageSelector.jsx";
import { UpdateCheck } from "./components/UpdateCheck.jsx";

export function App() {
  const [settings, setSettings] = useStoredState("sojae-calc-v1", INITIAL_SETTINGS, migrateStoredSettings);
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

  const plan = calculatePlan(settings, now);
  const { required } = plan;
  const schedule = required ? JSON.stringify(plan.rows.map(({ start, pitch, limit }) => [start, pitch, limit])) : "";

  const normalTitle = useMemo(() => {
    const quantityText = required ? formatNumber(required.quantity, language) : "—";
    return t("dynamicTitle", { quantity: quantityText });
  }, [language, required, t]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    window.AndroidBridge?.updateConfig?.(
      Number(settings.targetHour),
      Number(settings.targetMinute),
      schedule,
      Number(settings.checkMinutes),
      Boolean(settings.alarmOn && schedule),
      alarmThreshold,
      language,
    );
  }, [alarmThreshold, language, settings.alarmOn, settings.checkMinutes, schedule, settings.targetHour, settings.targetMinute]);

  const raiseAlarm = useCallback((alert) => {
    const message = t("alarmNotice", {
      quantity: formatNumber(alert.quantity, language),
      threshold: formatNumber(alert.threshold, language),
    });
    setSettings((current) => ({ ...current, acknowledgedAlarmCycle: alert.cycleId }));
    setAlarmNotice(message);
    window.desktopBridge?.raiseAlarm?.(t("notificationTitle"), message, language);
  }, [language, setSettings, t]);

  const { activeAlert, dismissAlert } = useAlarmAlert({
    alarmOn: settings.alarmOn,
    threshold: alarmThreshold,
    required,
    acknowledgedCycleId: settings.acknowledgedAlarmCycle,
    onRaise: raiseAlarm,
  });

  const attentionTitleFrames = useMemo(() => [
    t("tabAlertRed"),
    t("tabAlertYellow"),
  ], [t]);
  useAlarmAttentionTitle({
    active: Boolean(activeAlert),
    baseTitle: normalTitle,
    frames: attentionTitleFrames,
  });

  const update = (field) => (value) => setSettings((current) => ({ ...current, [field]: value }));
  const setTarget = ({ hour, minute }) => setSettings((current) => ({ ...current, targetHour: hour, targetMinute: minute }));
  const toggleAlarm = () => {
    if (!settings.alarmOn) {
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
        <div className="app-name">
          <h1>{t("appTitle")}</h1>
          {(window.AndroidBridge || window.desktopBridge) && <UpdateCheck t={t} />}
        </div>
        <div className="app-clock" aria-label={t("clockLabel")}>
          <span className="app-clock__label">{t("clockLabel")}</span>
          <strong className="app-clock__value">{formatClock(now, language)}</strong>
        </div>
      </header>

      <main className="app-main">
        <ProductionPlan {...{ settings, setSettings, plan, now, language, t, update }}
          picker={{hour: settings.targetHour, minute: settings.targetMinute, onChange: setTarget,
            open: pickerOpen, onToggle: () => setPickerOpen(open => !open), onClose: () => setPickerOpen(false)}} />
        <footer className="app-footer">
          <LanguageSelector mode={settings.languageMode} onChange={update("languageMode")} t={t} />
          <AlarmSettings
            alarmOn={settings.alarmOn}
            threshold={settings.alarmThreshold}
            onToggle={toggleAlarm}
            onThresholdChange={update("alarmThreshold")}
            t={t}
          />
        </footer>
        {alarmNotice && <p className="alarm-notice" role="status">{alarmNotice}</p>}
      </main>
      {activeAlert && <AlarmDialog alert={activeAlert} language={language} onConfirm={confirmAlarm} t={t} />}
    </div>
  );
}
