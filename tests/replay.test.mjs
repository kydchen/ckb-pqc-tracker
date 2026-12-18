import {test} from "node:test";
import assert from "node:assert/strict";
import {PQ,DAO,BOUNTY} from "../docs/data.js";
import {hostLabel} from "../docs/share.js";
import {applyTransaction,percentString,summarize} from "../scripts/replay.mjs";
import {readReference,compareReference,indexedOutputs} from "../scripts/reference.mjs";

const hash = x => "0x"+x.repeat(64);
const args=hash("a"), blockHash=hash("b");
const cell = {capacity:"0x2540be400",lock:{...PQ,args},type:{code_hash:DAO,hash_type:"type",args:"0x"}};

function commit(live,id,events,outputs,inputs=[],canonical=blockHash) {
  const tx=hash(id);
  const record={tx,block:"0x1",index:"0x"+id,events:new Set(events)};
  const result={
    tx_status:{status:"committed",block_number:record.block,block_hash:blockHash,tx_index:record.index},
    transaction:{hash:tx,inputs,outputs}
  };
  applyTransaction(live,record,result,canonical);
}

test("forward replay spends outputs, counts direct locks once per argument and deducts the bounty",()=>{
  const live=new Map();
  commit(live,"1",["pq:output:0","bounty:output:1"],[cell,{...cell,lock:BOUNTY,type:null}]);
  commit(live,"2",["pq:input:0","pq:output:0","pq:output:1"],[cell,{...cell,type:null}],
    [{previous_output:{tx_hash:hash("1"),index:"0x0"}}]);
  const dao=Buffer.alloc(32);
  dao.writeBigUInt64LE(840_000_000_000_000_000n + 100_000_000_000n + 3n,0);
  dao.writeBigUInt64LE(3n,16);
  const s=summarize({number:"0x1",hash:blockHash,dao:"0x"+dao.toString("hex"),timestamp:"0x1"},live);
  assert.equal(s.balances.live_cells,2);
  assert.equal(s.balances.distinct_live_locks,1);
  assert.equal(s.balances.live_capacity_ckb,"200");
  assert.equal(s.balances.nervos_dao_face_capacity_ckb,"100");
  assert.equal(s.balances.circulating_supply_ckb,"900");
  assert.equal(s.balances.share_percent,"22.222222222222");
  assert.ok(s.cell_outputs_at_block.every(r=>r.tx_hash===hash("2")));
});

test("rejects stale blocks, unsupported lock arguments and missing events",()=>{
  assert.throws(()=>commit(new Map(),"1",["pq:output:0"],[cell],[],hash("f")),/canonical/);
  assert.throws(()=>commit(new Map(),"2",["pq:output:0"],[{...cell,lock:PQ}]),/arguments/);
  assert.throws(()=>commit(new Map(),"3",[],[cell]),/Indexed events/);
  assert.throws(()=>commit(new Map(),"4",["pq:input:0"],[]),/Indexed events/);
});

test("published reference is byte-pinned and an equal total cannot hide a different unspent set",()=>{
  const {data,outputs,percentage}=readReference();
  assert.equal(outputs.size,130);
  assert.equal(percentage,"0.512767443534");
  const copy=structuredClone(data);
  copy.block.time_utc=new Date(copy.block.time_utc_plus_8).toISOString();
  copy.balances.share_percent=percentage;
  copy.cell_outputs_at_block.reverse();
  compareReference(copy);
  const [first,second]=copy.cell_outputs_at_block;
  assert.throws(()=>indexedOutputs([first,first]),/Repeated/);
  first.capacity_shannons=(BigInt(first.capacity_shannons)+1n).toString();
  second.capacity_shannons=(BigInt(second.capacity_shannons)-1n).toString();
  assert.throws(()=>compareReference(copy),/Cell set/);
});

test("reports integer precision on large quantities and undefined DAO fraction on zero balance",()=>{
  assert.equal(percentString(25_667_532_959_060_470n,5_005_686_941_074_553_410n),"0.512767443534");
  assert.equal(percentString(2n,3n),"66.666666666667");
  assert.equal(percentString(0n,0n),null);
});

test("both share card formats retain the Pages project path without a query or fragment",()=>{
  assert.equal(hostLabel("https://kydchen.github.io/ckb-pqc-tracker/?lang=en#verification"),"kydchen.github.io/ckb-pqc-tracker");
  assert.equal(hostLabel("http://127.0.0.1:8080/site/"),"");
});
