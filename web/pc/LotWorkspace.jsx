import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { parseLots, allocateLots, parseCount, extractionAt } from "./lotSchedule.js";
import { clock } from "./ProductionPlan.jsx";
import { manualPosition, followLots, visibleLots, rowId, remapPosition } from "./lotProgress.js";
import "./lotWorkspace.css";

const tabs = ["잔량 계산기","장표 입력","장표 보기"];
const fmt = new Intl.NumberFormat("ko-KR").format;
function lastExtraction(plan,now,row) {
  if (!row.take) return "—";
  const at=extractionAt(plan,now,row.total);
  if (at==null) return "—";
  const tomorrow=new Date(Math.round(at)*1000).toDateString()!==new Date(now*1000).toDateString();
  return (tomorrow?"내일 ":"")+clock(at);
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

function LotRemaining({position,value,onChange,estimated,onStep}) {
  const label=estimated?"예상 로내 잔량":"로내 잔량";
  const max=position?.count;
  const n=value==="" ? 0 : parseCount(value);
  const valid=position && Number.isSafeInteger(n) && n<=max;
  function step(delta) {
    if (valid) onStep(delta);
  }
  return <div className="lot-remaining">
    <label htmlFor="lot-remaining">{label}</label>
    <input id="lot-remaining" aria-label={"현재 LOT "+label} type="text" inputMode="numeric"
      autoComplete="off" disabled={!position} aria-invalid={Boolean(position && !valid)}
      placeholder={position?"0~"+max+"본":"LOT 선택"} value={value} onChange={e=>onChange(e.target.value)}
      onKeyDown={e=>{
        if (e.isComposing || !["ArrowUp","ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        step(e.key==="ArrowUp"?1:-1);
      }}/>
    <div className="lot-arrows">
      {[1,-1].map(d=><button key={d} type="button" aria-controls="lot-remaining"
        aria-label={label+" 1본 "+(d>0?"증가":"감소")}
        disabled={!valid || (value!=="" && n===(d>0?max:0))}
        onClick={()=>step(d)}>{d>0?"▲":"▼"}</button>)}
    </div>
  </div>;
}

function DesktopLots({plan,now,progress,header,children}) {
  const {quantity}=plan;
  const [tab,setTab]=useState(0);
  const [source,setSource]=useState([]);
  const [history,setHistory]=useState([]);
  const [selected,setSelected]=useState(new Set());
  const items=useMemo(()=>visibleLots(source,history),[source,history]);
  const [syncOn,setSyncOn]=useState(true);
  const [cursor,setCursor]=useState(manualPosition);
  const current=followLots(items,cursor,progress.completed);
  const {start,remaining,anchor,halt,estimated}=current;
  const linked=anchor!=null;
  useLayoutEffect(()=>{
    if (current!==cursor) setCursor(current);
  },[current,cursor]);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const input=useRef(null), picker=useRef(null), table=useRef(null);
  const position=useMemo(()=>items.find(r=>String(r.order)===start),[items,start]);
  const prior=position?items.indexOf(position):0;
  const allSelected=prior>0 && selected.size===prior;
  function changeSelection(id,checked) {
    const next=new Set(selected);
    if (checked) next.add(id);
    else next.delete(id);
    setSelected(next);
  }
  const revealCurrent=useRef(false);
  useLayoutEffect(()=>{
    if (!revealCurrent.current) return;
    revealCurrent.current=false;
    table.current?.querySelector(".lot-start")?.scrollIntoView({block:"nearest",behavior:"instant"});
  },[items]);
  function editHistory(undo) {
    const point=followLots(items,current,progress.completedNow());
    const next=undo?history.slice(0,-1):[...history,[...selected]];
    setCursor(remapPosition(items,visibleLots(source,next),point));
    revealCurrent.current=true;
    setHistory(next);
    setSelected(new Set());
  }
  const result=useMemo(()=>allocateLots(items,start,remaining,quantity),[items,start,remaining,quantity]);
  function setBaseline(value,enabled,at) {
    const n=parseCount(value);
    const active=enabled && position && Number.isSafeInteger(n) && n<=position.count;
    const next={start,remaining:value,anchor:active?at:null,estimated:Boolean(active),halt:""};
    setCursor(active ? followLots(items,next,at) : next);
  }
  function toggleLink() {
    setSyncOn(!syncOn);
    if (halt) return;
    const at=progress.completedNow();
    if (syncOn) {
      setCursor({...followLots(items,current,at),anchor:null});
    } else {
      setBaseline(remaining,true,at);
    }
  }
  function correct(value,delta=0) {
    const at=progress.completedNow();
    const point=linked ? followLots(items,current,at) : current;
    if (point.start!==start || (linked && point.halt)) {
      setCursor(point);
      return;
    }
    if (delta) {
      const n=point.remaining==="" ? 0 : parseCount(point.remaining);
      value=String(Math.max(0,Math.min(position.count,n+delta)));
    }
    setBaseline(value,syncOn,at);
  }
  const summary=describe(result);
  const sum=useMemo(()=>items.reduce((n,r)=>n+r.count,0),[items]);
  const missing=useMemo(()=>items.find((r,i)=>i && r.order!==items[i-1].order+1),[items]);
  const focusPanel=useRef(false);
  useLayoutEffect(()=>{
    if (!focusPanel.current) return;
    focusPanel.current=false;
    const target=tab===1?input.current:tab===2?picker.current:null;
    (target || document.getElementById("lot-tab-"+tab))?.focus({preventScroll:true});
  },[tab]);
  function open(n,focus=true) {
    if (tab===n) {
      if (n===1) input.current?.focus();
      return;
    }
    focusPanel.current=focus;
    setTab(n);
  }
  function select(order) {
    setSelected(new Set());
    setCursor(manualPosition(order));
    setNotice("");
  }
  function clear() {
    setSource([]);
    setHistory([]);
    select("");
    setError("");
    input.current.value="";
  }
  function load(value) {
    clear();
    if (items.length) setNotice("이전 장표와 기준점을 지웠습니다. 시작 줄과 로내 잔량을 다시 입력하세요.");
    try {
      setSource(parseLots(value));
      open(2);
    } catch (e) {
      setError(e.message);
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
        {children((summary || halt) && <LotSummary result={result} summary={summary} halt={halt} onOpen={()=>open(2)}/>)}
      </section>
      <section role="tabpanel" lang="ko" id="lot-panel-1" aria-labelledby="lot-tab-1" hidden={tab!==1} className="lot-panel lot-input"
        onPaste={e=>{e.preventDefault();load(e.clipboardData.getData("text/plain"));}}>
        <h2>엑셀 장표 붙여넣기</h2>
        <ol className="lot-steps">
          <li><b>전체 범위 복사</b>제목과 헤더를 포함해 Ctrl+C</li>
          <li><b>아래에 붙여넣기</b>Ctrl+V</li>
          <li><b>시작점 지정</b>장입순서와 LOT 선택 후 로내 잔량 입력</li>
        </ol>
        {items.length>0 && <p className="lot-warning">새로 붙여넣으면 기존 장표와 시작점이 지워집니다.</p>}
        <textarea ref={input} id="lot-paste" aria-label="복사한 표" autoComplete="off" spellCheck={false} autoCorrect="off"
          onDrop={e=>e.preventDefault()} onChange={e=>load(e.target.value)}
          placeholder="여기에 엑셀 범위를 붙여넣으세요"/>
        {error && <p role="alert" className="lot-warning">{error}</p>}
        {notice && error && <p>{notice}</p>}
        <p><b>Lot번호 · 규격약호 · 본수(G) · 장입순서</b>로 계산합니다. 주문치수(B)와 추출온도(Q)는 표시용이며 편성본수(H)는 제외합니다.</p>
        <p className="lot-note">장표는 저장하거나 전송하지 않습니다. 새로고침하면 지워집니다.</p>
        {items.length>0 && <div className="lot-actions">
          <button type="button" onClick={()=>open(2)}>장표로 돌아가기</button>
          <button type="button" onClick={clear}>장표 비우기</button>
        </div>}
      </section>
      <section role="tabpanel" lang="ko" id="lot-panel-2" aria-labelledby="lot-tab-2" hidden={tab!==2} className={items.length?"lot-panel lot-view":"lot-panel"}>
        {tab!==2 ? null : !items.length ? <>
          <h2>아직 장표가 없습니다</h2>
          <p>엑셀 장표를 붙여넣고 현재 LOT와 로내 잔량을 지정하세요.</p>
          <button type="button" onClick={()=>open(1)}>장표 입력으로 이동</button>
        </> : <>
          {notice && <p role="status" className="lot-warning">{notice}</p>}
          {missing && !halt && missing.order!==result?.limit?.order && <p className="lot-warning">{missing.order}번 앞에 장입순서가 빠져 있습니다. 누락 구간을 넘어 계산하지 않습니다.</p>}
          <div className="lot-controls">
            <label><span>현재 LOT</span><select aria-label="현재 장입순서 · LOT" title={position && position.order+"번 · "+position.lot} ref={picker} autoComplete="off" value={start} onChange={e=>select(e.target.value)}>
              <option value="">시작 줄 선택</option>
              {items.map(r=><option key={rowId(r)} value={r.order}>{r.order}번 · {r.lot}</option>)}
            </select></label>
            <button type="button" className="lot-link" role="switch" aria-checked={syncOn}
              aria-label="자동차감 연동" onClick={toggleLink}
              title={syncOn?"현재 위치와 잔량을 유지하고 연동을 끕니다":"현재 LOT와 로내 잔량을 기준으로 계산기 완료 본수를 차감합니다"}>
              자동차감 연동 <span>{syncOn?"ON":"OFF"}</span>
            </button>
            <LotRemaining position={position} value={remaining} estimated={estimated} onChange={correct} onStep={d=>correct(null,d)}/>
            <div className="lot-required">필요 본수<strong>{quantity==null?"—":fmt(quantity)+"본"}</strong></div>
            <div className="lot-actions lot-jumps">
              <button type="button" disabled={!start} onClick={()=>jump(start)}>시작 줄</button>
              <button type="button" disabled={!result?.stop} onClick={()=>jump(result.stop.order)}>마지막 줄</button>
              <button type="button" onClick={()=>open(1)}>장표 바꾸기</button>
              <button type="button" className="lot-delete" disabled={!selected.size} onClick={()=>editHistory(false)}
                title="선택한 이전 행을 지우고 1번부터 다시 매깁니다">선택 삭제{selected.size?" ("+selected.size+")":""}</button>
              <button type="button" className="lot-undo" disabled={!history.length} onClick={()=>editHistory(true)}
                aria-label="삭제 취소" title="마지막으로 삭제한 행 복구">↶<span> 삭제 취소</span></button>
            </div>
          </div>
          {result?.error && <p role="alert" className="lot-warning">{result.error}</p>}
          {!result && !notice && !halt && <p className="lot-note">{quantity==null?"잔량 계산기에서 필요 본수를 확인하세요.":position?"현재 LOT의 로내 잔량을 입력하세요.":"현재 장입순서와 LOT를 선택하세요."}</p>}
          {halt && !ready && <p role="status" className="lot-warning">{halt} · 현재 LOT와 로내 잔량을 다시 지정하세요.</p>}
          {ready && <div role="status" className={"lot-outcome "+(result.short || halt?"lot-warning":"")}>
            {halt ? <><strong>{halt}{result.short?" · "+fmt(result.short)+"본 부족":""}</strong>
              <span>현재 LOT와 로내 잔량을 다시 지정하세요.</span></> :
              <><strong>{summary}</strong><span>총 추출 예정 {fmt(result.total)}본{result.stop?" · 마지막 LOT 잔여 "+fmt(result.stop.left)+"본":""}</span></>}
          </div>}
          <div className="lot-table" ref={table}>
            <table aria-label="장입순서별 추출 계획">
              <thead><tr>
                <th scope="col" className="lot-pick">
                  <input type="checkbox" aria-label="현재 LOT 이전 전체 선택" title="현재 LOT 이전 전체 선택"
                    disabled={!prior} checked={allSelected} ref={el=>{if(el) el.indeterminate=selected.size>0 && !allSelected;}}
                    onChange={e=>setSelected(new Set(e.target.checked?items.slice(0,prior).map(rowId):[]))}/>
                </th>
                {["순서","주문치수","LOT","규격","추출온도","본수","추출 예정(본)","마지막 추출 시각","잔여 본수"].map(v=><th key={v} scope="col">{v}</th>)}</tr></thead>
              <tbody>{(result?.rows??items).map((r,i)=>{
                const first=String(r.order)===start, last=r.order===result?.stop?.order;
                const used=ready && (first || r.take>0);
                const changed=i>0 && r.spec!==items[i-1].spec;
                const boundary=result?.limit?.order===r.order;
                return <tr key={rowId(r)} data-order={r.order} className={boundary?"lot-limit":last?"lot-end":first?"lot-start":r.state==="before"?"lot-before":""}>
                  <td className="lot-pick">
                    <input type="checkbox" aria-label={r.order+"번 삭제 선택"} disabled={i>=prior}
                      checked={selected.has(rowId(r))} onChange={e=>changeSelection(rowId(r),e.target.checked)}/>
                  </td>
                  <td>{r.order}{first&&<small>시작</small>}{last&&<small>{result.short?"마지막":"끝"}</small>}{boundary&&<small>중단</small>}</td>
                  <td>{r.size??"—"}</td><th scope="row">{r.lot}</th><td>{r.spec}{changed&&<small>변경</small>}</td>
                  <td>{r.temperature??"—"}</td>
                  <td>{fmt(r.count)}</td><td>{used?fmt(r.take):"—"}</td><td title={r.take?"이 행의 추출 예정분 중 마지막 본을 꺼낼 예상 시각":undefined}>{lastExtraction(plan,now,r)}</td><td>{used?fmt(r.left):"—"}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <div className="lot-foot lot-note">
            <b>{fmt(items.length)}행 · G열 합계 {fmt(sum)}본</b>
            <span>{halt ? "기준점 재설정 필요" : linked ? (progress.auto?"추출 완료 예상 본수만 차감":"계산기 일시정지 · 연동 대기") :
              syncOn?"연동 대기 · 로내 잔량 입력 후 시작":estimated?"연동 꺼짐 · 예상 로내 잔량 고정":"현재 LOT는 로내 잔량 · 이후는 G열 본수"}</span>
            <span>계획 검토용 · 실제 장입 지시로 사용 금지</span>
          </div>
        </>}
      </section>
    </main>
  </>;
}
