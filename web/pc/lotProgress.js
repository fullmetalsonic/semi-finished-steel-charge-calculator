import { parseCount, manualLot } from "./lotSchedule.js";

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
export function visibleLots(source,history,keepStart=false) {
  if (!history.length) return source;
  const removed=new Set(history.flat());
  const rows=[];
  let offset=0;
  for (const row of source) {
    if (removed.has(rowId(row))) { offset++; continue; }
    if (!rows.length && !keepStart) offset=row.order-1;
    rows.push({...row,sourceOrder:rowId(row),order:row.order-offset});
  }
  return rows;
}

export const rowId=row=>row.sourceOrder??row.order;

// The current LOT is the extraction front. This estimate is independent of the target.
export const capacity=56;
// Store the last charged piece by stable row ID, independent of display numbering.
export function chargedCount(row,stop) {
  return stop && rowId(row)===stop.id ? stop.through : row.count;
}

export function furnaceLots(items,point) {
  const inside=new Map();
  const i=items.findIndex(r=>String(r.order)===point.start);
  const left=parseCount(point.remaining);
  if (i<0 || point.halt || !Number.isSafeInteger(left) || left>items[i].count) return inside;
  let room=point.load??capacity;
  for (let j=i;j<items.length && room>0;j++) {
    if (j>i && items[j].order!==items[j-1].order+1) break;
    const count=Math.min(room,j===i?left:chargedCount(items[j],point.stop));
    if (count) inside.set(items[j].order,count);
    room-=count;
    if (rowId(items[j])===point.stop?.id) break;
  }
  return inside;
}

// Initial charging has its own clock. The first row is still unextracted.
export function emptyStart(items,now) {
  const first=items.findIndex(r=>r.count>0);
  if (first<0 || items[first].order-items[0].order!==first) return null;
  const row=items[first];
  const point={...manualPosition(String(row.order)),remaining:String(row.count)};
  const limit=[...furnaceLots(items,point).values()].reduce((sum,n)=>sum+n,0);
  return {...point,load:0,initial:{at:now,limit,credit:0,paused:false}};
}

export function fillInitial(point,now,enabled,completedAt,full=false) {
  const init=point.initial;
  const elapsed=init.credit+(init.paused?0:Math.max(0,now-init.at));
  const load=full?init.limit:Math.min(init.limit,point.load+Math.floor(elapsed/60));
  if (load===capacity || full) {
    const at=full?now:init.at+(capacity-point.load)*60-init.credit;
    const {initial,load:filled,...next}=point;
    return {...next,anchor:enabled?completedAt(at):null,estimated:enabled};
  }
  if (load===point.load && (init.paused || now<=init.at)) return point;
  return {...point,load,initial:{...init,at:now,credit:elapsed%60,paused:init.paused || load===init.limit}};
}

export function chargeTail(items,point) {
  const inside=furnaceLots(items,point);
  const last=[...inside.keys()].at(-1);
  const end=items.find(r=>r.order===last);
  if (!end) return null;
  const left=String(end.order)===point.start ? parseCount(point.remaining) : end.count;
  return {id:rowId(end),through:end.count-left+inside.get(end.order)};
}

// Distance in unextracted pieces, measured from the current extraction front.
// The ordinal is always relative to the entire sheet row, even for split LOTs.
export function stopDistance(items,point,end) {
  const i=items.findIndex(r=>String(r.order)===point.start);
  const left=parseCount(point.remaining);
  if (!end || i<0 || point.halt || !Number.isSafeInteger(left) || left>items[i].count) return null;
  let n=left-chargedCount(items[i],point.stop);
  for (let j=i;j<items.length;j++) {
    const row=items[j];
    if (j>i && row.order!==items[j-1].order+1) break;
    if (rowId(row)===end.id) {
      if (!Number.isSafeInteger(end.through) || end.through<1 || end.through>row.count) return null;
      return n+end.through;
    }
    n+=row.count;
  }
  return null;
}

export function cancelReservation(point) {
  const {reservation,comparison,...next}=point;
  return next;
}

function fixedStop(items,point,end,distance) {
  const row=items.find(r=>String(r.order)===point.start);
  const {reservation,...base}=point;
  return {...base,stop:end,
    remaining:rowId(row)===end.id?String(distance):point.remaining};
}

export function stopCharging(items,point,end=chargeTail(items,point)) {
  if (point.stop || point.initial || !end) return point;
  const distance=stopDistance(items,point,end);
  if (distance==null || distance<1) throw Error("이미 추출된 위치 또는 누락된 순번입니다. 마지막 장입 위치를 확인하세요.");
  if (distance>(point.load??capacity)) return {...point,reservation:end};
  return fixedStop(items,point,end,distance);
}

