// CKB mainnet. Deployment and circulating-supply references are linked in the UI.
export const RPCS = ["https://mainnet.ckb.dev/", "https://mainnet.ckbapp.dev/"];
export const PQ = {code_hash:"0x302d35982f865ebcbedb9a9360e40530ed32adb8e10b42fbbe70d8312ff7cedf",hash_type:"type",args:"0x"};
export const BOUNTY = {code_hash:"0x9bd7e06f3ecf4be0f2fcd2188b23f1b9fcc88e5d4b65a8637b17723bbda3cce8",hash_type:"type",args:"0x4d6d7c6d208c2e4e42348235afcf5f4d8e312fe7"};
export const DAO = "0x82d76d1b75fe2fd9a27dfbaa65a039221a380d76c926f378d3f81cf3e7e13f2e";
export const MAINNET_GENESIS = "0x92b197aa1fba0f63633922c61c92375c9c074a93e85963554f5499fe1450d0e5";
const UNIT = 100_000_000n;
const BURN = 8_400_000_000n * UNIT;
const DAY = 86_400_000;
const number = v => parseInt(v, 16);
const hex = v => "0x" + v.toString(16);
const whole = v => Number(v / UNIT) + Number(v % UNIT) / 1e8;
export const dayKey = time => new Date(new Date(time).getTime() + 8 * 3_600_000).toISOString().slice(0, 10);
const midnight = day => Date.parse(day + "T00:00:00+08:00");
const pqKey = {script:PQ, script_type:"lock", script_search_mode:"prefix"};
const bountyKey = {script:BOUNTY, script_type:"lock", script_search_mode:"exact"};
const keyOf = out => out.tx_hash + ":" + number(out.index);
const isPQ = lock => lock.code_hash === PQ.code_hash && lock.hash_type === PQ.hash_type;
const isBounty = lock => lock.code_hash === BOUNTY.code_hash && lock.hash_type === BOUNTY.hash_type && lock.args === BOUNTY.args;
const isDAO = type => type?.code_hash === DAO && type.hash_type === "type" && type.args === "0x";
function check(ok, why) { if (!ok) throw new Error(why); }
function checkedCell(output) {
  check(isPQ(output.lock) && /^0x[0-9a-f]{64}$/i.test(output.lock.args), "Unexpected SPHINCS+ lock arguments");
  return {amount: BigInt(output.capacity), address:output.lock.args, dao:isDAO(output.type)};
}
async function batch(url, calls) {
  if (!calls.length) return [];
  const body = calls.map(([method, params], id) => ({jsonrpc:"2.0",id,method,params}));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14500);
  try {
    const resp = await fetch(url, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:controller.signal,referrerPolicy:"no-referrer"});
    if (!resp.ok) throw new Error("RPC returned HTTP " + resp.status);
    const items = await resp.json();
    check(Array.isArray(items) && items.length === calls.length, "Incomplete RPC batch");
    const ordered = new Map(items.map(item => [item.id, item]));
    return calls.map((_,i) => {
      const result = ordered.get(i);
      check(result && !result.error && result.result != null, result?.error?.message || "Missing RPC result");
      return result.result;
    });
  } finally { clearTimeout(timeout); }
}
async function lookup(url, method, ids) {
  const found = new Map();
  const width = method === "get_transaction" ? 14 : 48;
  for (let pos=0; pos<ids.length; pos+=width) {
    const chunk = ids.slice(pos,pos+width);
    const answers = await batch(url,chunk.map(id => [method,[id]]));
    chunk.forEach((id,i) => found.set(id, answers[i]));
  }
  return found;
}
async function collect(url, method, key, initial) {
  let cursor = null, page = initial;
  const entries = [];
  do {
    if (!page) {
      const args = [key,"asc","0x200"];
      if (cursor) args.push(cursor);
      [page] = await batch(url,[[method,args]]);
    }
    check(Array.isArray(page.objects), "Invalid indexer reply");
    if (page.objects.length === 0) break;
    entries.push(...page.objects);
    if (page.objects.length < 512) break;
    check(page.last_cursor && page.last_cursor !== cursor, "Indexer cursor did not advance");
    cursor = page.last_cursor;
    page = null;
  } while (true);
  return entries;
}
function circulatingShannons(header,bounty) {
  check(/^0x[0-9a-f]{64}$/i.test(header.dao), "Invalid header DAO field");
  const bytes = Uint8Array.from(header.dao.slice(2).match(/../g), b => parseInt(b,16));
  const view = new DataView(bytes.buffer);
  const value = view.getBigUint64(0,true) - view.getBigUint64(16,true) - BURN - bounty;
  check(value > 0n, "Invalid circulating supply");
  return value;
}
function inventory(cells) {
  let amount = 0n, dao = 0n;
  const addrs = new Set();
  for (const cell of cells.values()) {
    amount += cell.amount;
    if (cell.dao) dao += cell.amount;
    addrs.add(cell.address);
  }
  return {amount,dao,addresses:addrs.size,cells:cells.size};
}
async function readTip(url) {
  const [start,genesis] = await batch(url,[["get_indexer_tip",[]],["get_block_hash",["0x0"]]]);
  check(genesis === MAINNET_GENESIS, "Unexpected CKB network");
  const search = {...pqKey,with_data:false};
  const [pqCap,bountyCap,first] = await batch(url,[
    ["get_cells_capacity",[pqKey]],["get_cells_capacity",[bountyKey]],["get_cells",[search,"asc","0x200"]]
  ]);
  const entries = await collect(url,"get_cells",search,first);
  const cells = new Map(entries.map(c => [keyOf(c.out_point),checkedCell(c.output)]));
  const summary = inventory(cells);
  check(cells.size === entries.length && summary.amount === BigInt(pqCap.capacity), "The live set changed during enumeration");
  const [header,end,startCanonical] = await batch(url,[
    ["get_header_by_number",[pqCap.block_number]],["get_indexer_tip",[]],["get_block_hash",[start.block_number]]
  ]);
  const h = number(header.number), begin = number(start.block_number), stop = number(end.block_number), bh = number(bountyCap.block_number);
  check(startCanonical === start.block_hash && header.hash === pqCap.block_hash &&
        begin <= h && h <= stop && begin <= bh && bh <= stop, "Indexer head changed during read");
  if (stop > begin) {
    const range = {block_range:[hex(begin+1),hex(stop+1)]};
    const changes = await batch(url, [pqKey,bountyKey].map(k => ["get_transactions",[{...k,filter:range},"asc","0x1"]]));
    check(changes.every(c => c.objects.length===0), "Relevant cells changed during enumeration");
  } else {
    check(start.block_hash === end.block_hash && header.hash === end.block_hash && bountyCap.block_hash === end.block_hash,"Chain reorganization");
  }
  const bounty = BigInt(bountyCap.capacity);
  const supplyShannons = circulatingShannons(header,bounty);
  check(summary.amount <= supplyShannons, "Numerator exceeds circulating supply");
  const supply = whole(supplyShannons), capacity = whole(summary.amount);
  const evidence = {
    blockHash: header.hash,
    capacityShannons: summary.amount.toString(),
    supplyShannons: supplyShannons.toString(),
    outputs: entries.map(cell => [cell.out_point.tx_hash,number(cell.out_point.index),BigInt(cell.output.capacity).toString()])
  };
  const timestamp = new Date(number(header.timestamp)).toISOString();
  return {url,header,cells,bounty,snapshot:{block:h,hash:header.hash,timestamp,capacity,supply,
       percent:100*capacity/supply,addresses:summary.addresses,cells:summary.cells,dao:whole(summary.dao),evidence}};
}
export async function liveSnapshot() {
  let last;
  for (const url of RPCS) {
    try { return await readTip(url); } catch (err) { last = err; }
  }
  throw last;
}
export function snapshotFrom(base) {
  const r=base.rows.at(-1);
  const snapshot={block:base.block,hash:base.hash,timestamp:base.timestamp,capacity:r[1],supply:r[2],
    percent:100*r[1]/r[2],addresses:r[3],cells:r[4],dao:r[5]};
  if (matchesSnapshot(base.evidence,snapshot)) snapshot.evidence=base.evidence;
  return snapshot;
}

