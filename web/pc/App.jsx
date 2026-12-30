import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import { normalizeAlarmThreshold } from "../src/domain/calculator.js";
import { INITIAL_SETTINGS } from "../src/domain/defaultSettings.js";
import { migrateStoredSettings } from "../src/domain/settingsMigration.js";
import { advance, forecast, restorePlan, alarmSnapshot } from "../src/domain/timeline.js";
import { getAlarmCycleId } from "../src/domain/alarm.js";
import { formatNumber } from "../src/domain/format.js";
import { createTranslator, resolveLanguage } from "../src/domain/i18n.js";
import { useStoredState } from "../src/hooks/useStoredState.js";
import { useAlarmAttentionTitle } from "../src/hooks/useAlarmAttentionTitle.js";
import { AlarmDialog } from "../src/components/AlarmDialog.jsx";
import { AlarmSettings } from "../src/components/AlarmSettings.jsx";
import { ProductionPlan, clock } from "./ProductionPlan.jsx";
import { LanguageSelector } from "../src/components/LanguageSelector.jsx";
import { LotWorkspace, isLotDesktop } from "./LotWorkspace.jsx";
import { completedPieces } from "./lotProgress.js";

const desktop = isLotDesktop(navigator, window);
const seconds = () => Math.floor(Date.now()/1000);

// A normal z-index cannot cover a native dialog in the browser top layer.
function PriorityAlarm({children}) {
  const ref=useRef(null);
  useLayoutEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog className="pc-alarm" ref={ref} aria-labelledby="alarm-dialog-title"
    onCancel={e=>e.preventDefault()}>{children}</dialog>;
}

const languageNote={
  en:"LOT schedule is in Korean only", zh:"LOT 排程仅提供韩语",
  id:"Jadwal LOT hanya dalam bahasa Korea", hi:"LOT शेड्यूल केवल कोरियाई में है"
};

