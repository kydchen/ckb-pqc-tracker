import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {BOUNTY, DAO, MAINNET_GENESIS, PQ} from "../docs/data.js";
import {formatShannons} from "../docs/verification.js";

const BURN = 8_400_000_000n * 100_000_000n;
const hex = n => "0x" + n.toString(16);
const hashPattern = /^0x[0-9a-f]{64}$/;
const isPQ = lock => lock.code_hash === PQ.code_hash && lock.hash_type === PQ.hash_type;
const isBounty = lock => lock.code_hash === BOUNTY.code_hash && lock.hash_type === BOUNTY.hash_type && lock.args === BOUNTY.args;
const point = (tx, index) => tx + ":" + index;

// Requests contain only public CKB RPC methods. Retry a whole batch so
// incomplete or out-of-order responses never shift the requested IDs.
async function batch(url, calls) {
  const payload = calls.map(([method,params],id) => ({jsonrpc:"2.0", method, params, id}));
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify(payload), signal:AbortSignal.timeout(30_000)
      });
      if (!response.ok) throw new Error("RPC HTTP " + response.status);
      const rows = await response.json();
      assert(Array.isArray(rows) && rows.length === calls.length, "Incomplete RPC batch");
      const byId = new Map(rows.map(row => [row.id,row]));
      return payload.map(({id,method}) => {
        const row = byId.get(id);
        if (!row || row.error || row.result == null) throw new Error(method + " returned no usable result");
        return row.result;
      });
    } catch (error) {
      if (attempt >= 2) throw error;
      await delay(500 * 2 ** attempt);
    }
  }
}

async function getEvents(url, script, mode, height) {
  const key = {
    script, script_type:"lock", script_search_mode:mode, group_by_transaction:false,
    filter:{block_range:["0x0",hex(height + 1)]}
  };
  const events = [];
  const cursors = new Set();
  let cursor;
  for (;;) {
    const params = [key, "asc", "0x100"];
    if (cursor) params.push(cursor);
    const [page] = await batch(url,[["get_transactions",params]]);
    assert(Array.isArray(page.objects), "Expected input and output events");
    if (!page.objects.length) return events;
    events.push(...page.objects);
    cursor = page.last_cursor;
    assert(cursor && !cursors.has(cursor), "Indexer cursor did not advance");
    cursors.add(cursor);
  }
}

function orderedTransactions(pqEvents, bountyEvents, height) {
  const byTx = new Map();
  for (const [kind,events] of [["pq",pqEvents],["bounty",bountyEvents]]) {
    for (const event of events) {
      const {tx_hash:tx,block_number:block,tx_index:index,io_type:io,io_index:ordinal} = event;
      assert(hashPattern.test(tx) && Number.isSafeInteger(Number(block)) && Number(block) <= height);
      assert(["input","output"].includes(io) && Number.isSafeInteger(Number(ordinal)));
      if (!byTx.has(tx)) byTx.set(tx,{tx,block,index,events:new Set()});
      const record = byTx.get(tx);
      assert(record.block === block && record.index === index, "Inconsistent transaction position");
      const tag = [kind,io,Number(ordinal)].join(":");
      assert(!record.events.has(tag), "Duplicate index event");
      record.events.add(tag);
    }
  }
  return [...byTx.values()].sort((a,b) => Number(a.block)-Number(b.block) || Number(a.index)-Number(b.index));
}

export function applyTransaction(live, record, result, canonicalHash) {
  const {transaction:tx,tx_status:status} = result;
  assert(status.status==="committed" && status.block_hash===canonicalHash &&
    status.block_number===record.block && status.tx_index===record.index && tx.hash===record.tx,
    "Transaction is not in the expected canonical block");
  const observed = new Set();
  for (const [i,input] of tx.inputs.entries()) {
    const previous = input.previous_output;
    const key = point(previous.tx_hash, Number(previous.index));
    const spent = live.get(key);
    if (spent) {
      observed.add(spent.kind + ":input:" + i);
      live.delete(key);
    }
  }
  for (const [i,output] of tx.outputs.entries()) {
    const {lock,type} = output;
    if (!isPQ(lock) && !isBounty(lock)) continue;
    const kind = isPQ(lock) ? "pq" : "bounty";
    if (kind==="pq") assert(hashPattern.test(lock.args), "Unexpected SLH-DSA lock arguments");
    const key = point(tx.hash,i);
    assert(!live.has(key), "Duplicate outpoint");
    assert(/^0x[0-9a-f]+$/.test(output.capacity) && BigInt(output.capacity)>0n, "Invalid cell capacity");
    live.set(key,{
      kind,tx_hash:tx.hash,output_index:i,amount:BigInt(output.capacity),args:lock.args,
      dao:type?.code_hash===DAO && type.hash_type==="type" && type.args==="0x"
    });
    observed.add(kind + ":output:" + i);
  }
  assert.deepEqual(observed,record.events,"Indexed events disagree with transaction inputs and outputs");
}

export function percentString(part,total) {
  if (total===0n) return null;
  const scaled = (part * 100n * 10n**12n + total/2n) / total;
  return (scaled / 10n**12n) + "." + (scaled % 10n**12n).toString().padStart(12,"0");
}