// On the last partial LOT, the target plan still needs the uncharged part of that row.
export function planRemaining(row,point) {
  if (!point.stop || !row || rowId(row)!==point.stop.id || point.remaining==="") return point.remaining;
  const n=parseCount(point.remaining);
  return Number.isSafeInteger(n)?String(n+(row.count-point.stop.through)):point.remaining;
}

// A gap moves with completed pieces. Its front reaches extraction after
// the originally charged pieces ahead of it have been drawn out.
export function resumeCharging(items,point,at,enabled,reset=false,now=0) {
  const row=items.find(r=>String(r.order)===point.start);
  const {stop,stopAt,arrived,comparison,emptyAt,load,gaps,fillAt,credit,...normal}=point;
  if (!stop || !row) return reset ? normal : point;
  if (point.remaining==="") return point;
  const count=[...furnaceLots(items,point).values()].reduce((a,b)=>a+b,0);
  if (!reset && count<capacity) {
    const prior=(gaps??[]).map(g=>({...g,ahead:Math.min(count,g.ahead)}));
    const missing=capacity-count-prior.reduce((sum,g)=>sum+g.size,0);
    normal.load=count;
    normal.gaps=missing>0 ? [...prior,{ahead:count,size:missing}] : prior;
    normal.fillAt=now;
    normal.credit=credit??0;
  }
  const remaining=planRemaining(row,point);
  const ready=enabled && Number.isSafeInteger(parseCount(remaining));
  const next={...normal,remaining,anchor:ready?at:null,estimated:ready};
  return ready ? followLots(items,next,at,now) : next;
}

export function correctionLimit(items,point) {
  const i=items.findIndex(r=>String(r.order)===point.start);
  if (i<0) return;
  if (!point.stop) return items[i].count;
  let room=point.load??capacity;
  for (let j=i;rowId(items[j])!==point.stop.id;j++)
    room-=chargedCount(items[j+1],point.stop);
  return Math.min(room,chargedCount(items[i],point.stop));
}

// A single charged piece protects the entire LOT. Check again at click time.
export function deletionBlock(point,rows,inside,invalid) {
  if (invalid || point.halt || !Number.isSafeInteger(parseCount(point.remaining)))
    return "현재 LOT와 잔량을 먼저 확인하세요.";
  if (rows.some(r=>inside.has(r.order) || rowId(r)===point.stop?.id))
    return "로내에 있는 LOT는 일부만 장입돼도 삭제할 수 없습니다.";
  return "";
}

// The active row and the charged prefix are immutable, including insertion slots.
export function editBoundary(items,point,inside=furnaceLots(items,point)) {
  const end=point.stop??point.reservation;
  const limit=end ? items.find(r=>rowId(r)===end.id)?.order??Infinity : 0;
  return Math.max(Number(point.start),limit,...inside.keys());
}