export function App() {
  const [settings, setSettings] = useStoredState("steel-charge-pc-v1", INITIAL_SETTINGS, migrateStoredSettings);
  const [now, setNow] = useState(seconds);
  const [initial] = useState(()=>restorePlan(settings,now));
  const base = settings.timeline ?? initial;
  // Held stepper callbacks retain their original render. Always advance the
  // most recent edit, including other edits batched before the next render.
  const editBase = useRef(base);
  const lang = resolveLanguage(settings.languageMode);
  const t = useMemo(()=>createTranslator(lang),[lang]);
  const threshold = normalizeAlarmThreshold(settings.alarmThreshold);
  const target = { hour:settings.targetHour, minute:settings.targetMinute };
  const advanced = advance(base,now);
  const plan = forecast(advanced,now,target);
  const [settled,setSettled] = useState(0);
  const completed = settled + completedPieces(base,advanced);
  const completedNow = (at=seconds()) => settled + completedPieces(base,advance(base,at));
  // Locate a completed piece on the existing timeline even after a background jump.
  function completedAt(piece,until) {
    if (piece<=settled) return until;
    let lo=base.at,hi=until;
    while (lo<hi) {
      const mid=Math.floor((lo+hi)/2);
      if (completedNow(mid)>=piece) hi=mid;
      else lo=mid+1;
    }
    return hi;
  }
  const { quantity, targetAt } = plan;
  const cycle = getAlarmCycleId(targetAt);
  const eligible = settings.alarmOn && quantity>0 && quantity<=threshold;
  const [openCycle,setOpenCycle] = useState(null);
  const active = eligible && openCycle===cycle;

  useEffect(()=>{
    if (!settings.timeline) setSettings(s=>({...s,timeline:s.timeline ?? initial}));
  },[settings.timeline,initial,setSettings]);
  useEffect(()=>{ document.documentElement.lang=lang; },[lang]);
  useEffect(()=>{
    const sync=()=>setNow(seconds());
    const id=setInterval(sync,500);
    const unsubscribe=window.desktopBridge?.onResume?.(sync);
    window.addEventListener("focus",sync);
    window.addEventListener("pageshow",sync);
    document.addEventListener("visibilitychange",sync);
    return ()=>{
      clearInterval(id);
      unsubscribe?.();
      window.removeEventListener("focus",sync);
      window.removeEventListener("pageshow",sync);
      document.removeEventListener("visibilitychange",sync);
    };
  },[]);

  const schedule = useMemo(()=>alarmSnapshot(base),[base]);
  const enabled = Boolean(settings.alarmOn && quantity!=null);
  useEffect(()=>{
    window.AndroidBridge?.updateConfig?.(target.hour,target.minute,schedule,0,enabled,threshold,lang);
  },[target.hour,target.minute,schedule,enabled,threshold,lang]);

  useEffect(()=>{
    if (!eligible || (openCycle && openCycle!==cycle)) {
      if(openCycle) window.desktopBridge?.clearAlarmAttention?.();
      setOpenCycle(null);
      if(!eligible && settings.acknowledgedAlarmCycle)
        setSettings(s=>({...s,acknowledgedAlarmCycle:null}));
      return;
    }
    if(settings.acknowledgedAlarmCycle===cycle || openCycle===cycle) return;
    setOpenCycle(cycle);
    setSettings(s=>({...s,acknowledgedAlarmCycle:cycle}));
    window.desktopBridge?.raiseAlarm?.(t("notificationTitle"),t("alarmNotice",{
      quantity:formatNumber(quantity,lang),threshold:formatNumber(threshold,lang)
    }),lang);
  },[eligible,cycle,openCycle,settings.acknowledgedAlarmCycle,quantity,threshold,lang,t,setSettings]);

  const frames=useMemo(()=>[t("tabAlertRed"),t("tabAlertYellow")],[t]);
  useAlarmAttentionTitle({active,frames,baseTitle:t("dynamicTitle",{
    quantity:quantity==null?"—":formatNumber(quantity,lang)
  })});

  function modify(fn){
    const at=seconds();
    // Settle elapsed production up to the edit, before fn can change any quantity.
    const snapshot=advance(editBase.current,at);
    const done=completedPieces(editBase.current,snapshot);
    const timeline=fn(snapshot);
    editBase.current=timeline;
    setSettled(n=>n+done);
    setNow(at);
    setSettings(s=>({...s,timeline}));
  }
  const setTarget=({hour,minute})=>setSettings(s=>({...s,targetHour:hour,targetMinute:minute}));
  const toggleAlarm=()=>{
    if(!settings.alarmOn) window.AndroidBridge?.requestNotificationPermission?.();
    else window.desktopBridge?.clearAlarmAttention?.();
    setSettings(s=>({...s,alarmOn:!s.alarmOn,acknowledgedAlarmCycle:null}));
  };
  return <div className="app-shell">
    <div>
      <LotWorkspace enabled={desktop} plan={plan} now={now} progress={{completed,completedNow,completedAt,auto:base.auto}} header={<>
        <div className="app-name">
          <h1>{t("appTitle")}</h1>
        </div>
        <div className="app-clock"><span className="app-clock__label">{t("clockLabel")}</span>
          <strong className="app-clock__value">{clock(now)}</strong></div>
      </>}>
        {lotSummary=><>
        <ProductionPlan {...{plan,lang,t,now,base,modify,target,setTarget,lotSummary}} />
        <footer className="app-footer">
          <AlarmSettings t={t} threshold={threshold} alarmOn={settings.alarmOn}
            onThresholdChange={alarmThreshold=>setSettings(s=>({...s,alarmThreshold}))} onToggle={toggleAlarm}/>
          {desktop && languageNote[lang] && <small className="pc-language-note">{languageNote[lang]}</small>}
          <LanguageSelector mode={settings.languageMode} onChange={languageMode=>setSettings(s=>({...s,languageMode}))} t={t}/>
        </footer>
        </>}
      </LotWorkspace>
    </div>
    {active && <PriorityAlarm><AlarmDialog alert={{quantity,threshold,targetAt}} language={lang} t={t}
      onConfirm={()=>{setOpenCycle(null);window.desktopBridge?.clearAlarmAttention?.();}}/></PriorityAlarm>}
  </div>;
}
