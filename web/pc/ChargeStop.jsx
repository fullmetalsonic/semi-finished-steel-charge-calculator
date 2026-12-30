import {useLayoutEffect,useRef,useState} from "react";
import {chargeTail, rowId, stopDistance, stopForecast, capacity} from "./lotProgress.js";
import {parseCount,localDay} from "./lotSchedule.js";
import {clock} from "./ProductionPlan.jsx";

const fmt=new Intl.NumberFormat("ko-KR").format;
function time(at,now) {
  if (at==null) return "—";
  const days=localDay(at)-localDay(now);
  return (days===0?"":days===1?"내일 ":days===-1?"어제 ":days<0?(-days)+"일 전 ":days+"일 후 ")+clock(at);
}
function difference(seconds) {
  if (!seconds) return "정시";
  const t=Math.abs(seconds);
  return (t>=60?Math.floor(t/60)+"분":"")+(t%60?(t>=60?" ":"")+t%60+"초":"")+(seconds>0?" 늦음":" 빠름");
}

function projection(plan,now,point,distance,running) {
  const {finish,stopAt,planned}=stopForecast(plan,now,point,distance);
  const delta=point.comparison?point.comparison.delta:plan.quantity==null?null:distance-plan.quantity;
  const target=point.comparison?.target??plan.targetAt.getTime()/1000;
  const diff=delta==null?"—":delta===0?"본수 일치":fmt(Math.abs(delta))+(delta>0?"본 초과":"본 부족");
  const paused=distance>0 && (!running || point.anchor==null);
  const note=paused?"자동차감 대기 중 · 재개 시각에 따라 달라집니다.":
    distance>planned?"계산기 잔량 이후는 마지막 피치로 예상합니다. 자동 진행에는 잔량 입력이 필요합니다.":"";
  return {finish:time(finish,now),stop:time(stopAt,now),diff,offset:finish==null?"—":difference(finish-target),note};
}

export function StopDialog({items,point,plan,now,running,onSave,onCancel,onClear}) {
  const dialog=useRef(null);
  const tail=chargeTail(items,point);
  const initial=point.reservation??tail;
  const [choice,setChoice]=useState(null);
  const {id,value}=choice??{id:initial?.id,value:String(initial?.through??"")};
  const setValue=value=>setChoice({id,value});
  const [error,setError]=useState("");
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  const start=items.findIndex(r=>String(r.order)===point.start);
  const options=[];
  for (let i=start;i>=0 && i<items.length;i++) {
    const r=items[i];
    if (i>start && items[i-1].order+1!==r.order) break;
    if (r.count && (i!==start || Number(point.remaining)>0)) options.push(r);
  }
  const row=options.find(r=>rowId(r)===id);
  const last=items.find(r=>rowId(r)===tail?.id);
  const through=parseCount(value);
  const end={id,through};
  const distance=stopDistance(items,point,end);
  const valid=distance>0 && !!row && !point.stop;
  const wait=distance>(point.load??capacity);
  const preview=valid && projection(plan,now,{...point,comparison:null},distance,running);
  const message=!row?"현재 추출 위치가 바뀌었습니다. LOT를 다시 선택하세요.":
    !valid?(distance==null?"1~"+fmt(row.count)+"본 사이로 입력하세요.":"이미 추출한 위치입니다. 다음 본부터 지정하세요."):error;
  function select(next) {
    setChoice({id:next,value:String(next===tail?.id?tail.through:options.find(r=>rowId(r)===next).count)});
    setError("");
  }
  function submit(e) {
    e.preventDefault();
    if (!valid) return;
    try { onSave(end,wait); } catch (err) {setError(err.message);}
  }
  return <dialog ref={dialog} className="lot-add-dialog stop-dialog" aria-labelledby="stop-title" onCancel={onCancel}>
    <form autoComplete="off" onSubmit={submit}>
      <h2 id="stop-title">{point.reservation?"중지 예약 수정":"장입 중지 설정"}</h2>
      <div className="stop-tail">현재 장입 위치(추정) <strong>{last?last.order+"번 · "+last.lot+" · "+fmt(tail.through)+"본까지":"—"}</strong></div>
      <label>마지막 장입 LOT
        <select name="endLot" value={row?id:""} onChange={e=>select(Number(e.target.value))}>
          {!row && <option value="" disabled>LOT 선택</option>}
          {options.map(r=><option value={rowId(r)} key={rowId(r)}>{r.order}번 · {r.lot} · {fmt(r.count)}본</option>)}
        </select>
      </label>
      <div className="stop-count">
        <label htmlFor="through">마지막 장입 본수 (행 전체 중 몇 본까지)</label>
        <input id="through" name="through" type="number" inputMode="numeric" min="1" max={row?.count} step="1"
          required value={value} onChange={e=>{setValue(e.target.value);setError("");}}/>
        <span>/ {row?fmt(row.count):"—"}본</span>
        <button type="button" disabled={!row} onClick={()=>{setValue(String(row.count));setError("");}}>전량</button>
      </div>
      {message && <p role="alert" className="lot-warning">{message}</p>}
      {preview && <div className="stop-preview">
        <strong>{wait?"중지 예약 · "+fmt(distance-(point.load??capacity))+"본 더 장입":"즉시 중지 · 로내 "+fmt(distance)+"본"}</strong>
        <dl>
          <dt>장입 중지 예상</dt><dd>{wait?preview.stop:"지금"}</dd>
          <dt>최종 추출 완료 예상</dt><dd>{preview.finish}</dd>
          <dt>목표 대비</dt><dd>{preview.diff} · {preview.offset}</dd>
        </dl>
        {preview.note && <p>{preview.note}</p>}
      </div>}
      <p className="stop-hint">계산기에서만 적용됩니다. 실제 설비는 제어하지 않습니다.</p>
      <div className="lot-actions">
        {point.reservation && <button type="button" className="stop-clear" onClick={onClear}>예약 취소</button>}
        <button type="button" onClick={onCancel}>닫기</button>
        <button type="submit" className="lot-stop-confirm" disabled={!valid}>{wait?(point.reservation?"예약 변경":"중지 예약"):"장입 중지"}</button>
      </div>
    </form>
  </dialog>;
}

export function StopLine({items,point,plan,now,running,onJump,onDismiss}) {
  const end=point.stop??point.reservation;
  const row=items.find(r=>rowId(r)===end.id);
  const distance=stopDistance(items,point,end);
  if (distance==null || distance<0 || !row) return null;
  const view=projection(plan,now,point,distance,running);
  return <div className="stop-line" data-pending={!!point.reservation}>
    <button type="button" title="지정한 LOT로 이동" onClick={()=>onJump(row.order)}>
      {point.stop?"장입 종료":"중지 예약"} · {row.order}번 {row.lot} · {fmt(end.through)}본까지
    </button>
    <span>{point.stop?"장입 중지":"중지 예상"} <b>{view.stop}</b></span>
    <span>{distance?"추출 완료 예상":"추출 완료"} <b>{view.finish}</b></span>
    <span>설정 목표 {time(point.comparison?.target??plan.targetAt.getTime()/1000,now).slice(0,-3)} 대비 <b>{view.diff} · {view.offset}</b></span>
    {point.arrived && <span className="stop-reached" role="alert">중지 위치 도달 · 실제 장입 확인
      <button type="button" onClick={onDismiss}>확인</button></span>}
    {view.note && <small>{view.note}</small>}
  </div>;
}
