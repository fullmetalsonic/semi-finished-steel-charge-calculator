import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { parseLots, allocateLots, parseCount, extractionAt, localDay, deadlineStatus, sizeChanged, temperatureChange } from "./lotSchedule.js";
import { clock } from "./ProductionPlan.jsx";
import { StopDialog, StopLine } from "./ChargeStop.jsx";
import { editBoundary, deletionBlock, cancelReservation, stopDistance, stopForecast, manualPosition, updateHidden, restoreLot, chooseLot, followLots, rowId, remapPosition, editLots, canUndo, furnaceLots, capacity, emptyStart, fillInitial, stopCharging, resumeCharging, correctionLimit, planRemaining } from "./lotProgress.js";
import "./lotWorkspace.css";

const tabs = ["잔량 계산기","장표 입력","장표 보기"];
const fmt = new Intl.NumberFormat("ko-KR").format;
function LotCode({lot}) {
  if (!/^[A-Za-z]{3}\d{3}$/.test(lot)) return lot;
  return <span className="lot-code">{[...lot].map((ch,i)=>
    <span key={i} data-wide={ch==="W" || ch==="M"?ch:undefined}>{ch}</span>)}</span>;
}

function Deadline({deadline,today}) {
  if (deadline===undefined) return "—";
  if (!deadline) return <span className="lot-date-error">날짜 확인</span>;
  const {tone,label}=deadlineStatus(deadline.day-today);
  return <span className="lot-deadline" data-tone={tone} data-long={label.length>6 || undefined}>
    <time dateTime={deadline.date}>{deadline.date}</time>{" "}<span>{label}</span>
  </span>;
}

function Temperature({previous,row}) {
  if (!row.temperature) return "—";
  const arrow=temperatureChange(previous,row);
  const [whole]=row.temperature.match(/^[+−-]?[\d,]+/);
  return <span className="lot-temp" data-direction={arrow==="↑"?"up":arrow?"down":undefined}
    title={arrow?"직전 "+previous.temperature+" → "+row.temperature:undefined}>
    <span>{arrow}</span><span>{whole}</span><span>{row.temperature.slice(whole.length)}</span>
  </span>;
}

function lastExtraction(plan,now,row,point) {
  if (!row.take) return "—";
  const at=point ? stopForecast(plan,now,point,row.total).finish : extractionAt(plan,now,row.total);
  if (at==null) return "—";
  const tomorrow=new Date(Math.round(at)*1000).toDateString()!==new Date(now*1000).toDateString();
  const days=tomorrow?localDay(at)-localDay(now):0;
  return (days>1?days+"일 후 ":tomorrow?"내일 ":"")+clock(at);
}

function endpoint(stop) {
  return stop.order+"번 · LOT "+stop.lot+" · 행 전체 "+fmt(stop.count)+"본 중 "+fmt(stop.through)+"본까지";
}

function describe(result) {
  if (!result || result.error) return "";
  const {stop,short,limit}=result;
  const end=stop ? endpoint(stop) : "";
  if (short) {
    const why=limit ? limit.order+"번 앞 "+limit.reason : "장표 끝";
    return (end ? end+" · " : "")+why+" · "+fmt(short)+"본 부족";
  }
  return end || "필요 본수 0본 · 계산할 구간 없음";
}

function LotSummary({result,summary,halt,onOpen}) {
  const {stop,limit,short}=result || {};
  const warning=halt ? halt+(short?" · "+fmt(short)+"본 부족":"")+" · 기준 재설정" : short ? (limit?.reason || "장표 끝")+" · "+fmt(short)+"본 부족" : "";
  const full="참고용 · "+summary+(halt?" · "+halt:"");
  // Show the complete identifier whenever it fits. Never round or truncate counts.
  const line=useRef(null);
  const [shortId,setShortId]=useState(false);
  useLayoutEffect(()=>{
    const el=line.current;
    if (!el) return;
    const fit=()=>setShortId(el.scrollWidth>el.clientWidth);
    fit();
    const observer=new ResizeObserver(fit);
    observer.observe(el);
    return ()=>observer.disconnect();
  },[full]);
  const code=Array.from(stop?.lot || "");
  const compact=code.length>5 ? code.slice(0,2).join("")+"…"+code.slice(-2).join("") : stop?.lot;
  const text=stop && endpoint(stop);
  return <button lang="ko" type="button" className={"lot-summary "+(short || halt?"lot-warning":"")}
    aria-label={full+" · 장표 보기"} title={full} onClick={onOpen}>
    {stop && <>
      <span ref={line} aria-hidden="true" className="lot-measure" data-text={text}/>
      <span className={"lot-endpoint"+(shortId?" lot-compact":"")}>{shortId
        ? <>{stop.order}번 · <bdi>{compact}</bdi> · 행 {fmt(stop.count)}본 중 {fmt(stop.through)}본까지</>
        : text}</span>
    </>}
    {warning && <span className="lot-detail">{warning}</span>}
    {!stop && !short && !halt && <span>필요 본수 0본 · 계산할 구간 없음</span>}
  </button>;
}

// Device class, never viewport width. Treat mobile desktop modes conservatively.
export function isLotDesktop(nav,host) {
  const ua=nav.userAgent;
  const platform=nav.userAgentData?.platform || nav.platform || "";
  if (host.AndroidBridge || nav.userAgentData?.mobile ||
      /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle|Windows Phone|HarmonyOS/i.test(ua+" "+platform)) return false;
  if (nav.maxTouchPoints>0 && /Mac|Linux/i.test(platform+" "+ua) && !/Windows|CrOS/i.test(ua)) return false;
  return /Windows|Macintosh|Linux|CrOS/i.test(ua) || Boolean(host.desktopBridge);
}

export function LotWorkspace({enabled,plan,now,progress,header,children}) {
  if (!enabled) return <>
    <header className="app-header">{header}</header>
    <main className="app-main">{children()}</main>
  </>;
  return <DesktopLots {...{plan,now,progress,header,children}}/>;
}

