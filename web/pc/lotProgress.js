import { parseCount } from "./lotSchedule.js";

// Compare only the input and output of one advance(), never two edited plans.
export function completedPieces(base, advanced) {
  if (!base.auto) return 0;
  return base.rows.reduce((sum,row,i)=>{
    const delta=Number(row.qty)-Number(advanced.rows[i].qty);
    return Number.isSafeInteger(delta) && delta>0 ? sum+delta : sum;
  },0);
}

export function manualPosition(start="") {
  return {start,remaining:"",anchor:null,estimated:false,halt:""};
}

// Keep the source row identity even for split LOTs. Only explicit deletions
// close a gap. Missing sequence numbers in the pasted sheet still block progress.
export function visibleLots(source,history) {
  if (!history.length) return source;
  const removed=new Set(history.flat());
  const rows=[];
  let offset=0;
  for (const row of source) {
    if (removed.has(row.order)) { offset++; continue; }
    if (!rows.length) offset=row.order-1;
    rows.push({...row,sourceOrder:row.order,order:row.order-offset});
  }
  return rows;
}

export const rowId=row=>row.sourceOrder??row.order;

function stopReason(order,hasNext) {
  return (hasNext ? (order+1)+"번 누락" : "장표 끝")+" · 연동 멈춤";
}

// Undo changes the sheet, never the current production or countdown snapshot.
export function remapPosition(rows,next,point) {
  if (!point.start) return point;
  const row=rows.find(r=>String(r.order)===point.start);
  const i=next.findIndex(r=>rowId(r)===rowId(row));
  if (i<0) throw Error("현재 LOT는 삭제할 수 없습니다.");
  const order=next[i].order;
  return {...point,start:String(order),halt:point.halt?stopReason(order,next[i+1]):""};
}

// The anchor is a session-only count. Never persist the schedule or its position.
export function followLots(items, cursor, completed) {
  const {anchor,start,remaining}=cursor;
  if (anchor==null || completed<anchor) return cursor;
  let left=parseCount(remaining);
  if (!Number.isSafeInteger(left) || (anchor===completed && left>0)) return cursor;
  let i=items.findIndex(r=>String(r.order)===start);
  if (i<0 || left>items[i].count) return cursor;
  let used=completed-anchor;
  while (used>=left) {
    used-=left;
    const next=items[i+1];
    if (!next || next.order!==items[i].order+1) {
      return {start:String(items[i].order),remaining:"0",anchor:null,estimated:true,
        halt:stopReason(items[i].order,next)};
    }
    left=next.count;
    i++;
  }
  return {start:String(items[i].order),remaining:String(left-used),anchor:completed,estimated:true,halt:""};
}
