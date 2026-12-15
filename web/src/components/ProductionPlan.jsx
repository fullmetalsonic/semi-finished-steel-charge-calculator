import { Fragment, useEffect, useRef } from "react";
import { formatNumber, formatTime } from "../domain/format.js";
import { INITIAL_SETTINGS } from "../domain/defaultSettings.js";
import { TimePicker } from "./TimePicker.jsx";

function clock(now, offset) {
  if (offset == null) return "—";
  const date = new Date(now.getTime() + Math.round(offset * 1000));
  return formatTime(date.getHours(), date.getMinutes()) + ":" + String(date.getSeconds()).padStart(2, "0");
}

function duration(seconds) {
  if (seconds == null) return "—";
  const n = Math.round(seconds);
  return formatTime(Math.floor(n / 3600), Math.floor(n / 60) % 60) + ":" + String(n % 60).padStart(2, "0");
}

function Field({ id, label, value, change, unit, pitch = false }) {
  const minimum = pitch ? 1 : 0;
  const timer = useRef();
  const stop = () => clearTimeout(timer.current);
  useEffect(() => {
    window.addEventListener("blur", stop);
    return () => { stop(); window.removeEventListener("blur", stop); };
  }, []);
  function hold(event, direction) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    let n = Number(value);
    const tick = (delay) => {
      n = Math.max(minimum, n + direction);
      change(String(n));
      timer.current = setTimeout(() => tick(90), delay);
    };
    stop();
    tick(450);
  }
  return <div className="field">
    <input id={id} type="number" inputMode={pitch ? "decimal" : "numeric"} aria-label={label}
      value={value} min={minimum} step={pitch ? "any" : 1}
      onChange={e => {
        const raw = e.target.value;
        if (raw === "" || (Number(raw) >= minimum && (pitch || Number.isSafeInteger(Number(raw))))) change(raw);
      }} />
    <span>{unit}</span>
    <div className="steps">{[1, -1].map(d =>
      <button key={d} type="button" aria-label={label + (d > 0 ? " +1" : " −1")}
        onPointerDown={e => hold(e, d)} onLostPointerCapture={stop} onPointerUp={stop} onPointerCancel={stop}
        onClick={e => { if (e.detail === 0) change(String(Math.max(minimum, Number(value) + d))); }}>
        {d > 0 ? "▲" : "▼"}
      </button>)}</div>
  </div>;
}

export function ProductionPlan({ settings, setSettings, plan, now, language, t, update, picker }) {
  const extra = settings.extraStages ?? [];
  const stages = [settings, ...extra];
  const stage = i => t("stage", { n: i + 1 });
  const edit = (i, key) => i === 0 ? update(key) : value => setSettings(current => ({
    ...current, extraStages: current.extraStages.map((row, j) => j === i - 1 ? { ...row, [key]: value } : row)
  }));
  const { rows, required, comparison, stop } = plan;
  const num = n => formatNumber(n, language);
  const diff = comparison?.delta;
  const early = stop < stages.length - 1;
  const missing = rows.findIndex((row, i) => !row.valid || (i < extra.length && row.end == null));
  return <div className="calculator-grid">
    <section className="production">
      <div className="heading">
        <h2>{t("plan")}</h2>
        <div className="actions">
          {extra.length > 0 && <button onClick={() => update("extraStages")(extra.slice(0, -1))}>− {t("remove")}</button>}
          {extra.length < 2 && <button className="add" onClick={() => update("extraStages")([...extra, {
            pitchSeconds: INITIAL_SETTINGS.pitchSeconds, remainingQuantity: "", changeMinutes: "0"
          }])}>＋ {t("add")}</button>}
        </div>
      </div>
      <div className="runs">
        <div className="row labels"><span/><span>{t("pitch")}</span><span>{t("remaining")}</span><span>{t("start")}</span><span>{t("finish")}</span></div>
        {stages.map((row, i) => <Fragment key={i}>
          {i > 0 && <div className="change">
            <label htmlFor={"change"+i}>{t("change")}</label>
            <Field id={"change"+i} label={stage(i-1)+" → "+stage(i)+" "+t("change")} value={row.changeMinutes}
              change={edit(i,"changeMinutes")} unit={t("minutes")} />
          </div>}
          <div className="row run">
            <strong>{stage(i)}</strong>
            <Field id={i ? "pitch"+i : "pitch"} label={stage(i)+" "+t("pitch")} value={row.pitchSeconds}
              change={edit(i,"pitchSeconds")} unit={t("seconds")} pitch />
            <Field id={i ? "remaining"+i : "remaining"} label={stage(i)+" "+t("remaining")} value={row.remainingQuantity}
              change={edit(i,"remainingQuantity")} unit={t("charges")} />
            <b className="start"><small>{t("start")} </small>{clock(now, rows[i].start)}</b>
            <b className="end"><small>{t("finish")} </small>{clock(now, rows[i].end)}</b>
          </div>
        </Fragment>)}
      </div>
      <div className="summary">
        <div><label htmlFor="check">{t("extraInspection")}</label>
          <Field id="check" label={t("extraInspection")} value={settings.checkMinutes} change={update("checkMinutes")} unit={t("minutes")} /></div>
        <div>{t("total")}<b className="start">{duration(plan.duration)}</b></div>
        <div>{t("expectedFinish")}<b className="end">{clock(now, plan.duration)}</b></div>
      </div>
    </section>
    <section className="result">
      <div className="heading"><h2>{t("targetCharge")}</h2></div>
      <TimePicker {...picker} t={t} />
      <div className="needed">{t("requiredCharges")}
        <div><strong>{required ? num(required.quantity) : "—"}</strong> {t("charges")}</div>
        {missing >= 0 && <small>{t("missing", {
          stage: stage(missing), field: t(rows[missing].valid ? "remaining" : "pitch")
        })}</small>}
        {required && extra.length > 0 && <div className="split">{required.counts.map((n,i) =>
          <span key={i}>{stage(i)} {i > stop ? t("skip") : num(n)+" "+t("charges")}</span>)}</div>}
      </div>
      {early && <div className="stop">{t("stop",{stage:stage(stop), n:required.counts[stop]})}</div>}
      {comparison && <div className={"variance "+comparison.tone}>
        {!early && stage(stop)+" "}{diff === 0 ? t("exact") : t(diff > 0 ? "shortage" : "excess",{n:num(Math.abs(diff))})}
      </div>}
      <div className="weight">{t(comparison ? "difference" : "additionalProduction")}
        <div><b>{required ? (comparison ?? required).tons.toFixed(1) : "—"}</b> ton</div>
      </div>
    </section>
  </div>;
}