// Each entry stores only the previous sheet, never a snapshot of the clock.
export function editLots(items,point,action,depth) {
  const current=items.findIndex(r=>String(r.order)===point.start);
  const {kind,id,value,ids,slot}=action;
  if (current<0 && (kind!=="add" || point.start)) throw Error("현재 LOT를 먼저 선택하세요.");
  if (point.initial) throw Error("초기 장입 중에는 장표를 편집할 수 없습니다.");
  if (kind==="delete") {
    const chosen=new Set(ids);
    const rows=items.filter(r=>chosen.has(rowId(r)));
    if (!rows.length || rows.length!==chosen.size) throw Error("삭제할 LOT를 다시 선택하세요.");
    const future=rows[0].order>items[current].order;
    if (future) {
      const reason=deletionBlock(point,rows,furnaceLots(items,point),parseCount(point.remaining)>items[current].count);
      if (reason) throw Error(reason);
      if (point.reservation && chosen.has(point.reservation.id) && !action.cancelStop)
        throw Error("예약 LOT를 삭제하려면 중지 예약 취소를 확인하세요.");
    } else if (action.future || rows.at(-1).order>=items[current].order ||
               point.finished?.some(key=>chosen.has(key))) {
      throw Error("현재 LOT 이전 행과 예정 행은 따로 선택하세요. 현재 LOT는 삭제할 수 없습니다.");
    }
    return {next:visibleLots(items,[ids],future),entry:{before:items,kind,future}};
  }
  const limit=point.stop??point.reservation;
  const lock=limit ? items.findIndex(r=>rowId(r)===limit.id) : current;
  const inside=furnaceLots(items,point);
  const boundary=editBoundary(items,point,inside);
  function checkIndex(index) {
    if (!Number.isInteger(index) || index<=current || index>items.length)
      throw Error("현재 LOT 이후의 위치를 선택하세요.");
    if (point.reservation && (lock<0 || index<=lock)) throw Error("예약 위치까지 편집하려면 먼저 중지 예약을 취소하세요.");
    if (point.stop && (lock<0 || index<=lock)) throw Error("장입 중지 시 로내 구간은 편집할 수 없습니다.");
    if (index<items.length && items[index].order<=boundary) {
      const charged=inside.get(items[index].order);
      if (kind!=="split" || !charged || value<charged)
        throw Error("로내 LOT는 이동하거나 앞에 삽입할 수 없습니다. 분할 시 장입된 본수를 유지하세요.");
    }
  }
  let next, first, target;
  if (kind==="move") {
    checkIndex(slot);
    const chosen=new Set(ids);
    const indices=items.flatMap((r,i)=>chosen.has(rowId(r))?[i]:[]);
    if (!indices.length || indices.length!==chosen.size) throw Error("이동할 LOT를 다시 선택하세요.");
    checkIndex(indices[0]);
    first=Math.min(indices[0],slot);
    const last=Math.max(indices.at(-1),slot-1);
    if (items[last].order-items[first].order!==last-first)
      throw Error("누락된 순번을 넘어 이동할 수 없습니다.");
    // The clicked boundary belongs to the original sheet. Strip selected rows before counting its new position.
    target=slot-indices.filter(i=>i<slot).length;
    next=items.filter(r=>!chosen.has(rowId(r)));
    next=next.slice(0,target).concat(indices.map(i=>items[i]),next.slice(target));
    if (next.every((r,i)=>r===items[i])) throw Error("같은 위치입니다. 다른 위치를 선택하세요.");
    for (let j=first;j<=last;j++)
      next[j]={...next[j],sourceOrder:rowId(next[j]),order:items[j].order};
  } else {
    next=items.slice();
    if (items.at(-1)?.order>=Number.MAX_SAFE_INTEGER) throw Error("순번 범위를 넘습니다.");
    let row;
    if (kind==="add") {
      checkIndex(slot);
      first=slot;
      row=manualLot(value);
      if (!Number.isSafeInteger(items.reduce((sum,r)=>sum+r.count,row.count)))
        throw Error("본수 합계가 계산 범위를 넘습니다.");
    } else if (kind==="split") {
      first=items.findIndex(r=>rowId(r)===id);
      checkIndex(first);
      const original=items[first];
      if (!Number.isSafeInteger(value) || value<1 || value>=original.count)
        throw Error("앞에 남길 본수는 1~"+(original.count-1)+"본입니다.");
      next[first]={...original,count:value};
      row={...original,count:original.count-value};
    } else throw Error("알 수 없는 편집입니다.");
    target=kind==="add"?first:first+1;
    const order=kind==="split"?items[first].order+1:items[target]?.order??(items.at(-1)?.order??0)+1;
    next.splice(target,0,{...row,order,sourceOrder:-(depth+1)});
    for (let j=target+1;j<next.length;j++) {
      const r=next[j];
      next[j]={...r,sourceOrder:rowId(r),order:r.order+1};
    }
  }
  return {next,entry:{before:items,kind,first:next[first].order,after:next[kind==="split"?target:first].order},target:next[target].order};
}

export function canUndo(entry,point,items) {
  if (!point.start) return !point.finished?.length && entry?.kind==="add";
  if (entry?.kind==="delete" && entry.future) {
    const row=items.find(r=>String(r.order)===point.start);
    if (!row || point.initial || point.halt || !(parseCount(point.remaining)<=row.count)) return false;
    // Restoring a cancelled LOT must not insert material behind the extraction
    // front or replace a piece that has already entered the furnace.
    const first=entry.before.findIndex((r,i)=>!items[i] || rowId(r)!==rowId(items[i]));
    const tail=chargeTail(items,point);
    const last=tail ? items.findIndex(r=>rowId(r)===tail.id) : items.indexOf(row);
    return first>Math.max(last,items.indexOf(row));
  }
  if (!entry || entry.kind==="delete") return !!entry;
  if (Number(point.start)>=entry.first || point.halt) return false;
  const boundary=editBoundary(items,point);
  return boundary<(point.stop || point.reservation ? entry.first : entry.after??entry.first);
}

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
  const following=next[i+1];
  const halt=point.halt && following?.order===order+1 ? "장표 변경 · 연동 멈춤" :
    point.halt?stopReason(order,following):"";
  const updated={...point,start:String(order),halt};
  if (!point.reservation) return updated;
  if (!next.some(r=>rowId(r)===point.reservation.id)) return cancelReservation(updated);
  const before=stopDistance(rows,point,point.reservation);
  const after=stopDistance(next,updated,point.reservation);
  if (before!=null && after!=null && before!==after && point.comparison?.delta!=null)
    updated.comparison={...point.comparison,delta:point.comparison.delta+after-before};
  return updated;
}