function LotRemaining({position,max,value,onChange,estimated,onStep,onCommit,onCancel,initial}) {
  const label=estimated || initial?"LOT 예상 잔량":"LOT 잔량";
  const n=value==="" ? 0 : parseCount(value);
  const valid=position && Number.isSafeInteger(n) && n<=max;
  function step(delta) {
    if (valid) onStep(delta);
  }
  return <div className="lot-remaining">
    <label htmlFor="lot-remaining">{label}</label>
    <input id="lot-remaining" aria-label={"현재 "+label} type="text" inputMode="numeric"
      autoComplete="off" disabled={!position || initial} aria-invalid={Boolean(position && !valid)}
      placeholder={position?"0~"+max+"본":"LOT 선택"} value={value} onChange={e=>onChange(e.target.value)}
      onBlur={onCommit}
      onKeyDown={e=>{
        if (e.nativeEvent.isComposing) return;
        if (e.key==="Enter") {e.preventDefault(); e.currentTarget.blur(); return;}
        if (e.key==="Escape") {onCancel(); return;}
        if (!["ArrowUp","ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        step(e.key==="ArrowUp"?1:-1);
      }}/>
    <div className="lot-arrows">
      {[1,-1].map(d=><button key={d} type="button" aria-controls="lot-remaining"
        aria-label={label+" 1본 "+(d>0?"증가":"감소")}
        disabled={initial || !valid || (value!=="" && n===(d>0?max:0))}
        onMouseDown={e=>e.preventDefault()} onClick={()=>step(d)}>{d>0?"▲":"▼"}</button>)}
    </div>
  </div>;
}

function SplitEditor({row,min,onApply,onCancel}) {
  const [text,setText]=useState("");
  const n=parseCount(text);
  const valid=Number.isSafeInteger(n) && n>=min && n<row.count;
  return <form className="lot-editor" onSubmit={e=>{e.preventDefault();if(valid)onApply("split",n);}}
    onKeyDown={e=>{if(e.key==="Escape")onCancel();}}>
    <strong>{row.order}번 · {row.lot} · {fmt(row.count)}본</strong>
    <label>앞에 남길 본수
      <input autoFocus inputMode="numeric" autoComplete="off" value={text}
        onChange={e=>setText(e.target.value)} placeholder={min+"~"+(row.count-1)}/>
    </label>
    <span>{valid?"다음 행 "+fmt(row.count-n)+"본":min>1?"로내 "+min+"본 이상 유지":"나머지는 바로 아래 행에 추가"}</span>
    <button type="submit" disabled={!valid}>분할 적용</button>
    <button type="button" onClick={onCancel}>취소</button>
  </form>;
}

function AddLot({items,hidden,locked,notice,onApply,onCancel}) {
  const dialog=useRef(null);
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    el.querySelector("[name=lot]").focus();
    return ()=>el.close();
  },[]);
  return <dialog ref={dialog} className="lot-add-dialog" aria-labelledby="add-lot-title" onCancel={onCancel}>
    <form autoComplete="off" onSubmit={e=>{
      e.preventDefault();
      const form=e.currentTarget;
      onApply("add",Object.fromEntries(new FormData(form)),Number(form.elements.slot.value));
    }}>
      <h2 id="add-lot-title">LOT 수동 생성</h2>
      <label className="lot-wide">삽입 위치
        <select name="slot" defaultValue={items.length}>
          <option value={items.length}>{items.length?"맨 끝에 추가":"첫 번째 LOT"}</option>
          {items.map((r,i)=>!hidden.has(rowId(r)) && <option key={rowId(r)} disabled={r.order<=locked} value={i}>{r.order}번 · {r.lot} 앞</option>)}
        </select>
      </label>
      <label>LOT 번호<input name="lot" required spellCheck={false}/></label>
      <label>재질<input name="spec" required spellCheck={false}/></label>
      <label>본수<input name="count" required inputMode="numeric" placeholder="1본 이상"/></label>
      <label>주문치수 (선택)<input name="size" placeholder="예시  Ø 22"/></label>
      <label>결함등급 (선택)
        <select name="grade" defaultValue="">
          <option value="">—</option>
          {[1,2,3,4].map(n=><option key={n} value={n}>{n}</option>)}
        </select>
      </label>
      <label>추출온도 (선택)<input name="temperature" inputMode="decimal" placeholder="예시  1180 ℃"/></label>
      <label>생산기한일 (선택)<input name="deadline" type="date"/></label>
      {notice && <p className="lot-wide lot-warning" role="alert">{notice}</p>}
      <div className="lot-wide lot-actions">
        <button type="button" onClick={onCancel}>취소</button>
        <button type="submit">LOT 추가</button>
      </div>
    </form>
  </dialog>;
}

