import { useRef, useEffect } from "react";
export function Field({ id, label, value, change, unit, pitch = false }) {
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
      value={value}
      onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();e.target.blur()}}} min={minimum} step={pitch ? "any" : 1}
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
