// Size, defect grade, temperature and production deadline are optional display fields. Only order and counts drive allocation.
// Numbers are validated before they can affect the advisory result.
const norm = v=>v.normalize("NFKC").replace(/\s/g,"");
function tsv(raw){
 const rows=[]; let row=[], s="", quoted=false, closed=false;
 for(let i=0;i<raw.length;i++){
  const c=raw[i];
  if(quoted){ if(c==='"'){if(raw[i+1]==='"'){s+='"';i++;}else{quoted=false;closed=true;}}else s+=c;continue; }
  if(c==='"'&&!s&&!closed){quoted=true;continue;}
  if(c==='\t'||c==='\r'||c==='\n'){
   row.push(s);s="";closed=false;
   if(c!=='\t'){rows.push(row);row=[];if(c==='\r'&&raw[i+1]==='\n')i++;}
   continue;
  }
  if(closed) throw Error("따옴표로 묶인 셀 뒤에 잘못된 문자가 있어요.");
  s+=c;
 }
 if(quoted)throw Error("따옴표가 닫히지 않은 셀이 있어요.");
 row.push(s);rows.push(row);return rows;
}
export const parseCount = s => /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s) ? Number(s.replace(/,/g,"")) : NaN;
function header(row) {
  const names = row.map(v=>{
    const name=norm(v).toLowerCase();
    return name==="주문칫수" ? "주문치수" : name;
  });
  // Prefer the original Excel column when both labels appear in a full sheet.
  const fields=["lot번호",names.includes("규격약호")?"규격약호":"재질","본수","장입순서"];
  const indices = fields.map(name=>names.indexOf(name));
  if (indices.includes(-1)) return null;
  if (fields.some((name,i)=>names.lastIndexOf(name)!==indices[i]))
    throw Error("필수 열 이름이 중복됩니다. 한 장표만 복사해 주세요.");
  // Full A:I template: never substitute the nearby planned count for G.
  if (indices[0]===2 && indices[1]===3 && indices[3]===8 && indices[2]!==6)
    throw Error("G열이 본수가 아닙니다. 원본 장표의 열 위치를 확인해 주세요.");
  const unique=name=>names.indexOf(name)===names.lastIndexOf(name) ? names.indexOf(name) : -1;
  return {indices,grade:unique("결함등급"),temperature:unique("추출온도"),size:unique("주문치수"),deadline:unique("생산기한일")};
}
const invalidId=s=>!s || /[\u0000-\u001f\u202a-\u202e\u2066-\u2069]|^#(N\/A|REF!|VALUE!|DIV\/0!|NAME\?|NUM!|NULL!)$/i.test(s);
// Use calendar days, not elapsed hours. Local midnight and DST must not shift D-day.
const dayMs=86400000;
export function localDay(now) {
  const d=new Date(now*1000);
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/dayMs;
}

function readDeadline(value) {
  const raw=value.normalize("NFKC").trim();
  const match=/^(\d{4})(\d{2})(\d{2})$/.exec(raw)
    ?? /^(\d{4})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})\.?$/.exec(raw)
    ?? /^(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일$/.exec(raw);
  if (!match) return null;
  const [,year,month,day]=match.map(Number);
  const date=new Date(Date.UTC(year,month-1,day));
  if (date.getUTCFullYear()!==year || date.getUTCMonth()!==month-1 || date.getUTCDate()!==day) return null;
  return {date:date.toISOString().slice(0,10),day:date.getTime()/dayMs};
}

export function deadlineStatus(days) {
  if (days<0) return {tone:"late",label:"D+"+(-days)};
  if (days===0) return {tone:"today",label:"D-Day"};
  return {tone:days<=7?"soon":days<=15?"near":"normal",label:"D-"+days};
}

