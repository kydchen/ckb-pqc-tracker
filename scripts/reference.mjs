import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {PQ} from "../docs/data.js";
import {formatShannons} from "../docs/verification.js";
import {percentString} from "./replay.mjs";

// kydchen/ckb-slh-dsa-snapshots at b7ceb91401e1aaf5f896867783d7aa954e9a60b0
export const referenceBlock = 21_223_068;
const digest = "6c116459b9b46e05cb7f4c2a0e19f8c40edc77da9a0e0f682858a8cf2b107d71";
const referenceFile = new URL("../docs/verification/block-21223068.json",import.meta.url);

export function indexedOutputs(rows) {
  const indexed = new Map();
  for (const {tx_hash,output_index,capacity_shannons} of rows) {
    assert(/^0x[0-9a-f]{64}$/.test(tx_hash) && Number.isSafeInteger(output_index) && output_index>=0);
    assert(typeof capacity_shannons==="string" && /^[1-9][0-9]*$/.test(capacity_shannons));
    const key = tx_hash + ":" + output_index;
    assert(!indexed.has(key),"Repeated transaction output");
    indexed.set(key,BigInt(capacity_shannons));
  }
  return indexed;
}

export function readReference() {
  const bytes = readFileSync(referenceFile);
  assert.equal(createHash("sha256").update(bytes).digest("hex"),digest,"Published snapshot bytes changed");
  const data = JSON.parse(bytes);
  const {balances:b,block,lock} = data;
  assert.equal(data.network,"ckb-mainnet");
  assert.equal(block.number,referenceBlock);
  assert.equal(lock.code_hash,PQ.code_hash);
  assert.equal(lock.hash_type,PQ.hash_type);
  assert.equal(lock.args_bytes,32);
  const outputs = indexedOutputs(data.cell_outputs_at_block);
  const sum = [...outputs.values()].reduce((total,n)=>total+n,0n);
  assert.equal(outputs.size,b.live_cells);
  assert.equal(sum.toString(),b.live_capacity_shannons);
  assert.equal(formatShannons(sum),b.live_capacity_ckb);
  const [whole,fraction=""] = b.circulating_supply_ckb.split(".");
  const supply = BigInt(whole+fraction.padEnd(8,"0"));
  const percentage = percentString(sum,supply);
  const [integer,digits] = b.share_percent.split(".");
  assert(/^\d+$/.test(integer) && /^\d+$/.test(digits));
  const scale = 10n ** BigInt(digits.length);
  const recorded = BigInt(integer + digits);
  const delta = sum * 100n * scale - recorded * supply;
  assert(delta * 2n >= -supply && delta * 2n <= supply,"Recorded share differs from the exact ratio");
  return {data,outputs,digest,percentage};
}

export function compareReference(snapshot) {
  const {data,outputs,percentage} = readReference();
  assert.equal(snapshot.block.number,referenceBlock);
  assert.equal(snapshot.block.hash,data.block.hash);
  assert.equal(Date.parse(snapshot.block.time_utc),Date.parse(data.block.time_utc_plus_8));
  assert.equal(snapshot.lock.code_hash,data.lock.code_hash);
  assert.equal(snapshot.lock.hash_type,data.lock.hash_type);
  assert.equal(snapshot.lock.args_bytes,data.lock.args_bytes);
  assert.deepEqual(indexedOutputs(snapshot.cell_outputs_at_block),outputs,"Cell set or amounts changed");
  for (const field of ["live_cells","distinct_live_locks","live_capacity_shannons","live_capacity_ckb",
    "circulating_supply_ckb","nervos_dao_face_capacity_ckb"]) {
    assert.equal(snapshot.balances[field],data.balances[field],field+" mismatch");
  }
  assert.equal(snapshot.balances.share_percent,percentage);
}