function DesktopLots({plan,now,progress,header,children}) {
  const {quantity}=plan;
  const today=localDay(now);
  const [tab,setTab]=useState(0);
  const [items,setItems]=useState([]);
  const [history,setHistory]=useState([]);
  const [selected,setSelected]=useState(new Set());
  const [picked,setPicked]=useState(new Set());
  const [editor,setEditor]=useState(null);
  const [moved,setMoved]=useState(null);
  const returnFocus=useRef(null);
  useEffect(()=>{
    if (!moved) return;
    const timer=setTimeout(()=>setMoved(null),3000);
    return ()=>clearTimeout(timer);
  },[moved]);
  useLayoutEffect(()=>{
    if (!editor && returnFocus.current) {
      returnFocus.current.focus({preventScroll:true});
      returnFocus.current=null;
    }
  },[editor]);
  const [draft,setDraft]=useState(null);
  const [previousLot,setPreviousLot]=useState(null);
  const [feedback,setFeedback]=useState("");
  useEffect(()=>{
    if (!feedback) return;
    const timer=setTimeout(()=>setFeedback(""),3500);
    return ()=>clearTimeout(timer);
  },[feedback]);
  const [syncOn,setSyncOn]=useState(true);
  const [cursor,setCursor]=useState(manualPosition);
  // A partial keystroke must never become the automatic deduction baseline.
  function follow(point,done,at=Math.floor(Date.now()/1000)) {
    if (point.initial) {
      point=fillInitial(point,at,syncOn,progress.completedNow);
      if (point.initial) return point;
    }
    return followLots(items,point,done,at,progress.auto,n=>progress.completedAt(point.anchor+n,at));
  }
  const current=draft ? cursor : follow(cursor,progress.completed,now);
  const {start,remaining,anchor,halt,estimated}=current;
  const linked=anchor!=null;
  const phase=plan.rows.find(r=>r.mode && r.mode!=="done")?.mode;
  const wait=linked && !current.initial && !halt && (!progress.auto?"계산기 일시정지":
    phase==="changing"?"사이즈 교체 중":phase==="checking"?"추가 점검 중":
    phase==="running"?"":plan.missing?"계산기 피치 입력 필요":
    plan.rows[0].qty===""?"계산기 잔량 입력 필요":"계산기 잔량 소진");
  useLayoutEffect(()=>{
    if (current!==cursor) setCursor(current);
  },[current,cursor]);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const input=useRef(null), picker=useRef(null), table=useRef(null);
  const position=useMemo(()=>items.find(r=>String(r.order)===start),[items,start]);
  const prior=position?items.indexOf(position):0;
  const hidden=useMemo(()=>new Set(current.finished),[current.finished]);
  useLayoutEffect(()=>{
    if (selected.size && [...selected].some(id=>hidden.has(id))) {
      setSelected(new Set());
      setNotice("선택한 LOT가 자동으로 숨겨져 삭제 선택을 해제했습니다.");
    }
  },[hidden,selected]);
  const deletable=items.slice(0,prior).filter(r=>!hidden.has(rowId(r)));
  const initial=current.initial;
  const stopped=current.stop;
  const reserved=current.reservation;
  const end=stopped??reserved;
  const lastCharged=end && items.find(r=>rowId(r)===end.id);
  const setting=editor?.kind==="stop";
  useLayoutEffect(()=>{
    if (setting && stopped) setEditor(null);
  },[setting,stopped]);
  const max=correctionLimit(items,current);
  const empty=stopped && start===String(lastCharged.order) && remaining==="0";
  const filling=current.gaps?.[0]?.ahead===0 && !stopped;
  const invalid=position && remaining!=="" && !(parseCount(remaining)<=max);
  const inside=useMemo(()=>invalid?new Map():furnaceLots(items,current),[items,start,remaining,halt,stopped,current.load,invalid]);
  const locked=editBoundary(items,current,inside);
  const editingBlocked=invalid || !!draft || !!previousLot || (!!position && remaining==="");
  const pickAfter=stopped ? locked : Number(start);
  const future=picked.size?items.filter(r=>r.order>pickAfter && picked.has(rowId(r))):[];
  const editable=!editingBlocked && !halt && future.length>0 && future[0].order>locked;
  const splitMin=Math.max(1,inside.get(future[0]?.order)??0);
  const splittable=!editingBlocked && !halt && future.length===1 && (editable || !end) && future[0].count>splitMin;
  const moving=editor?.kind==="move";
  const adding=editor?.kind==="add";
  const allSelected=deletable.length>0 && !picked.size && selected.size===deletable.length;
  const previous=history.at(-1);
  const undoable=canUndo(previous,current,items);
  const deleteReason=picked.size ? deletionBlock(current,future,inside,invalid) : "";
  const deleteCount=selected.size || picked.size;
  const totalInside=[...inside.values()].reduce((sum,n)=>sum+n,0);
  useLayoutEffect(()=>{
    if (picked.size!==future.length || (moving && !editable) || (editor?.kind==="split" && !splittable)) {
      setPicked(new Set());
      if (!adding && !setting) setEditor(null);
      setNotice("장입·추출 위치가 바뀌어 선택을 해제했습니다. LOT를 다시 확인하세요.");
    }
  },[picked,future.length,adding,setting,editor,moving,editable,splittable]);
  function changeSelection(id,checked,isFuture) {
    setMoved(null);
    setNotice("");
    const next=new Set(isFuture?picked:selected);
    if (checked) next.add(id);
    else next.delete(id);
    if (isFuture) setPicked(next);
    else setSelected(next);
  }
  const revealCurrent=useRef(false);
  useLayoutEffect(()=>{
    if (!revealCurrent.current) return;
    const target=revealCurrent.current;
    revealCurrent.current=false;
    if (target===true) table.current?.querySelector('[data-order="'+start+'"]')?.scrollIntoView({block:"nearest",behavior:"instant"});
    else if (moved) {
      const rows=table.current.querySelectorAll("tr[data-moved]");
      const first=rows[0],last=rows[rows.length-1];
      const bounds=table.current.getBoundingClientRect();
      const top=table.current.querySelector("thead").getBoundingClientRect().bottom;
      if (first.getBoundingClientRect().top<top || last.getBoundingClientRect().bottom>bounds.bottom)
        first.scrollIntoView({block:"start",behavior:"instant"});
    } else jump(target);
  },[items,moved]);
  function editHistory(kind,value,slot) {
    const deletingFuture=kind==="delete" && picked.size>0;
    const cancelStop=deletingFuture && !!reserved && picked.has(reserved.id);
    if (cancelStop && !window.confirm(lastCharged.order+"번 "+lastCharged.lot+" · "+reserved.through+"본까지의 중지 예약도 취소됩니다.\n선택한 "+picked.size+"개 LOT를 삭제할까요? 실행 취소 시 LOT만 복원됩니다.")) return;
    const point=follow(current,progress.completedNow());
    try {
      const undo=kind==="undo";
      if (undo && !canUndo(previous,point,items)) throw Error("현재 장입 위치에서는 이 편집을 되돌릴 수 없습니다.");
      const {next,entry,target}=undo ? {next:previous.before} :
        editLots(items,point,{kind,id:editor?.id,value,slot,ids:[...(kind==="move" || deletingFuture?picked:selected)],
          future:deletingFuture,cancelStop},history.length);
      setCursor(remapPosition(items,next,point));
      const deletion=(undo?previous.kind:kind)==="delete";
      revealCurrent.current=deletion ? !(undo?previous:entry).future : undo ? previous.first : target;
      setFeedback(deletion ? Math.abs(items.length-next.length)+"개 LOT "+(undo?"복원됨":"삭제됨") : "");
      setHistory(undo?history.slice(0,-1):[...history,entry]);
      setItems(next);
      setMoved(kind==="move"?picked:null);
      setPicked(new Set());
      setSelected(new Set());
      setEditor(null);
      setNotice(cancelStop?"예약 LOT를 삭제하고 장입 중지 예약을 취소했습니다.":"");
    } catch (e) {
      setCursor(point);
      setNotice(e.message);
    }
  }
  const result=useMemo(()=>invalid?{error:"현재 LOT 잔량은 0~"+max+"본으로 입력해 주세요."}:
    allocateLots(items,start,planRemaining(position,current),quantity),[items,start,remaining,quantity,position,stopped,max,invalid]);
  // Keep the calculator target intact. When a limit is set the table describes
  // what will actually be extracted up to that piece, even beyond the target.
  const stopCount=end && !invalid ? stopDistance(items,current,end) : null;
  const schedule=useMemo(()=>stopCount==null || stopCount<0 ? result :
    allocateLots(items,start,planRemaining(position,current),stopCount),
    [items,start,remaining,position,stopped,stopCount,result]);
  function startEmpty() {
    const next=emptyStart(items,Math.floor(Date.now()/1000));
    if (!next) {setNotice("장입할 첫 LOT와 순번을 확인하세요.");return;}
    if (start && !window.confirm("현재 장표의 "+next.start+"번부터 로내 0본으로 다시 시작할까요? 계산기 입력값은 유지됩니다.")) return;
    select(next.start,next);
    table.current?.scrollTo(0,0);
  }
  function saveStop(end,wait) {
    const nowAt=Math.floor(Date.now()/1000);
    const point=follow(current,progress.completedNow(nowAt),nowAt);
    if (point.stop) {setCursor(point);setEditor(null);return;}
    const distance=stopDistance(items,point,end);
    if ((distance>(point.load??capacity))!==wait)
      throw Error("장입 추정 위치가 바뀌었습니다. 중지 시점을 다시 확인하세요.");
    const next=stopCharging(items,point,end);
    const comparison={target:plan.targetAt.getTime()/1000,delta:quantity==null?null:distance-quantity};
    setCursor({...next,comparison,...(next.stop?{stopAt:nowAt}:{})});
    setPicked(new Set());
    setSelected(new Set());
    cancel();
  }
  function clearStop() {
    const point=follow(current,progress.completedNow());
    setCursor(point.stop?point:cancelReservation(point));
    cancel();
  }
  function toggleCharging(reset=false,trigger) {
    if (reset && !window.confirm("공로와 장입 중지 상태를 해제하고 로내 잔량을 최대 "+capacity+"본으로 설정할까요?")) return;
    if (initial) {
      const at=Math.floor(Date.now()/1000);
      const point=fillInitial(current,at,syncOn,progress.completedNow,reset);
      setCursor(point.initial && point.load<point.initial.limit ?
        {...point,initial:{...point.initial,paused:!initial.paused,at}} : point);
      return;
    }
    const at=progress.completedNow();
    const point=follow(current,at);
    if (!stopped && !reset) {
      setCursor(point);
      if (!point.stop && !point.halt) begin("stop",trigger);
      return;
    }
    setCursor(resumeCharging(items,point,at,syncOn,reset,Math.floor(Date.now()/1000)));
    setPicked(new Set());
    setEditor(null);
    setNotice("");
  }
  function setBaseline(value,enabled,at,base=current) {
    const n=parseCount(value);
    if (value==="" && base.remaining!=="" && !base.stop && !base.reservation && !base.halt)
      setPreviousLot(previousLot || base);
    const active=enabled && position && Number.isSafeInteger(n) && n<=max;
    const next={...base,...(base.gaps?{fillAt:Math.floor(Date.now()/1000)}:{}),start,remaining:value,anchor:active?at:null,estimated:Boolean(active),halt:""};
    if (next.comparison && Number.isSafeInteger(n) && n<=max && base.remaining!==value) {
      const old=stopDistance(items,base,end), revised=stopDistance(items,next,end);
      if (old!=null && revised!=null && next.comparison.delta!=null)
        next.comparison={...next.comparison,delta:next.comparison.delta+revised-old};
    }
    if (next.reservation) {
      const distance=stopDistance(items,next,next.reservation);
      if (distance==null || distance<1) {
        setNotice("예약 위치를 벗어나는 잔량입니다. 먼저 중지 예약을 취소하세요.");
        return;
      }
      if (distance<=(next.load??capacity)) {
        setCursor({...stopCharging(items,next,next.reservation),arrived:true,stopAt:Math.floor(Date.now()/1000)});
        return;
      }
    }
    if (Number.isSafeInteger(n) && n<=max) setPreviousLot(null);
    setCursor(active ? follow(next,at) : next);
  }
  function toggleLink() {
    if (previousLot) {
      const done=progress.completedNow();
      const saved=follow(previousLot,done);
      setPreviousLot({...saved,anchor:syncOn || saved.halt?null:done});
    }
    setSyncOn(!syncOn);
    if (initial) return;
    const at=progress.completedNow();
    if (syncOn) {
      setCursor({...follow(current,at),anchor:null,finished:[]});
    } else if (halt) {
      setCursor(updateHidden(items,current));
    } else {
      setBaseline(remaining,true,at);
    }
  }
  function typeRemaining(value) {
    if (!syncOn) return correct(value);
    if (!draft) {
      const point=follow(current,progress.completedNow());
      setCursor(point);
      if (point.start!==start || point.stop!==stopped || (linked && point.anchor==null)) {
        setNotice("현재 LOT가 바뀌었습니다. 잔량을 다시 확인하세요.");
        return;
      }
    }
    setDraft({value});
  }
  function commitDraft(delta=0) {
    if (!draft) return;
    const n=draft.value==="" ? 0 : parseCount(draft.value);
    const value=delta ? String(Math.max(0,Math.min(max,n+delta))) : draft.value;
    setDraft(null);
    setBaseline(value,syncOn,progress.completedNow());
  }
  function correct(value,delta=0) {
    if (draft) return commitDraft(delta);
    const at=progress.completedNow();
    const point=linked ? follow(current,at) : current;
    if (point.start!==start || point.stop!==stopped || (linked && point.anchor==null)) {
      setCursor(point);
      return;
    }
    if (delta) {
      const n=point.remaining==="" ? 0 : parseCount(point.remaining);
      value=String(Math.max(0,Math.min(max,n+delta)));
    }
    setBaseline(value,syncOn,at,point);
  }
  const summary=describe(result);
  const changedGoal=current.comparison && current.comparison.target!==plan.targetAt.getTime()/1000;
  const goal=changedGoal ? (now>=current.comparison.target?"다음 목표":"변경 목표") : "계산 목표";
  const sum=useMemo(()=>items.reduce((n,r)=>n+r.count,0),[items]);
  const missing=useMemo(()=>items.find((r,i)=>i && r.order!==items[i-1].order+1),[items]);
  const focusPanel=useRef(false);
  useLayoutEffect(()=>{
    if (!focusPanel.current) return;
    focusPanel.current=false;
    const target=tab===1?input.current:tab===2?(picker.current?.disabled?document.getElementById("lot-remaining"):picker.current):null;
    (target || document.getElementById("lot-tab-"+tab))?.focus({preventScroll:true});
  },[tab]);
  function open(n,focus=true) {
    if (tab===n) {
      if (n===1) input.current?.focus();
      return;
    }
    setEditor(null);
    setMoved(null);
    focusPanel.current=focus;
    setTab(n);
  }
  const focusRestored=useRef(false);
  useLayoutEffect(()=>{
    if (!focusRestored.current) return;
    focusRestored.current=false;
    jump(start);
    document.getElementById("lot-remaining")?.focus({preventScroll:true});
  },[current]);
  function restore() {
    const point=follow(current,progress.completedNow());
    const next=restoreLot(items,point);
    if (next===point) {
      setCursor(point);
      setNotice("장입 중지 구간이 로내 용량을 초과합니다. 장입 재개 후 복원하세요.");
      return;
    }
    focusRestored.current=true;
    select(next.start,next);
  }
  function changeLot(order) {
    const backup=previousLot || (position && !invalid && remaining!=="" && !halt ? current : null);
    select(order);
    setPreviousLot(backup);
  }
  function select(order,next=chooseLot(items,current,order)) {
    setPreviousLot(null);
    setFeedback("");
    setMoved(null);
    setDraft(null);
    setEditor(null);
    setSelected(new Set());
    setPicked(new Set());
    setCursor(next);
    setNotice("");
  }
  function clear() {
    setItems([]);
    setHistory([]);
    select("",manualPosition());
    setError("");
    input.current.value="";
  }
  function load(value) {
    input.current.value="";
    try {
      const parsed=parseLots(value);
      clear();
      if (items.length) setNotice("이전 장표와 기준점을 교체했습니다. 현재 LOT와 잔량을 다시 입력하세요.");
      setItems(parsed);
      open(2);
    } catch (e) {
      setError(e.message+(items.length?" 기존 장표와 진행 상태를 유지했습니다.":""));
    }
  }
  function key(e) {
    if (!["ArrowLeft","ArrowRight","Home","End"].includes(e.key)) return;
    e.preventDefault();
    const n=e.key==="Home"?0:e.key==="End"?2:(tab+(e.key==="ArrowRight"?1:2))%3;
    open(n,false);
    document.getElementById("lot-tab-"+n).focus();
  }
  function jump(order) {
    const tr=table.current?.querySelector('[data-order="'+order+'"]');
    tr?.scrollIntoView({block:"center",inline:"nearest"});
  }
  const ready=Boolean(result?.rows);
  const editRow=editor?.kind==="split" && items.find(r=>rowId(r)===editor.id);
  const invalidDraft=draft && draft.value!=="" && !(parseCount(draft.value)<=max);
  const cancel=()=>{
    returnFocus.current=editor?.trigger;
    setEditor(null);
    setNotice("");
  };
  const begin=(kind,trigger)=>{
    setMoved(null);
    setNotice("");
    setEditor({kind,trigger,id:kind==="split"?rowId(future[0]):null});
  };
  const addButton=<button type="button" className="lot-add" disabled={!!editor || !!initial || editingBlocked}
    title={initial?"초기 장입 완료 후 추가할 수 있습니다":"장표에 새 LOT 추가"} onClick={e=>begin("add",e.currentTarget)}>＋ 수동 생성</button>;
  function insertSide(e) {
    const rect=e.currentTarget.getBoundingClientRect();
    return e.clientY<rect.top+rect.height/2?"before":"after";
  }
  return <>
    <header className="app-header lot-header">
      {header}
      <nav className="lot-tabs" lang="ko" role="tablist" aria-label="계산기 및 장표" onKeyDown={key}>
        {tabs.map((label,n)=><button key={label} type="button" role="tab" id={"lot-tab-"+n} aria-selected={tab===n}
          aria-controls={"lot-panel-"+n} tabIndex={tab===n?0:-1} onClick={()=>open(n)}>{label}</button>)}
      </nav>
    </header>
    <main className="app-main">
      <section role="tabpanel" id="lot-panel-0" aria-labelledby="lot-tab-0" hidden={tab!==0}>
        {children(end ? <button type="button" lang="ko" className={"lot-summary lot-dual "+(result?.short || halt?"lot-warning":"")}
          title={summary+" · "+lastCharged.order+"번 "+lastCharged.lot+" "+end.through+"본까지"} onClick={()=>open(2)}>
          <span>{goal} · {halt || result?.error || (result?.short ? (result.limit?.reason || "장표 끝")+" · "+fmt(result.short)+"본 부족" :
            result?.stop ? <>{result.stop.order}번 <bdi>{result.stop.lot}</bdi> {fmt(result.stop.through)}본까지</> : summary || "계산 대기")}</span>
          <span>{reserved?"중지 예약":"장입 종료"} · {lastCharged.order}번 <bdi>{lastCharged.lot}</bdi> {fmt(end.through)}본까지</span>
        </button> : (summary || halt) && <LotSummary result={result} summary={summary} halt={halt} onOpen={()=>open(2)}/> )}
      </section>
      <section role="tabpanel" lang="ko" id="lot-panel-1" aria-labelledby="lot-tab-1" hidden={tab!==1} className="lot-panel lot-input"
        onPaste={e=>{e.preventDefault();load(e.clipboardData.getData("text/plain"));}}>
        <h2>엑셀 장표 붙여넣기</h2>
        <ol className="lot-steps">
          <li><b>전체 범위 복사</b>제목과 헤더를 포함해 Ctrl+C</li>
          <li><b>아래에 붙여넣기</b>Ctrl+V</li>
          <li><b>현재 LOT 지정</b>LOT 잔량 입력 또는 빈 로에서 시작</li>
        </ol>
        {items.length>0 && <p className="lot-warning">새로 붙여넣으면 기존 장표와 현재 LOT가 지워집니다.</p>}
        <textarea ref={input} id="lot-paste" aria-label="복사한 표" autoComplete="off" spellCheck={false} autoCorrect="off"
          onDrop={e=>e.preventDefault()} onChange={e=>{e.target.value="";setError("엑셀에서 복사한 범위를 Ctrl+V로 붙여넣으세요.");}}
          placeholder="여기에 엑셀 범위를 붙여넣으세요"/>
        {error && <p role="alert" className="lot-warning">{error}</p>}
        <p><b>Lot번호 · 재질 · 본수(G) · 장입순서</b>로 계산합니다. 주문치수·결함등급·추출온도·생산기한일은 표시용이며 편성본수(H)는 제외합니다.</p>
        <p className="lot-note">장표는 저장하거나 전송하지 않습니다. 새로고침하면 지워집니다.</p>
        {items.length>0 && <div className="lot-actions">
          <button type="button" onClick={()=>open(2)}>장표로 돌아가기</button>
          <button type="button" onClick={()=>{if(window.confirm("장표 전체와 편집 기록, 장입 중지 설정을 삭제할까요? 실행 취소할 수 없습니다.")) clear();}}>장표 전체 삭제</button>
        </div>}
      </section>
      <section role="tabpanel" lang="ko" id="lot-panel-2" aria-labelledby="lot-tab-2" hidden={tab!==2} className={items.length?"lot-panel lot-view":"lot-panel"}
        onKeyDown={e=>{if (moving && e.key==="Escape") cancel();}}>
        {setting && !stopped && <StopDialog items={items} point={current} plan={plan} now={now} running={progress.auto}
          onSave={saveStop} onClear={clearStop} onCancel={cancel}/>}
        {adding && <AddLot items={items} hidden={hidden} locked={locked} notice={notice} onApply={editHistory} onCancel={cancel}/>}
        {tab!==2 ? null : !items.length ? <>
          <h2>아직 장표가 없습니다</h2>
          <p>엑셀 장표를 붙여넣거나 아래에서 첫 LOT를 직접 추가하세요.</p>
          <div className="lot-actions"><button type="button" onClick={()=>open(1)}>장표 입력으로 이동</button>{addButton}</div>
        </> : <>
          {notice && !adding && !moving && <p role="status" className="lot-warning">{notice}</p>}
          {!editor && !notice && !!picked.size && (deleteReason || reserved && !editable) &&
            <p role="status" className="lot-note">{deleteReason}{splittable && !editable ? " 장입된 "+splitMin+"본을 남기고 분할할 수 있습니다." :
              reserved && !editable ? " 예약 구간은 이동·분할할 수 없습니다." : ""}</p>}
          {missing && !halt && missing.order!==result?.limit?.order && <p className="lot-warning">{missing.order}번 앞에 장입순서가 빠져 있습니다. 누락 구간을 넘어 계산하지 않습니다.</p>}
          <div className="lot-controls">
            <label><span>현재 LOT</span><select aria-label="현재 장입순서 · LOT" disabled={!!end || !!initial} title={reserved?"예약을 취소하면 현재 LOT를 변경할 수 있습니다":initial?"초기 장입 중":stopped?"장입 재개 후 현재 LOT를 변경할 수 있습니다":position && position.order+"번 · "+position.lot} ref={picker} autoComplete="off" value={start} onChange={e=>changeLot(e.target.value)}>
              <option value="">현재 LOT 선택</option>
              {items.map(r=>!hidden.has(rowId(r)) && <option key={rowId(r)} value={r.order}>{r.order}번 · {r.lot}</option>)}
            </select></label>
            <LotRemaining position={position} max={max} initial={!!initial} value={initial?String(inside.get(position.order)??0):draft?.value??remaining} estimated={estimated}
              onChange={typeRemaining} onCommit={()=>commitDraft()} onCancel={()=>setDraft(null)} onStep={d=>correct(null,d)}/>
            <button type="button" className="lot-link" role="switch" aria-checked={syncOn}
              aria-label="자동차감 연동" onClick={toggleLink}
              title={syncOn?"현재 위치와 잔량을 유지하고 연동을 끕니다":"현재 LOT와 잔량을 기준으로 계산기 완료 본수를 차감합니다"}>
              자동차감 연동 <span data-wait={!!wait}>{wait?"대기":syncOn?"ON":"OFF"}</span>
            </button>
            <div className="lot-required">{changedGoal?goal+" 본수":"필요 본수"}<strong>{quantity==null?"—":fmt(quantity)+"본"}</strong></div>
            <div className="lot-furnace">
              <span className="lot-legend" title="장표와 추출 진행 기준 추정치">로내 전체 잔량 <b>{inside.size || empty || halt || current.load===0 ? totalInside:"—"}</b> / {capacity}본</span>
              <button type="button" className="lot-charge" disabled={(initial?current.load===initial.limit:!inside.size && !empty) || !!editor || invalid}
                data-pending={!!reserved} title={initial?"초기 장입 일시정지 또는 재개":reserved?"중지 예약 수정 또는 취소":stopped?"한 본 추출 시 한 본 장입 · 공로 도착 후 분당 한 본 보충":"마지막으로 장입할 LOT와 본수를 지정합니다"}
                onClick={e=>toggleCharging(false,e.currentTarget)}>{stopped || initial?.paused?"장입 재개":reserved?"중지 예약 중":"장입 중지"}</button>
            </div>
            <div className="lot-actions lot-jumps" role="group" aria-label="장표 편집">
              <button type="button" className="lot-move" disabled={!editable || !!editor || !items.some(r=>r.order>locked && !picked.has(rowId(r)))} onClick={e=>begin("move",e.currentTarget)}>이동{future.length>1?" ("+future.length+")":""}</button>
              <button type="button" className="lot-split" disabled={!splittable || !!editor} onClick={e=>begin("split",e.currentTarget)}>분할</button>
              <button type="button" className="lot-delete" disabled={!deleteCount || !!deleteReason || !!editor || editingBlocked} onClick={()=>editHistory("delete")}
                title={deleteReason || "선택한 완료 또는 미장입 LOT를 삭제합니다"}>삭제{deleteCount?" ("+deleteCount+")":""}</button>
              <button type="button" className="lot-undo" disabled={!undoable || !!editor || !!initial || editingBlocked} onClick={()=>editHistory("undo")}
                aria-label="실행 취소" title={previous && !undoable?"현재 장입 위치에서는 이 편집을 되돌릴 수 없습니다.":"마지막 장표 편집 취소"}><span aria-hidden="true">↶ </span>실행 취소</button>
              {moving && <div className="lot-moving">
                <div role="status" className={notice?"lot-warning":""}>
                  {notice || <><strong>{future.length}개 LOT 이동</strong><br/>행 위·아래의 파란 선 클릭</>}
                </div>
                <button type="button" autoFocus onClick={cancel} aria-keyshortcuts="Escape"
                  title="선택은 유지하고 이동을 취소합니다 (Esc)">이동 취소</button>
              </div>}
            </div>
          </div>
          {editRow && <SplitEditor row={editRow} min={splitMin} onApply={editHistory} onCancel={cancel}/>}
          {invalidDraft && <p role="alert" className="lot-warning">LOT 잔량은 0~{max}본으로 입력하세요.</p>}
          {!draft && result?.error && <p role="alert" className="lot-warning">{result.error}</p>}
          {previousLot && <div className="lot-actions">
            <button type="button" onClick={()=>{focusRestored.current=true;select(previousLot.start,follow(previousLot,progress.completedNow()));}}>
              이전 기준 복구 · {previousLot.start}번 {items.find(r=>String(r.order)===previousLot.start)?.lot}
            </button>
          </div>}
          {!result && (!notice || moving || adding) && !halt && !draft && <p className="lot-note">{quantity==null?"잔량 계산기에서 필요 본수를 확인하세요.":position?"현재 LOT 잔량을 입력하세요.":"현재 장입순서와 LOT를 선택하세요."}</p>}
          {draft && !invalidDraft && <p role="status" className="lot-note">LOT 잔량 입력 중 · Enter 또는 다른 곳을 클릭하면 반영됩니다. Esc로 취소</p>}
          {!draft && halt && !ready && <p role="alert" className="lot-warning">{halt} · 기준점 재설정 필요</p>}
          {!draft && ready && <div role="status" className={"lot-outcome "+(result.short || halt?"lot-warning":"")}>
            {halt ? <><strong>{halt}{result.short?" · "+fmt(result.short)+"본 부족":""}</strong>
              <span>현재 LOT와 잔량을 다시 지정하세요.</span></> :
              <><strong>{end && goal+" · "}{summary}</strong><span>{end && stopCount!=null ?
                "중지 기준 추출 예정 "+fmt(stopCount)+"본" : <>{initial && (current.load===initial.limit?"장표 범위 끝 · ":initial.paused?"초기 장입 중지 · ":"초기 장입 · 추출 대기 · ")}총 추출 예정 {fmt(result.total)}본{result.stop?" · 마지막 LOT 잔여 "+fmt(result.stop.left)+"본":""}</>}</span></>}
          </div>}
          {end && <StopLine items={items} point={current} plan={plan} now={now} running={progress.auto} onJump={jump}
            onDismiss={()=>setCursor({...current,arrived:false})}/>}
          <div className="lot-table" ref={table}>
            <table aria-label="장입순서별 추출 계획">
              <thead><tr>
                <th scope="col" className="lot-pick">
                  <input type="checkbox" aria-label="현재 LOT 이전 전체 선택" title="현재 LOT 이전 전체 선택"
                    disabled={!deletable.length || !!editor || !!initial || !!picked.size} checked={allSelected} ref={el=>{if(el) el.indeterminate=!picked.size && selected.size>0 && !allSelected;}}
                    onChange={e=>{setPicked(new Set());setSelected(new Set(e.target.checked?deletable.map(rowId):[]));}}/>
                </th>
                <th scope="col"><div className="lot-order"><span>순서</span></div></th>
                {["주문치수","LOT","재질","결함등급","추출온도","본수","추출 예정(본)","마지막 추출 시각","잔여 본수","생산기한일"].map(v=><th key={v} scope="col">{v}</th>)}</tr></thead>
              <tbody>{(schedule?.rows??items).map((r,i)=>{
                if (hidden.has(rowId(r))) return null;
                const first=String(r.order)===start, last=r.order===result?.stop?.order;
                const used=schedule?.rows && (first || r.take>0);
                const changed=i>0 && r.spec!==items[i-1].spec;
                const newSize=sizeChanged(items[i-1],r);
                const destination=moving && r.order>locked && !picked.has(rowId(r));
                const boundary=result?.limit?.order===r.order;
                return <tr key={rowId(r)} data-order={r.order} data-moved={moved?.has(rowId(r)) || undefined}
                  {...(destination && {
                    tabIndex:0, "data-insert":"before",title:"행 위쪽은 앞에, 아래쪽은 뒤에 삽입 · Enter 앞 / Shift+Enter 뒤",
                    onMouseMove:e=>{e.currentTarget.dataset.insert=insertSide(e);},
                    onClick:e=>editHistory("move",null,i+Number(insertSide(e)==="after")),
                    onKeyDown:e=>{if (e.key==="Enter") {e.preventDefault();editHistory("move",null,i+Number(e.shiftKey));}}
                  })} data-inside={inside.get(r.order)} className={[boundary && "lot-limit",first && "lot-start",last && "lot-end",r.state==="before" && "lot-before"].filter(Boolean).join(" ")}>
                  <td className="lot-pick">
                    <input type="checkbox" aria-label={r.order+(i<prior?"번 삭제 선택":i===prior?"번 현재 LOT":r.order<=pickAfter?"번 장입 완료":inside.has(r.order)?(inside.get(r.order)<r.count && !end?"번 부분 장입 · 분할 선택":"번 로내 LOT · 편집 제한"):reserved && r.order<=locked?"번 예정 LOT 삭제 선택":"번 이동·분할·삭제 선택")}
                      disabled={!position || !!initial || i===prior || !!editor || (i<prior && picked.size>0) || (i>prior && (r.order<=pickAfter || selected.size>0))}
                      checked={selected.has(rowId(r)) || picked.has(rowId(r))} onChange={e=>changeSelection(rowId(r),e.target.checked,i>prior)}/>
                  </td>
                  <td><div className="lot-order">
                    <span>{r.order}</span>
                    <span className="lot-markers">
                      {first && <span className="lot-current">현재</span>}
                      {last && <span className={result.short?"lot-short":"lot-target"}>{result.short?"마지막":"목표"}</span>}
                      {boundary && <span>중단</span>}
                      {r.order===lastCharged?.order && <span className="stop-marker" data-pending={!!reserved}
                        title={end.through+"본까지"}>{reserved?"중지 예약":"장입 종료"}</span>}
                    </span>
                  </div></td>
                  <td>{newSize?<span className="lot-size-change">{r.size}</span>:r.size??"—"}</td>
                  <th scope="row"><LotCode lot={r.lot}/></th>
                  <td className={changed?"lot-spec is-changed":"lot-spec"}>{r.spec}</td>
                  <td>{r.grade??"—"}</td>
                  <td><Temperature previous={items[i-1]} row={r}/></td>
                  <td>{fmt(r.count)}</td><td>{used?fmt(r.take):"—"}</td><td title={r.take?"이 행의 추출 예정분 중 마지막 본을 꺼낼 예상 시각":undefined}>{initial?"—":lastExtraction(plan,now,r,end?current:null)}</td><td>{used?fmt(r.left):"—"}</td>
                  <td><Deadline deadline={r.deadline} today={today}/></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <div className="lot-foot lot-note">
            {addButton}
            <button type="button" className="lot-restore" disabled={!hidden.size || !!editor || !!reserved}
              title="추출 완료 후 20본이 더 지나면 숨깁니다. 복원한 LOT의 실제 잔량을 입력하세요." onClick={restore}>이전 LOT 복원 ({hidden.size})</button>
            <b role="status">전체 {fmt(items.length)}행 · 합계 {fmt(sum)}본{feedback && <span className="lot-feedback">{feedback}</span>}</b>
            <div className="lot-actions lot-nav">
              <button type="button" disabled={!start} onClick={()=>jump(start)}>현재 줄</button>
              <button type="button" disabled={!result?.stop} onClick={()=>jump(result.stop.order)}>{result?.short?"마지막 줄":"목표 줄"}</button>
            </div>
            <span className="lot-state">{initial ? current.load===initial.limit ? "장표 범위 끝 · 초기 장입 멈춤" :
              initial.paused ? "초기 장입 중지" : "초기 장입 · 다음 "+(60-initial.credit)+"초" : empty ? "로내 추정 0본 · 장입 재개 대기" : halt ? "기준점 재설정 필요" : linked ? (wait && (!filling || !progress.auto)?wait+" · 연동 대기":filling?"분당 1본 보충 · 다음 "+(60-(current.credit??0))+"초":current.gaps && !stopped?"공로 도착까지 "+current.gaps[0].ahead+"본":"추출 진행에 따라 자동 차감") :
              syncOn?"연동 대기 · LOT 잔량 입력 후 시작":estimated?"연동 꺼짐 · LOT 예상 잔량 고정":"현재 LOT 입력값 · 이후 G열 본수"}</span>
            <span className="lot-disclaimer">계획 검토용 · 실제 장입 지시로 사용 금지</span>
            <div className="lot-actions lot-setup">
              <button type="button" className="lot-empty" disabled={!!editor || !!reserved} title="장표 처음부터 분당 1본씩 장입" onClick={startEmpty}>빈 로에서 시작</button>
              <button type="button" className="lot-reset" disabled={!!reserved || (!initial && !stopped && !current.gaps) || !!editor || invalid || remaining===""}
                title="공로가 모두 빠졌을 때 장입 중지를 해제하고 최대 56본으로 복원"
                onClick={()=>toggleCharging(true)}>만로 설정 ({capacity}본)</button>
            </div>
          </div>
        </>}
      </section>
    </main>
    {tab!==2 && current.arrived && <div role="alert" className="stop-alert">
      <strong>중지 예정 위치 도달</strong>
      <span>{lastCharged.order}번 · {lastCharged.lot} · {fmt(stopped.through)}본까지</span>
      <span>실제 장입 상태를 확인하세요.</span>
      <button type="button" onClick={()=>open(2)}>장표 보기</button>
      <button type="button" onClick={()=>setCursor({...current,arrived:false})}>확인</button>
    </div>}
  </>;
}