// Keep only empty runs, not one timer per LOT. Elapsed seconds count only
// while the model is linked and running. Repeated stops can create several gaps.
export function advanceFurnace(point,used,now,running,arrival,allow=capacity) {
  if (!point.gaps?.length) return point;
  const prev=point.fillAt??now;
  if (!used && now<=prev) return point;
  let load=point.load;
  let credit=point.credit??0;
  let freeAt=prev;
  let busy=false;
  const gaps=[];
  for (const gap of point.gaps) {
    const ahead=Math.max(0,gap.ahead-used);
    let size=gap.size;
    if (!ahead && !busy && !point.stop && running) {
      const start=Math.max(freeAt,gap.ahead ? arrival(gap.ahead) : prev);
      const elapsed=credit+Math.max(0,now-start);
      const filled=Math.min(size,allow,Math.floor(elapsed/60));
      allow-=filled;
      freeAt=start+filled*60-credit;
      load+=filled;
      size-=filled;
      credit=size ? (elapsed-filled*60)%60 : 0;
      busy=size>0;
    }
    if (size) gaps.push({ahead,size});
  }
  if (!gaps.length) {
    const {load,gaps,fillAt,credit,...normal}=point;
    return normal;
  }
  return {...point,gaps,load,credit,fillAt:now};
}

// Distance starts at the END of each previous row. A large row straddling
// the 20-piece window must stay visible in full, including on first entry.
const hideAfter=20;
export function updateHidden(items,point) {
  const i=items.findIndex(r=>String(r.order)===point.start);
  if (i<0) return point;
  const left=parseCount(point.remaining);
  const through=chargedCount(items[i],point.stop);
  if (!Number.isSafeInteger(left) || left>through) return point;
  let passed=through-left;
  let end=i;
  while (end>0 && passed<hideAfter) {
    if (items[end-1].order+1!==items[end].order) {end=0;break;}
    passed+=items[--end].count;
  }
  const finished=items.slice(0,end).filter(r=>r.count>0).map(rowId);
  if (finished.length===(point.finished?.length??0) &&
      finished.every((id,j)=>id===point.finished[j])) return point;
  return {...point,finished};
}

// The anchor is a session-only count. Never persist the schedule or its position.
export function followLots(items, cursor, completed, now=0, running=true, arrival=()=>now) {
  if (cursor.anchor==null) return cursor;
  const point=advanceLots(items,cursor,completed,now,running,arrival);
  return updateHidden(items,point);
}

// A stop may lie beyond the target. Only the forecast extrapolates the last
// pitch: actual progress still comes exclusively from completedPieces().
export function stopForecast(plan,now,point,distance) {
  if (!Number.isSafeInteger(distance) || distance<0) return {};
  if (distance===0) return {stopAt:point.stopAt,finish:point.emptyAt??now};
  if (plan.quantity==null) return {stopAt:point.stopAt};
  const rows=plan.rows.slice(0,plan.length);
  const arrival=n=>{
    let t=now;
    for (const [i,r] of rows.entries()) {
      t+=r.changeLeft;
      if (i===rows.length-1 || n<=Number(r.qty)) return Math.ceil(t+n*r.pitch-r.credit-1e-8);
      t+=r.qty*r.pitch-r.credit+r.checkLeft;
      n-=Number(r.qty);
    }
  };
  const finish=arrival(distance);
  if (!Number.isSafeInteger(finish) || finish>8640000000000) return {};
  const room=point.load??capacity;
  const stopAt=point.stop ? point.stopAt : distance<=room ? now : !point.gaps ?
    arrival(distance-room) : stopMoment({...point,fillAt:now},distance,now,finish,
      t=>piecesBy(distance,t,arrival),arrival);
  const planned=rows.reduce((sum,r)=>sum+Number(r.qty),0);
  return {finish,stopAt,planned};
}