export function summarize(header,live) {
  assert(hashPattern.test(header.dao) && hashPattern.test(header.hash), "Invalid CKB header");
  const bytes = Buffer.from(header.dao.slice(2),"hex");
  const issued = bytes.readBigUInt64LE(0), secondary = bytes.readBigUInt64LE(16);
  const locks = new Set(), outputs = [];
  let capacity = 0n, dao = 0n, bounty = 0n;
  for (const cell of live.values()) {
    if (cell.kind==="bounty") {
      bounty += cell.amount;
      continue;
    }
    capacity += cell.amount;
    if (cell.dao) dao += cell.amount;
    locks.add(cell.args);
    outputs.push({tx_hash:cell.tx_hash,output_index:cell.output_index,capacity_shannons:cell.amount.toString()});
  }
  outputs.sort((a,b) => a.tx_hash===b.tx_hash ? a.output_index-b.output_index : a.tx_hash<b.tx_hash ? -1 : 1);
  const supply = issued - secondary - BURN - bounty;
  assert(supply>0n && capacity<=supply, "Invalid circulating supply");
  return {
    network:"ckb-mainnet",
    block:{number:Number(header.number),hash:header.hash,time_utc:new Date(Number(header.timestamp)).toISOString()},
    lock:{code_hash:PQ.code_hash,hash_type:PQ.hash_type,args_bytes:32},
    supply_components_shannons:{
      c_i:issued.toString(),s_i:secondary.toString(),genesis_burn:BURN.toString(),bug_bounty:bounty.toString()
    },
    balances:{
      live_capacity_shannons:capacity.toString(),live_capacity_ckb:formatShannons(capacity),
      circulating_supply_shannons:supply.toString(),circulating_supply_ckb:formatShannons(supply),
      share_percent:percentString(capacity,supply),live_cells:outputs.length,distinct_live_locks:locks.size,
      nervos_dao_face_capacity_ckb:formatShannons(dao),dao_share_of_tracked_capacity_percent:percentString(dao,capacity)
    },
    cell_outputs_at_block:outputs
  };
}

// Unlike the browser's live-cell query, replay both locks forward from
// genesis. This works after a snapshot's original outputs have been spent.
export async function replay(url, requestedHeight) {
  const [genesis, tip] = await batch(url,[["get_block_hash",["0x0"]],["get_indexer_tip",[]]]);
  assert.equal(genesis,MAINNET_GENESIS,"Not CKB mainnet");
  const height = requestedHeight ?? Number(tip.block_number);
  assert(Number.isSafeInteger(height) && height>=18_363_853 && height<=Number(tip.block_number),
    "Block must be between the lock's deployment and the indexed tip");
  const [header] = await batch(url,[["get_header_by_number",[hex(height)]]]);
  assert.equal(Number(header.number),height);
  if (height===Number(tip.block_number)) assert.equal(header.hash,tip.block_hash,"Indexer tip changed");
  const [pqEvents,bountyEvents] = await Promise.all([
    getEvents(url,PQ,"prefix",height),getEvents(url,BOUNTY,"exact",height)
  ]);
  const rows = orderedTransactions(pqEvents,bountyEvents,height);
  const live = new Map();
  for (let offset=0; offset<rows.length; offset+=12) {
    const chunk = rows.slice(offset,offset+12);
    const blocks = [...new Set(chunk.map(r=>r.block))];
    const calls = [
      ...chunk.map(row=>["get_transaction",[row.tx]]),
      ...blocks.map(n=>["get_block_hash",[n]])
    ];
    const results = await batch(url,calls);
    const canonical = new Map(blocks.map((n,i)=>[n,results[chunk.length+i]]));
    chunk.forEach((row,i)=>applyTransaction(live,row,results[i],canonical.get(row.block)));
  }
  const [end,index] = await batch(url,[["get_block_hash",[header.number]],["get_indexer_tip",[]]]);
  assert(end===header.hash && Number(index.block_number)>=height,"Chain changed during replay");
  assert(bountyEvents.length>0, "Missing bounty address history");
  const snapshot = summarize(header,live);
  if (requestedHeight===undefined) {
    // The tip may have advanced during replay. Compare indexer totals only
    // after ruling out intervening changes to either tracked lock.
    const keys = [
      {script:PQ,script_type:"lock",script_search_mode:"prefix"},
      {script:BOUNTY,script_type:"lock",script_search_mode:"exact"}
    ];
    const caps = await batch(url,keys.map(key=>["get_cells_capacity",[key]]));
    const latest = Math.max(...caps.map(c=>Number(c.block_number)));
    assert(caps.every(c=>Number(c.block_number)>=height),"Indexer moved behind the chosen block");
    if (latest>height) {
      const filter = {block_range:[hex(height+1),hex(latest+1)]};
      const changes = await batch(url,keys.map(key=>["get_transactions",[{...key,filter},"asc","0x1"]]));
      assert(changes.every(page=>page.objects.length===0),"A tracked lock changed during replay. Retry or pin a block.");
    }
    assert.equal(BigInt(caps[0].capacity).toString(),snapshot.balances.live_capacity_shannons,"Live balance mismatch");
    assert.equal(BigInt(caps[1].capacity).toString(),snapshot.supply_components_shannons.bug_bounty,"Bounty balance mismatch");
    const [pinned] = await batch(url,[["get_block_hash",[header.number]]]);
    assert.equal(pinned,header.hash,"Block changed during the capacity cross-check");
  }
  snapshot.replay = {transactions:rows.length,lock_events:pqEvents.length,bounty_events:bountyEvents.length};
  return snapshot;
}
