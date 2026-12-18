import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {snapshotFrom} from "../docs/data.js";
import {formatShannons, evidencePercent, cellCsv} from "../docs/verification.js";

const asset = file => JSON.parse(readFileSync(new URL("../docs/"+file,import.meta.url),"utf8"));
const baseline = asset("baseline.json");
const evidence = asset("verification/baseline-21222334.json");

test("proof amounts and percentages preserve shannons beyond Number precision", () => {
  const audit = asset("verification/block-21223068.json");
  const units = value => {
    const [integer,fraction=""] = value.split(".");
    return BigInt(integer)*100_000_000n+BigInt(fraction.padEnd(8,"0"));
  };
  const cap = audit.balances.live_capacity_shannons;
  const supply = units(audit.balances.circulating_supply_ckb).toString();
  assert.equal(formatShannons(supply,"en-US"),"50,056,869,410.7455341");
  assert.equal(evidencePercent({capacityShannons:cap,supplyShannons:supply}),"0.512767%");
  assert.equal(evidencePercent({capacityShannons:"1",supplyShannons:"1000000000000"}),"<0.000001%");
  assert.equal(formatShannons("0"),"0");
  assert.equal(formatShannons("1"),"0.00000001");
  const outputs = audit.cell_outputs_at_block;
  assert.equal(outputs.length,audit.balances.live_cells);
  assert.equal(outputs.reduce((s,o)=>s+BigInt(o.capacity_shannons),0n),BigInt(cap));
  assert.equal(new Set(outputs.map(o=>o.tx_hash+":"+o.output_index)).size,outputs.length);
});

test("download rows, amounts and links belong to the same saved block", () => {
  const snap = snapshotFrom({...baseline,evidence});
  assert.equal(snap.evidence.blockHash,snap.hash);
  assert.equal(formatShannons(snap.evidence.supplyShannons),"50056361087.85947209");
  const [header,...rows] = cellCsv(snap).trimEnd().split("\r\n");
  assert.equal(header.split(",").length,7);
  assert.equal(rows.length,snap.cells);
  let sum=0n;
  for (const line of rows) {
    const [height,hash,tx,index,ckb,raw,link]=line.split(",");
    assert.equal(height,String(snap.block));
    assert.equal(hash,snap.hash);
    assert.match(index,/^\d+$/);
    assert.equal(link,"https://explorer.nervos.org/transaction/"+tx);
    assert.equal(ckb,formatShannons(raw));
    sum+=BigInt(raw);
  }
  assert.equal(sum.toString(),evidence.capacityShannons);
});

test("older caches and inconsistent receipts retain only their chart estimates", () => {
  const baselineOnly = snapshotFrom(baseline);
  assert.equal(baselineOnly.evidence,undefined);
  for (const wrong of [
    {blockHash:"0x"+"99".repeat(32)}, {capacityShannons:"-1"}, {supplyShannons:"0"},
    {outputs:evidence.outputs.slice(1)},
    {outputs:[evidence.outputs[1],...evidence.outputs.slice(1)]},
    {outputs:[["bad",0,"0"],...evidence.outputs.slice(1)]}
  ]) {
    assert.deepEqual(snapshotFrom({...baseline,evidence:{...evidence,...wrong}}),baselineOnly);
  }
});
