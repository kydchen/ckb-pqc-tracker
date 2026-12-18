import {parseArgs} from "node:util";
import {mkdir, mkdtemp, readFile, rename, rm, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {RPCS} from "../docs/data.js";
import {cellCsv} from "../docs/verification.js";
import {replay} from "./replay.mjs";
import {compareReference, referenceBlock} from "./reference.mjs";

async function archive(snapshot, dir) {
  const {block,cell_outputs_at_block:rows} = snapshot;
  const csv = cellCsv({
    block:block.number,hash:block.hash,
    evidence:{outputs:rows.map(r=>[r.tx_hash,r.output_index,r.capacity_shannons])}
  });
  const payload = JSON.stringify(snapshot,null,2)+"\n";
  const target = join(dir,"block-"+block.number);
  await mkdir(dir,{recursive:true});
  const stage = await mkdtemp(join(dir,".pending-"));
  try {
    await writeFile(join(stage,"snapshot.json"),payload);
    await writeFile(join(stage,"cells.csv"),csv);
    try {
      await rename(stage,target);
    } catch (error) {
      if (!["EEXIST","ENOTEMPTY"].includes(error.code)) throw error;
      const old = await readFile(join(target,"snapshot.json"),"utf8");
      const oldCsv = await readFile(join(target,"cells.csv"),"utf8");
      if (old!==payload || oldCsv!==csv) throw new Error("Different archive already exists at "+target);
    }
  } finally {
    await rm(stage,{recursive:true,force:true});
  }
  return target;
}

const {values} = parseArgs({options:{
  block:{type:"string"},rpc:{type:"string"},out:{type:"string"},help:{type:"boolean"}
}});
if (values.help) {
  console.log("node scripts/recompute.mjs [--block HEIGHT] [--rpc URL] [--out DIRECTORY]");
  process.exit(0);
}
if (values.block!==undefined && !/^[1-9][0-9]*$/.test(values.block)) throw new Error("Provide a decimal block height");
const height = values.block ? Number(values.block) : undefined;
const endpoints = values.rpc===undefined ? RPCS : [values.rpc];
let snapshot;
for (const [index,url] of endpoints.entries()) {
  try {
    snapshot = await replay(url,height);
    break;
  } catch (error) {
    if (index===endpoints.length-1) throw error;
    console.error("RPC replay failed. Retrying from the start on the next mainnet endpoint.",error.message);
  }
}
const {cell_outputs_at_block,...summary} = snapshot;
if (height===referenceBlock) {
  compareReference(snapshot);
  summary.reference_match = true;
}
if (values.out) summary.archive = await archive(snapshot,values.out);
console.log(JSON.stringify(summary,null,2));
