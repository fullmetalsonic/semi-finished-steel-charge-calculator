import { calculateRequired, varianceTone } from "./calculator.js";

export function run(pitch = 88, qty = "", check = 0, change = 0) {
  return { pitch: String(pitch), qty: String(qty), check: String(check), change: String(change),
    credit: 0, checked: 0, changed: 0, started: null, finished: null };
}

// All offsets are seconds. Keep the partial piece and partial minute on pauses.
export function planLength(rows) {
  const empty=rows.findIndex(r=>r.qty==="");
  return empty<0 ? rows.length : Math.max(1,empty);
}

export function advance(state, now) {
  let dt = state.auto ? Math.max(0,now-state.at) : 0;
  let cursor = now-dt;
  let blocked = false;
  const length=planLength(state.rows);
  const rows = state.rows.map((original,index) => {
    const r = {...original};
    if (index>=length || blocked || r.finished != null) return r;
    // Paused runs follow the clock. Resume from the new anchor, keeping partial progress.
    if (!state.auto) r.started = null;
    function consume(seconds) {
      const used = Math.min(dt,Math.max(0,seconds));
      dt -= used;
      cursor += used;
      return used;
    }
    function delay(key,partial) {
      const left = Number(r[key])*60-r[partial];
      const remaining = left-consume(left);
      if (r[key] !== "") r[key]=String(Math.ceil(remaining/60));
      r[partial] = Number(r[key])*60-remaining;
      return remaining;
    }
    if (delay("change","changed") > 0 || !Number(r.pitch) || r.qty === "") {
      blocked = true;
      return r;
    }
    if (state.auto) r.started ??= cursor;
    const seconds = Number(r.pitch)*Number(r.qty)-r.credit;
    const left = Math.max(0,seconds-consume(seconds));
    if (r.credit || left !== seconds) r.qty = String(Math.ceil(left/Number(r.pitch)-1e-10) || 0);
    r.credit = Math.max(0,Number(r.qty)*Number(r.pitch)-left);
    if (Number(r.qty)>0 || delay("check","checked")>0) blocked=true;
    else if (state.auto) r.finished=cursor;
    return r;
  });
  return {...state,at:now,rows};
}

export function forecast(state, now, target) {
  const time = calculateRequired({targetHour:target.hour,targetMinute:target.minute,
    now:new Date(now*1000),pitchSeconds:1,checkMinutes:0});
  const length=planLength(state.rows);
  const estimated=length<state.rows.length;
  let offset=0, missing=null, stop=0;
  const rows = state.rows.map((r,i) => {
    if (i>=length) return {...r, pending:true, mode:"", needed:0, checkLeft:0, begin:null, finish:null};
    const change = r.change*60-r.changed;
    const check = r.check*60-r.checked;
    const start = offset == null ? null : offset+change;
    const end = start == null || r.qty === "" || !Number(r.pitch) ? null :
      start + r.qty*r.pitch - r.credit + check;
    if (!(Number(r.pitch)>=1))
      missing ??= {i, key:"pitch"};
    const capacity = Math.max(0,Math.floor((time.availableSeconds-start-check+r.credit)/Number(r.pitch)+1e-10));
    const needed = i===length-1 ? capacity : Math.min(capacity,Number(r.qty));
    if (needed>0) stop=i;
    const active = state.auto && offset===0 && r.finished==null && start!=null;
    const mode = !state.auto ? "" : r.finished!=null ? "done" : !active ? "" :
      change>0 ? "changing" : end==null ? "" : Number(r.qty)>0 ? "running" : check>0 ? "checking" : "";
    offset=end;
    return {...r,mode,needed,checkLeft:check,changeLeft:change,
      begin:r.started ?? (start==null?null:now+start), finish:r.finished ?? (end==null?null:now+end)};
  });
  const quantity = missing ? null : rows.reduce((n,r)=>n+r.needed,0);
  const delta = offset==null || missing || estimated ? null : quantity-rows.reduce((n,r)=>n+Number(r.qty),0);
  return {rows,length,estimated,missing,quantity,delta,stop,tone:varianceTone(delta),targetAt:time.targetAt,
    duration:offset, finish:rows[length-1].finish, inspection:rows.reduce((n,r)=>n+r.checkLeft,0)};
}

export function restorePlan(settings, at) {
  if (settings.timeline?.rows?.length) return settings.timeline;
  const stages = [settings,...(settings.extraStages ?? [])];
  return {at, auto:true, rows:stages.map((s,i)=>run(
    s.pitchSeconds || 88, s.remainingQuantity ?? "",
    i===stages.length-1 ? settings.checkMinutes : 0, s.changeMinutes || 0
  ))};
}

// The native service advances this snapshot even when WebView timers are suspended.
export function alarmSnapshot(base) {
  return JSON.stringify({
    at:base.at, auto:base.auto,
    rows:base.rows.slice(0,planLength(base.rows)).map(r=>[
      Number(r.pitch),Number(r.qty),r.change*60-r.changed,r.check*60-r.checked,r.credit
    ])
  });
}