// Old caches have only rounded chart numbers. Only attach exact amounts and
// output references when they agree with the saved block and its live set.
function matchesSnapshot(evidence,snapshot) {
  if (!evidence || evidence.blockHash !== snapshot.hash || !Array.isArray(evidence.outputs) ||
      evidence.outputs.length !== snapshot.cells) return false;
  const amount = value => typeof value === "string" && /^(0|[1-9][0-9]{0,19})$/.test(value);
  if (!amount(evidence.capacityShannons) || !amount(evidence.supplyShannons)) return false;
  const capacity=BigInt(evidence.capacityShannons), supply=BigInt(evidence.supplyShannons);
  const agrees = (units, number) => Math.abs(whole(units)-number) <= Number.EPSILON*Math.max(1,number);
  if (supply<=0n || capacity>supply || !agrees(capacity,snapshot.capacity) || !agrees(supply,snapshot.supply)) return false;
  let sum=0n;
  const seen=new Set();
  for (const row of evidence.outputs) {
    if (!Array.isArray(row) || row.length !== 3) return false;
    const [hash,index,units]=row;
    if (typeof hash!=="string" || !/^0x[0-9a-f]{64}$/.test(hash) || !Number.isSafeInteger(index) ||
        index<0 || index>0xffffffff || !amount(units)) return false;
    const key=hash+":"+index;
    if (seen.has(key)) return false;
    seen.add(key);
    sum+=BigInt(units);
  }
  return sum===capacity;
}
const briefRow = s => [dayKey(s.timestamp),s.capacity,s.supply,s.addresses,s.cells,s.dao];
function newSeries(earlier, tail, snap) {
  return {block:snap.block,hash:snap.hash,timestamp:snap.timestamp,day:dayKey(snap.timestamp),rows:earlier.concat(tail),evidence:snap.evidence};
}
// Find each UTC+8 daily cutoff using the chain headers; the last (partial) day is the actual snapshot block.
async function closingHeaders(url, days, base, header) {
  const tipDay=dayKey(number(header.timestamp));
  const found=new Map([[tipDay,header]]);
  const pending = days.filter(d => d !== tipDay).map(day=>({day,time:midnight(day)+DAY,lo:base.block,hi:number(header.number)}));
  const cache=new Map([[header.number,header]]);
  while (pending.some(r => r.hi-r.lo>1)) {
    const work=pending.filter(r => r.hi-r.lo>1);
    const mids=[...new Set(work.map(r=>hex(Math.floor((r.lo+r.hi)/2))))].filter(h=>!cache.has(h));
    for (const [k,v] of await lookup(url,"get_header_by_number",mids)) cache.set(k,v);
    for (const r of work) {
      const mid=Math.floor((r.lo+r.hi)/2);
      if (number(cache.get(hex(mid)).timestamp)<r.time) r.lo=mid;
      else r.hi=mid;
    }
  }
  const missing=[...new Set(pending.map(r=>hex(r.lo)))].filter(h=>!cache.has(h));
  for (const [k,v] of await lookup(url,"get_header_by_number",missing)) cache.set(k,v);
  for (const r of pending) found.set(r.day,cache.get(hex(r.lo)));
  return found;
}
export async function extendHistory(base, live) {
  const {url,header,snapshot:snap} = live;
  check(snap.block>=base.block,"Node behind the saved baseline");
  const latestDay=dayKey(snap.timestamp);
  if (latestDay===base.day) return newSeries(base.rows.slice(0,-1),[briefRow(snap)],snap);
  const [canonical]=await batch(url,[["get_block_hash",[hex(base.block)]]]);
  check(canonical===base.hash,"Stored baseline is on a different chain");
  const days=[];
  for(let t=midnight(base.day);t<=midnight(latestDay);t+=DAY) days.push(dayKey(t));
  const range={block_range:[hex(base.block+1),hex(snap.block+1)]};
  const [pqEvents,bountyEvents,ends]=await Promise.all([
    collect(url,"get_transactions",{...pqKey,group_by_transaction:false,filter:range}),
    collect(url,"get_transactions",{...bountyKey,group_by_transaction:false,filter:range}),
    closingHeaders(url,days,base,header)
  ]);
  const eventList=[...pqEvents.map(e=>({...e,kind:"pq"})),...bountyEvents.map(e=>({...e,kind:"bounty"}))];
  const ids=[...new Set(eventList.map(e=>e.tx_hash))];
  const tx=await lookup(url,"get_transaction",ids);
  const prevNeeded=new Set();
  for(const e of eventList) {
    const row=tx.get(e.tx_hash);
    check(row.tx_status.status==="committed" && row.tx_status.block_number===e.block_number,"Transaction not on indexed chain");
    if(e.io_type==="input") {
      const p=row.transaction.inputs[number(e.io_index)].previous_output.tx_hash;
      if(!tx.has(p)) prevNeeded.add(p);
    }
  }
  for(const [k,v] of await lookup(url,"get_transaction",[...prevNeeded])) tx.set(k,v);
  eventList.sort((a,b)=> number(b.block_number)-number(a.block_number) || number(b.tx_index)-number(a.tx_index) || (a.io_type===b.io_type?0:a.io_type==="output"?-1:1));
  const cells=new Map(live.cells);
  let bounty=live.bounty, ix=0;
  function rewind(e) {
    const current=tx.get(e.tx_hash).transaction, index=number(e.io_index), output=e.io_type==="output";
    const point=output?{tx_hash:e.tx_hash,index:e.io_index}:current.inputs[index].previous_output;
    const cell=output?current.outputs[index]:tx.get(point.tx_hash).transaction.outputs[number(point.index)];
    if(e.kind==="bounty") {
      check(isBounty(cell.lock),"Unexpected bounty lock");
      bounty += (output?-1n:1n)*BigInt(cell.capacity);
    } else if(output) {
      check(cells.delete(keyOf(point)),"Missing output in reverse replay");
    } else {
      check(!cells.has(keyOf(point)),"Duplicate previous output");
      cells.set(keyOf(point),checkedCell(cell));
    }
  }
  const tail=[];
  for(const day of days.slice().reverse()) {
    const close=ends.get(day), height=number(close.number);
    while(ix<eventList.length && number(eventList[ix].block_number)>height) rewind(eventList[ix++]);
    const v=inventory(cells);
    tail.push([day,whole(v.amount),whole(circulatingShannons(close,bounty)),v.addresses,v.cells,whole(v.dao)]);
  }
  while(ix<eventList.length) rewind(eventList[ix++]);
  const previous=base.rows.at(-1), back=inventory(cells);
  check(Math.abs(whole(back.amount)-previous[1])<.00001 && back.addresses===previous[3] && back.cells===previous[4] &&
        Math.abs(whole(back.dao)-previous[5])<.00001,"Historical replay did not reconcile with the baseline");
  return newSeries(base.rows.slice(0,-1),tail.reverse(),snap);
}
