import { Fragment, useState } from "react";
import { formatTime,formatNumber } from "../src/domain/format.js";
import { run } from "../src/domain/timeline.js";
import { Field } from "../src/components/Field.jsx";
import { ToggleSwitch } from "../src/components/ToggleSwitch.jsx";
import { TimePicker } from "../src/components/TimePicker.jsx";

const pad=n=>String(n).padStart(2,"0");
export const clock=stamp=>{
  if(stamp==null)return "—";
  const d=new Date(Math.round(stamp)*1000);
  return formatTime(d.getHours(),d.getMinutes())+":"+pad(d.getSeconds());
};
function duration(n){
  if(n==null)return "—";
  n=Math.round(n);
  return formatTime(Math.floor(n/3600),Math.floor(n/60)%60)+":"+pad(n%60);
}

export function ProductionPlan({plan,lang,t,now,base,modify,target,setTarget,lotSummary}) {
  const {rows,quantity,delta,stop,missing}=plan;
  const [removed,setRemoved]=useState(null);
  function removeLast(){
    modify(s=>{
      if (s.rows.length===1) return s;
      setRemoved(s.rows.at(-1));
      return {...s,rows:s.rows.slice(0,-1)};
    });
  }
  function append(row){
    setRemoved(null);
    modify(s=>s.rows.length<3?{...s,rows:[...s.rows,row]}:s);
  }
  const undoText={ko:"삭제 취소",en:"Undo removal",zh:"撤销删除",id:"Urungkan",hi:"वापस लाएँ"};
  const omitted={ko:"계산 제외",en:"Excluded",zh:"不计入",id:"Dikecualikan",hi:"शामिल नहीं"};
  const stage=i=>t("stage",{n:i+1});
  const fmt=n=>formatNumber(n,lang);
  const today=new Date(now*1000).toDateString()===plan.targetAt.toDateString();
  function edit(i,key,value){
    modify(state=>{
      const r=state.rows[i];
      if(key==="pitch"||key==="qty"){r.credit=0;if(key==="qty"||value==="")r.started=null;}
      if(key==="check")r.checked=0;
      if(key==="change"){r.changed=0;r.started=null;}
      r[key]=value;
      if(r.finished!=null){r.finished=null;r.started=null;}
      for(const later of state.rows.slice(i+1)){later.started=null;later.finished=null;}
      return state;
    });
  }
  function field(i,key,label,unit){
    const r=rows[i];
    return <Field id={(key==="qty"?"remaining":key)+(i||"")} value={r[key]} change={value=>edit(i,key,value)}
      label={stage(i)+" "+t(label)} unit={t(unit)} pitch={key==="pitch"}/>;
  }
  const early=quantity!=null && stop<plan.length-1 && rows[stop].mode!=="done";
  return (
        <div className="calculator-grid">
          <section className="production">
            <div className="heading">
              <h2>{t("plan")}</h2>
              <div className="auto">{t("auto")}<ToggleSwitch label={t("auto")} checked={base.auto}
                onChange={()=>modify(s=>({...s,auto:!s.auto}))}/></div>
              <div className="actions">
                <button className="remove" disabled={rows.length===1} onClick={removeLast}>− {t("remove")}</button>
                <button className="add" disabled={rows.length===3} onClick={()=>append(run())}>＋ {t("add")}</button>
              </div>
            </div>
            <div className="runs">
              <div className="row labels"><span/><span>{t("pitch")}</span><span>{t("remaining")}</span><span>{t("extraInspection")}</span><span>{t("start")}</span><span>{t("finish")}</span></div>
              {rows.map((r,i)=><Fragment key={i}>
                {i>0 && <div className={"change "+(r.mode==="changing"?"active":"")}>
                  <label htmlFor={"change"+i}>{t("change")}</label>
                  {field(i,"change","change","minutes")}
                  {r.mode==="changing" && <strong>{duration(r.changeLeft).replace(/^00:/,"")}</strong>}
                </div>}
                <div className={"row run "+r.mode}>
                  <strong>{stage(i)}{r.mode && r.mode!=="changing" && <em>{t(r.mode)}{r.mode==="checking" && <span> {duration(r.checkLeft).replace(/^00:/,"")}</span>}</em>}</strong>
                  {field(i,"pitch","pitch","seconds")}
                  {field(i,"qty","remaining","charges")}
                  <div className={"inspect "+(!Number(r.check)?"zero":"")}>{field(i,"check","extraInspection","minutes")}</div>
                  <b className="start"><small>{t("start")} </small>{clock(r.begin)}</b>
                  <b className="end"><small>{t("finish")} </small>{clock(r.finish)}</b>
                </div>
              </Fragment>)}
              {removed && <button className="pc-restore-pitch" type="button" onClick={()=>append(removed)}>
                ↶ {stage(rows.length)} {undoText[lang]}{removed.qty!=="" && " · "+removed.qty+" "+t("charges")}
              </button>}
            </div>
            <div className="summary">
              <div>{t("remainingTime")}<b className="start">{duration(plan.duration)}</b></div>
              <div><span>{t("expectedFinish")} {plan.inspection>0 && <small>{t("included")} {Math.ceil(plan.inspection/60)}{t("minutes")}</small>}</span>
                <b className="end">{clock(plan.finish)}</b></div>
            </div>
          </section>
          <section className="result">
            <div className="heading"><h2>{t("targetCharge")}</h2></div>
            <TimePicker target={target} day={t(today?"today":"tomorrow")} onChange={setTarget} t={t}/>
            <div className="needed">{t("requiredCharges")}
              <div><strong>{quantity==null?"—":fmt(quantity)}</strong> {t("charges")}</div>
              {lotSummary!==undefined && <div className="lot-slot">{lotSummary}</div>}
              {missing && <small>{t("missing",{stage:stage(missing.i),field:t(missing.key)})}</small>}
              {quantity!=null && plan.length>1 && <div className="split">{rows.slice(0,plan.length).map((r,i)=>
                <span key={i}>{stage(i)} {r.mode==="done" && !r.needed?t("done"):i>stop?t("skip"):fmt(r.needed)+" "+t("charges")}</span>)}</div>}
            </div>
            {plan.estimated && !missing && <div className="estimate">{t("estimate",{stage:stage(plan.length-1)})} · {rows.slice(plan.length).map((_,i)=>stage(plan.length+i)).join(", ")} {omitted[lang]}</div>}
            {early && <div className="stop">{t("stop",{stage:stage(stop),n:rows[stop].needed})}</div>}
            {delta!=null && <div className={"variance "+plan.tone}>{!early && stage(quantity ? stop : rows.length-1)+" "}{delta===0?t("exact"):t(delta>0?"shortage":"excess",{n:fmt(Math.abs(delta))})}</div>}
            <div className="weight">{t(delta==null?"additionalProduction":"difference")}
              <div><b>{quantity==null?"—":(Math.abs(delta??quantity)*1.8).toFixed(1)}</b> ton</div>
            </div>
          </section>
        </div>
  );
}
