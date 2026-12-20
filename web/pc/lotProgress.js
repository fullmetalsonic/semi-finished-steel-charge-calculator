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
      const reason=next ? items[i].order+1+"번 누락" : "장표 끝";
      return {start:String(items[i].order),remaining:"0",anchor:null,estimated:true,
        halt:reason+" · 연동 멈춤"};
    }
    left=next.count;
    i++;
  }
  return {start:String(items[i].order),remaining:String(left-used),anchor:completed,estimated:true,halt:""};
}
