import {readReference} from "./reference.mjs";

const {data,outputs,digest,percentage} = readReference();
console.log(JSON.stringify({
  check:"offline snapshot checksum, unique outpoints and sum",
  block:data.block.number, sha256:digest, unique_outputs:outputs.size,
  summed_capacity_ckb:data.balances.live_capacity_ckb,
  recorded_supply_ckb:data.balances.circulating_supply_ckb,
  share_using_recorded_supply_percent:percentage
},null,2));
