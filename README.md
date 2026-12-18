# CKB mainnet block archives

[Live tracker](https://kydchen.github.io/ckb-pqc-tracker/) · [Method and source](https://github.com/kydchen/ckb-pqc-tracker/tree/main#recompute-from-mainnet) · [Workflow runs](https://github.com/kydchen/ckb-pqc-tracker/actions/workflows/archive.yml)

Each folder contains a mainnet reading from a transaction replay. The block height, hash and UTC time in `snapshot.json` identify the observation. The commit time records publication. The job samples the indexed tip and may be delayed or skipped. A reading is valid for its own block, even when there are gaps between samples.

- `snapshot.json` includes the lock, supply components, balances, replay counts and unspent outputs.
- `cells.csv` has one row per output. Sum `capacity_shannons` as integers. One CKB is 100,000,000 shannons. Use the transaction link and output index to inspect a particular Cell.

To reproduce a folder, check out the [main branch](https://github.com/kydchen/ckb-pqc-tracker/tree/main) with Node.js 22+ and run the following command with its block number.

```sh
node scripts/recompute.mjs --block 21223068 --out archives
```

[Block 21,223,068](block-21223068/) is a historical regression case independently replayed against the [original public snapshot](https://github.com/kydchen/ckb-slh-dsa-snapshots/blob/b7ceb91401e1aaf5f896867783d7aa954e9a60b0/block-21223068.json). See the main branch for scope, limitations and feedback.