// First second when one-for-one charging plus any timed fills reaches the
// requested ordinal. A single background tick can span both stop and empty.
export function stopMoment(point,distance,from,until,usedAt,arrival,running=true) {
  const reached=t=>{
    const used=usedAt(t);
    const after=advanceFurnace(point,used,t,running,arrival);
    return used+(after.load??capacity)>=distance;
  };
  if (!reached(until)) return null;
  let lo=from,hi=until;
  while (lo<hi) {
    const mid=lo+Math.floor((hi-lo)/2);
    if (reached(mid)) hi=mid;
    else lo=mid+1;
  }
  return lo;
}

export function piecesBy(limit,time,arrival) {
  let lo=0,hi=limit;
  while (lo<hi) {
    const mid=lo+Math.ceil((hi-lo)/2);
    if (arrival(mid)<=time) lo=mid;
    else hi=mid-1;
  }
  return lo;
}

function advanceLots(items,cursor,completed,now,running,arrival) {
  if (cursor.load===0 && cursor.gaps && !cursor.stop) {
    // Ignore calculator completions while the furnace was empty.
    const first=cursor.fillAt+60-cursor.credit;
    const skip=piecesBy(Math.max(0,completed-cursor.anchor),first,arrival);
    if (skip) {
      cursor={...cursor,anchor:cursor.anchor+skip};
      const original=arrival;
      arrival=n=>original(n+skip);
    }
  }
  const delta=Math.max(0,completed-cursor.anchor);
  if (cursor.reservation) {
    const end=cursor.reservation;
    const distance=stopDistance(items,cursor,end);
    if (distance==null || distance<1) return {...cancelReservation(cursor),anchor:null,halt:"중지 예약 위치 확인 필요"};
    const load=cursor.load??capacity;
    const usedAt=t=>piecesBy(delta,t,arrival);
    const hit=distance<=load ? now : cursor.gaps ?
      stopMoment(cursor,distance,cursor.fillAt,now,usedAt,arrival,running) :
      delta>=distance-load ? arrival(distance-load) : null;
    if (hit!=null) {
      // At a simultaneous extraction and refill, charge only up to the selected piece.
      const atHit=usedAt(hit);
      const fills=Math.max(0,distance-load-atHit);
      const atStop=advanceFurnace(cursor,atHit,hit,running,arrival,fills);
      cursor={...fixedStop(items,atStop,end,distance),stopAt:hit,arrived:true};
      if (cursor.gaps) {
        cursor=advanceFurnace(cursor,delta-atHit,now,false,arrival);
      }
    } else if (cursor.gaps) cursor=advanceFurnace(cursor,delta,now,running,arrival);
  } else if (cursor.gaps) cursor=advanceFurnace(cursor,delta,now,running,arrival);
  if (cursor.load===0 && !cursor.stop) return cursor;
  const {anchor,start,remaining}=cursor;
  if (completed<anchor) return cursor;
  let left=parseCount(remaining);
  if (!Number.isSafeInteger(left) || (anchor===completed && left>0)) return cursor;
  let i=items.findIndex(r=>String(r.order)===start);
  if (i<0 || left>items[i].count) return cursor;
  let used=completed-anchor;
  while (used>=left) {
    if (rowId(items[i])===cursor.stop?.id) {
      const extracted=completed-anchor-used+left;
      return {...cursor,start:String(items[i].order),remaining:"0",anchor:null,estimated:true,halt:"",
        emptyAt:extracted ? arrival(extracted) : cursor.emptyAt??now};
    }
    used-=left;
    const next=items[i+1];
    if (!next || next.order!==items[i].order+1) {
      return {...cursor,start:String(items[i].order),remaining:"0",anchor:null,estimated:true,
        halt:stopReason(items[i].order,next)};
    }
    left=chargedCount(next,cursor.stop);
    i++;
  }
  return {...cursor,start:String(items[i].order),remaining:String(left-used),anchor:completed,estimated:true,halt:""};
}

// An explicit earlier baseline supersedes completions downstream of that row.
export function chooseLot(items,point,order) {
  const next={...(point.gaps?point:{}),...manualPosition(order)};
  if (!point.finished?.length) return next;
  const prior=new Set(items.filter(r=>!order || r.order<Number(order)).map(rowId));
  return {...next,finished:point.finished.filter(id=>prior.has(id))};
}

export function restoreLot(items,point) {
  if (!point.finished?.length) return point;
  const row=items.find(r=>rowId(r)===point.finished.at(-1));
  if (!row) return point;
  const next={...point,...manualPosition(String(row.order)),finished:point.finished.slice(0,-1)};
  // A correction must still fit before a fixed last charged piece.
  return correctionLimit(items,next)>0 ? next : point;
}
