import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { parseLots, allocateLots, parseCount } from "./lotSchedule.js";
import "./lotWorkspace.css";

const tabs = ["잔량 계산기","장표 입력","장표 보기"];
const fmt = new Intl.NumberFormat("ko-KR").format;
function describe(result) {
  if (!result || result.error) return "";
  const {stop,short,limit}=result;
  const end=stop ? stop.order+"번 · LOT "+stop.lot+" · 남은 "+fmt(stop.available)+"본 중 "+fmt(stop.take)+"본까지" : "";
  if (short) {
    const why=limit ? limit.order+"번 앞 "+limit.reason : "장표 끝";
    return (end ? end+" · " : "")+why+" · "+fmt(short)+"본 부족";
  }
  return end || "필요 본수 0본 · 계산할 구간 없음";
}

function LotSummary({result,summary,onOpen}) {
  const {stop,limit,short}=result;
  const warning=short ? (limit?.reason || "장표 끝")+" · "+fmt(short)+"본 부족" : "";
  const full="참고용 · "+summary;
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
  const text=stop && stop.order+"번 · LOT "+stop.lot+" · 남은 "+fmt(stop.available)+"본 중 "+fmt(stop.take)+"본까지";
  return <button lang="ko" type="button" className={"lot-summary "+(short?"lot-warning":"")}
    aria-label={full+" · 장표 보기"} title={full} onClick={onOpen}>
    {stop && <>
      <span ref={line} aria-hidden="true" className="lot-measure" data-text={text}/>
      <span className={"lot-endpoint"+(shortId?" lot-compact":"")}>{shortId
        ? <>{stop.order}번 · <bdi>{compact}</bdi> · {fmt(stop.available)}본 중 {fmt(stop.take)}본까지</>
        : text}</span>
    </>}
    {warning && <span className="lot-detail">{warning}</span>}
    {!stop && !short && <span>필요 본수 0본 · 계산할 구간 없음</span>}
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

export function LotWorkspace({enabled,quantity,header,children}) {
  if (!enabled) return <>
    <header className="app-header">{header}</header>
    <main className="app-main">{children()}</main>
  </>;
  return <DesktopLots {...{quantity,header,children}}/>;
}

function LotRemaining({position,value,onChange}) {
  const max=position?.count;
  const n=value==="" ? 0 : parseCount(value);
  const valid=position && Number.isSafeInteger(n) && n<=max;
  function step(delta) {
    if (valid) onChange(String(Math.max(0,Math.min(max,n+delta))));
  }
  return <div className="lot-remaining">
    <label htmlFor="lot-remaining">실제 잔량</label>
    <input id="lot-remaining" aria-label="현재 LOT 실제 잔량" type="text" inputMode="numeric"
      autoComplete="off" disabled={!position} aria-invalid={Boolean(position && !valid)}
      placeholder={position?"0~"+max+"본":"LOT 선택"} value={value} onChange={e=>onChange(e.target.value)}
      onKeyDown={e=>{
        if (e.isComposing || !["ArrowUp","ArrowDown"].includes(e.key)) return;
        e.preventDefault();
        step(e.key==="ArrowUp"?1:-1);
      }}/>
    <div className="lot-arrows">
      {[1,-1].map(d=><button key={d} type="button" aria-controls="lot-remaining"
        aria-label={"실제 잔량 1본 "+(d>0?"증가":"감소")}
        disabled={!valid || (value!=="" && n===(d>0?max:0))}
        onClick={()=>step(d)}>{d>0?"▲":"▼"}</button>)}
    </div>
  </div>;
}

function DesktopLots({quantity,header,children}) {
  const [tab,setTab]=useState(0);
  const [items,setItems]=useState([]);
  const [start,setStart]=useState("");
  const [remaining,setRemaining]=useState("");
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const input=useRef(null), picker=useRef(null), table=useRef(null);
  const position=useMemo(()=>items.find(r=>String(r.order)===start),[items,start]);
  const result=useMemo(()=>allocateLots(items,start,remaining,quantity),[items,start,remaining,quantity]);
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
    setStart(order);
    setRemaining("");
    setNotice("");
  }
  function clear() {
    setItems([]);
    select("");
    setError("");
    input.current.value="";
  }
  function load(value) {
    clear();
    if (items.length) setNotice("이전 장표와 기준점을 지웠습니다. 시작 줄과 잔량을 다시 입력하세요.");
    try {
      setItems(parseLots(value));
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
        {children(summary && <LotSummary result={result} summary={summary} onOpen={()=>open(2)}/>)}
      </section>
      <section role="tabpanel" lang="ko" id="lot-panel-1" aria-labelledby="lot-tab-1" hidden={tab!==1} className="lot-panel lot-input"
        onPaste={e=>{e.preventDefault();load(e.clipboardData.getData("text/plain"));}}>
        <h2>엑셀 장표 붙여넣기</h2>
        <ol className="lot-steps">
          <li><b>전체 범위 복사</b>제목과 헤더를 포함해 Ctrl+C</li>
          <li><b>아래에 붙여넣기</b>Ctrl+V</li>
          <li><b>시작점 지정</b>장입순서와 LOT 선택 후 잔량 입력</li>
        </ol>
        {items.length>0 && <p className="lot-warning">새로 붙여넣으면 기존 장표와 시작점이 지워집니다.</p>}
        <textarea ref={input} id="lot-paste" aria-label="복사한 표" autoComplete="off" spellCheck={false} autoCorrect="off"
          onDrop={e=>e.preventDefault()} onChange={e=>load(e.target.value)}
          placeholder="여기에 엑셀 범위를 붙여넣으세요"/>
        {error && <p role="alert" className="lot-warning">{error}</p>}
        {notice && error && <p>{notice}</p>}
        <p><b>Lot번호 · 규격약호 · 본수(G) · 장입순서</b>만 읽습니다. 편성본수(H)는 제외합니다.</p>
        <p className="lot-note">장표는 저장하거나 전송하지 않습니다. 새로고침하면 지워집니다.</p>
        {items.length>0 && <div className="lot-actions">
          <button type="button" onClick={()=>open(2)}>장표로 돌아가기</button>
          <button type="button" onClick={clear}>장표 비우기</button>
        </div>}
      </section>
      <section role="tabpanel" lang="ko" id="lot-panel-2" aria-labelledby="lot-tab-2" hidden={tab!==2} className={items.length?"lot-panel lot-view":"lot-panel"}>
        {tab!==2 ? null : !items.length ? <>
          <h2>아직 장표가 없습니다</h2>
          <p>엑셀 장표를 붙여넣고 현재 장입순서와 남은 본수를 지정하세요.</p>
          <button type="button" onClick={()=>open(1)}>장표 입력으로 이동</button>
        </> : <>
          {notice && <p role="status" className="lot-warning">{notice}</p>}
          {missing && missing.order!==result?.limit?.order && <p className="lot-warning">{missing.order}번 앞에 장입순서가 빠져 있습니다. 누락 구간을 넘어 계산하지 않습니다.</p>}
          <div className="lot-controls">
            <label>현재 LOT<select aria-label="현재 장입순서 · LOT" ref={picker} autoComplete="off" value={start} onChange={e=>select(e.target.value)}>
              <option value="">시작 줄 선택</option>
              {items.map(r=><option key={r.order} value={r.order}>{r.order}번 · {r.lot} · {r.spec}</option>)}
            </select></label>
            <LotRemaining position={position} value={remaining} onChange={setRemaining}/>
            <div className="lot-required">필요 본수<strong>{quantity==null?"—":fmt(quantity)+"본"}</strong></div>
            <div className="lot-actions lot-jumps">
              <button type="button" disabled={!start} onClick={()=>jump(start)}>시작 줄</button>
              <button type="button" disabled={!result?.stop} onClick={()=>jump(result.stop.order)}>마지막 줄</button>
              <button type="button" onClick={()=>open(1)}>장표 바꾸기</button>
            </div>
          </div>
          {result?.error && <p role="alert" className="lot-warning">{result.error}</p>}
          {!result && !notice && <p className="lot-note">{quantity==null?"잔량 계산기에서 필요 본수를 확인하세요.":position?"현재 줄에 실제로 남은 본수를 입력하세요.":"현재 장입순서와 LOT를 선택하세요."}</p>}
          {ready && <div role="status" className={"lot-outcome "+(result.short?"lot-warning":"")}>
            <strong>{summary}</strong><span>계산 합계 {fmt(result.total)}본{result.stop?" · 마지막 줄 잔여 "+fmt(result.stop.left)+"본":""}</span>
          </div>}
          <div className="lot-table" ref={table}>
            <table aria-label="장입순서별 계산 내역">
              <thead><tr>{["순서","LOT","규격","본수","장입","누계","남음"].map(v=><th key={v} scope="col">{v}</th>)}</tr></thead>
              <tbody>{(result?.rows??items).map((r,i)=>{
                const first=String(r.order)===start, last=r.order===result?.stop?.order;
                const used=ready && (first || r.take>0);
                const changed=i>0 && r.spec!==items[i-1].spec;
                const boundary=result?.limit?.order===r.order;
                return <tr key={r.order} data-order={r.order} className={boundary?"lot-limit":last?"lot-end":first?"lot-start":r.state==="before"?"lot-before":""}>
                  <td>{r.order}{first&&<small>시작</small>}{last&&<small>{result.short?"마지막":"끝"}</small>}{boundary&&<small>중단</small>}</td>
                  <th scope="row">{r.lot}</th><td>{r.spec}{changed&&<small>변경</small>}</td>
                  <td>{fmt(r.count)}</td><td>{used?fmt(r.take):"—"}</td><td>{used?fmt(r.total):"—"}</td><td>{used?fmt(r.left):"—"}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <div className="lot-foot lot-note">
            <b>{fmt(items.length)}행 · G열 합계 {fmt(sum)}본</b>
            <span>현재 LOT 잔량은 직접 갱신 · 이후는 G열 본수</span>
            <span>계획 검토용 · 실제 장입 지시로 사용 금지</span>
          </div>
        </>}
      </section>
    </main>
  </>;
}
