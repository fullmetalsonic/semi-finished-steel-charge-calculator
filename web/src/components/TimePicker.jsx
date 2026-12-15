import { useEffect, useRef, useState } from "react";
import { formatTime } from "../domain/format.js";

const PRESETS = [
  { hour: 6, minute: 25 },
  { hour: 18, minute: 25 },
];
const HOURS = Array.from({ length: 24 }, (_, index) => index);
const MINUTES = Array.from({ length: 12 }, (_, index) => index * 5);

export function TimePicker({ target, onChange, t, day }) {
  const [draft,setDraft]=useState(null);
  const {hour,minute}=draft ?? target;
  const box=useRef(null);
  const trigger=useRef(null);
  useEffect(()=>{
    if (!draft) return;
    const outside=e=>{ if (!box.current.contains(e.target)) setDraft(null); };
    const escape=e=>{ if(e.key==="Escape"){ setDraft(null); trigger.current.focus(); } };
    document.addEventListener("pointerdown",outside);
    document.addEventListener("keydown",escape);
    return ()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("keydown",escape);
    };
  },[draft]);

  return (
    <section ref={box} className="time-picker" aria-label={t("targetFinish")}>
      <p className="time-picker__label">{t("targetFinish")}</p>
      <button className="time-picker__trigger" type="button" ref={trigger} onClick={()=>setDraft(draft?null:target)} aria-expanded={!!draft}>
        <span className="day">{day}</span><strong>{formatTime(target.hour,target.minute)}</strong>
        <span>{t("select")}</span>
      </button>
      {draft && (
        <div className="time-picker__panel" role="dialog" aria-label={t("targetFinish")}>
          <div className="time-picker__presets">
            {PRESETS.map((preset) => {
              const selected = preset.hour === hour && preset.minute === minute;
              return (
                <button className={selected ? "is-selected" : ""} type="button" key={formatTime(preset.hour, preset.minute)} onClick={() => setDraft(preset)}>
                  {formatTime(preset.hour, preset.minute)}
                </button>
              );
            })}
          </div>
          <div className="time-picker__columns">
            <div>
              <p>{t("hour")}</p>
              <div className="time-picker__grid time-picker__grid--hours">
                {HOURS.map((candidate) => (
                  <button className={candidate === hour ? "is-selected" : ""} type="button" key={candidate} onClick={() => setDraft({ hour: candidate, minute })}>
                    {String(candidate).padStart(2, "0")}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p>{t("minute")}</p>
              <div className="time-picker__grid time-picker__grid--minutes">
                {MINUTES.map((candidate) => (
                  <button className={candidate === minute ? "is-selected" : ""} type="button" key={candidate} onClick={() => setDraft({ hour, minute: candidate })}>
                    {String(candidate).padStart(2, "0")}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <button className="time-picker__close" type="button" onClick={()=>{onChange(draft);setDraft(null);trigger.current.focus();}}>{formatTime(hour,minute)} · {t("apply")}</button>
        </div>
      )}
    </section>
  );
}