function setDisplayFields(item,size,temperature,deadline,grade) {
  const number=/^0*([1-4])(?:등급)?$/.exec(norm(grade??""));
  if (number) item.grade=number[1];
  if (deadline && deadline!=="-" && deadline!=="—") item.deadline=readDeadline(deadline);
  if (size && size.length<=24 &&
      /^(?:[ØøΦφ⌀] *)?\d+(?:[.,]\d+)?(?: *[xX×*] *\d+(?:[.,]\d+)?){0,2}(?: *(?:mm|㎜|[ØøΦφ⌀]))?$/i.test(size))
    item.size=size;
  // Keep the clipboard spelling, including thousands separators, decimals and units.
  if (temperature && /^[+−-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?(?:[ \u00a0]*(?:℃|°[ ]?C|°))?$/i.test(temperature))
    item.temperature=temperature;
}

export function manualLot(fields) {
  const lot=fields.lot.trim(), spec=fields.spec.trim(), count=parseCount(fields.count.trim());
  const size=fields.size.trim(), temperature=fields.temperature.trim();
  if (invalidId(lot) || invalidId(spec)) throw Error("LOT 번호와 재질을 확인하세요.");
  if (!Number.isSafeInteger(count) || count<1) throw Error("본수는 1 이상의 정수로 입력하세요.");
  const row={lot,spec,count};
  setDisplayFields(row,size,temperature,fields.deadline?.trim(),fields.grade);
  if (fields.grade?.trim() && !row.grade) throw Error("결함등급은 1~4 중에서 선택하세요.");
  if (row.deadline===null) throw Error("생산기한일을 확인하세요. 예시  2026-12-31");
  if (size && !row.size) throw Error("주문치수를 확인하세요. 예시  Ø 22, 150×150");
  if (temperature && !row.temperature) throw Error("추출온도를 숫자로 입력하세요. 예시  1180");
  return row;
}

// Compare the dimensions only. Keep the sheet's original spelling for display.
function dimensions(size) {
  return size.match(/\d+(?:[.,]\d+)?/g).map(n=>n.replace(",",".")
    .replace(/^0+(?=\d)/,"").replace(/(\.\d*?)0+$/,"$1").replace(/\.$/,"")).join("x");
}
export function sizeChanged(previous,row) {
  return Boolean(previous?.size && row.size && previous.order+1===row.order &&
    dimensions(previous.size)!==dimensions(row.size));
}

function degrees(text) {
  return parseFloat(text.replaceAll(",","").replace("−","-"));
}
export function temperatureChange(previous,row) {
  if (!previous?.temperature || !row.temperature || previous.order+1!==row.order) return "";
  const from=degrees(previous.temperature), to=degrees(row.temperature);
  return to>from?"↑":to<from?"↓":"";
}

export function parseLots(raw) {
  if (raw.length>2_000_000) throw Error("복사 범위가 너무 큽니다. 제목과 사용 중인 행만 복사해 주세요.");
  const records=tsv(raw.replace(/^\uFEFF/,""));
  const items=[], seen=new Set();
  let idx, optional, sum=0, declared=null;
  for (const [n,row] of records.entries()) {
    const cols=row.map(v=>v.trim());
    if (!cols.some(Boolean)) continue;
    const head=header(cols);
    if (head) {
      if (idx && head.indices.some((v,i)=>v!==idx[i])) throw Error("표 중간에 열 위치가 바뀝니다. 한 장표만 복사해 주세요.");
      idx=head.indices;
      optional=head;
      continue;
    }
    if (!idx) continue;
    const [lot,spec,g,o]=idx.map(i=>cols[i]||"");
    const label=cols.slice(0,idx[2]).find(v=>/^(합계|총합계|소계|총계)$/.test(norm(v)));
    if (label && !o && (!lot || lot===label) && (!spec || spec===label)) {
      if (norm(label)!=="소계" && g) {
        if (!Number.isSafeInteger(parseCount(g)) || declared!==null) throw Error("본수 합계 행을 확인해 주세요.");
        declared=parseCount(g);
      }
      continue;
    }
    const count=parseCount(g), order=parseCount(o);
    if (invalidId(lot) || invalidId(spec) || !Number.isSafeInteger(order) || order<1 || !Number.isSafeInteger(count))
      throw Error("표 "+(n+1)+"행의 Lot번호·재질·본수·장입순서를 확인해 주세요.");
    if (seen.has(order)) throw Error("장입순서 "+order+"번이 중복됩니다. 원본을 확인해 주세요.");
    seen.add(order);
    sum+=count;
    if (!Number.isSafeInteger(sum)) throw Error("본수 합계가 계산 범위를 넘습니다.");
    const item={order,lot,spec,count};
    setDisplayFields(item,cols[optional.size],cols[optional.temperature],cols[optional.deadline],cols[optional.grade]);
    items.push(item);
  }
  if (!idx) throw Error("Lot번호, 재질, 본수(G열), 장입순서가 있는 헤더를 포함해 복사해 주세요.");
  if (!items.length) throw Error("헤더 아래에 장입할 데이터가 없습니다.");
  if (declared!==null && declared!==sum) throw Error("표의 본수 합계와 읽은 본수 합계가 다릅니다. 누락된 행을 확인해 주세요.");
  return items.sort((a,b)=>a.order-b.order);
}

// The nth extraction ends before that run's post-production inspection.
// Use the live forecast's remaining delays and partial pitch, not its historical start.
export function extractionAt(plan,now,n) {
  if (!Number.isSafeInteger(n) || n<1 || plan.quantity==null || n>plan.quantity) return null;
  let at=now;
  for (const r of plan.rows) {
    if (r.pending) break;
    at+=r.changeLeft;
    if (n<=r.needed) return at+n*r.pitch-r.credit;
    at+=r.needed*r.pitch-r.credit+r.checkLeft;
    n-=r.needed;
  }
  return null;
}

export function allocateLots(items,start,remainingText,target) {
  if (start==="" || remainingText==="" || !Number.isSafeInteger(target) || target<0) return null;
  const seq=[...items].sort((a,b)=>a.order-b.order);
  const i=seq.findIndex(r=>String(r.order)===String(start));
  if (i<0) return null;
  const remaining=parseCount(String(remainingText));
  if (!Number.isSafeInteger(remaining) || remaining>seq[i].count)
    return {error:"현재 LOT의 로내 잔량은 0~"+seq[i].count+"본으로 입력해 주세요."};
  let total=0, stop=null, limit=null;
  const rows=seq.map((r,j)=>{
    const prev=seq[j-1];
    const gap=prev && r.order!==prev.order+1;
    const available=j===i?remaining:r.count;
    let take=0;
    if (j>=i && total<target && !limit) {
      if (j>i && gap) limit={...r,reason:"장입순서 누락"};
      else {
        take=Math.min(available,target-total);
        total+=take;
        if (take>0) stop={...r,take,available,left:available-take,through:r.count-available+take};
      }
    }
    const state=j<i?"before":j===i?"start":take?"use":"after";
    return {...r,state,available,take,total,left:available-take};
  });
  return {rows,total,stop,limit,short:target-total};
}
