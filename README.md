# CKB Quantum Tracker

[Live tracker](https://kydchen.github.io/ckb-pqc-tracker/) · [Verify in English](https://kydchen.github.io/ckb-pqc-tracker/?lang=en#verification) · [中文](https://kydchen.github.io/ckb-pqc-tracker/?lang=zh) · [Block archives](https://github.com/kydchen/ckb-pqc-tracker/tree/archive)

**What share of circulating CKB is held directly under the SLH-DSA (SPHINCS+) mainnet lock?** This independent community project measures that share by CKB value. It has no official affiliation with or endorsement from CKBA or PQCA.

Click the large percentage to see the exact balances, mainnet block, hash, time and calculation. The panel fixes the block until you close it. Download its CSV to check each transaction and output index. The [Explorer Referring Cells table](https://explorer.nervos.org/en/script/0x302d35982f865ebcbedb9a9360e40530ed32adb8e10b42fbbe70d8312ff7cedf/type/referring_cells) follows the current chain. Use its paginated rows if the overview counter displays zero. An output unspent at an earlier height may have since been spent.

## Recompute from mainnet

Use Node.js 22 or newer. The command runs with built-in modules and requires no dependencies, API key, wallet or account.

```sh
git clone https://github.com/kydchen/ckb-pqc-tracker.git
cd ckb-pqc-tracker
node scripts/recompute.mjs
```

The last line is the entire live check. It prints the chosen indexed block, hash, UTC timestamp, supply components, unspent balance, circulating supply, share, Cell count, distinct funded locks, Nervos DAO balance and replay counts. Two live checks may select different blocks. For an exact comparison, copy the command shown in the verification panel and compare the block hash first.

```sh
node scripts/recompute.mjs --block 21223068 --out archives
```

This reconstructs a historical mainnet block and writes [snapshot.json](https://github.com/kydchen/ckb-pqc-tracker/blob/archive/block-21223068/snapshot.json) and [cells.csv](https://github.com/kydchen/ckb-pqc-tracker/blob/archive/block-21223068/cells.csv) under `archives/block-21223068/`. Omit `--out` for summary output only. Add `--rpc URL` to use an independently operated, fully synced CKB mainnet node with the indexer and historical transactions available. Supported heights start at block 18,363,853.

### Two different checks at block 21,223,068

| Command | What it verifies |
| --- | --- |
| `node scripts/check-snapshot.mjs` | Offline file integrity, 130 unique output keys, summed face value and the percentage using the **recorded** supply. This cannot independently establish the chain state. |
| `node scripts/recompute.mjs --block 21223068` | Retrieves historical transactions and the block header from mainnet, reconstructs the unspent outputs and supply, then compares every output and amount to the reference. A match prints `"reference_match": true`. A mismatch exits with an error. |

The [original snapshot](https://github.com/kydchen/ckb-slh-dsa-snapshots/blob/b7ceb91401e1aaf5f896867783d7aa954e9a60b0/block-21223068.json) is preserved [byte for byte](docs/verification/block-21223068.json). Its SHA-256 is `6c116459b9b46e05cb7f4c2a0e19f8c40edc77da9a0e0f682858a8cf2b107d71`.

| Historical observation | Value |
| --- | ---: |
| [Block 21,223,068](https://explorer.nervos.org/block/0x95646636259a708752e18d02d8aca0735135064eced1cd29bf64e75af0119e69) | 2026-12-10 09:38:47.851 UTC |
| Unspent Cells / distinct locks | 130 / 47 |
| Direct lock capacity | 256,675,329.5906047 CKB |
| Circulating supply | 50,056,869,410.7455341 CKB |
| Share of circulating supply | 0.512767443534% |
| Of that direct capacity, held in Nervos DAO Cells | 240,175,142.1356033 CKB (93.57%) |

The headline rounds this historical reading to 0.51%. The live value changes. A few large deposits can move the share substantially.

## Definition and evidence

At one mainnet block **H**, compute `100 × sum(live matching Cell capacity at H) / circulating CKB at H`. Both balances use integer shannons. One CKB equals 100,000,000 shannons. Keep the decimal strings intact when importing JSON or CSV. Rounding is for display only.

- **Numerator.** Match the [deployed mainnet lock](https://github.com/nervosnetwork/quantum-resistant-lock-script/blob/a4c988a3ca2165581469b440f99aa4c8835abe35/README.md#mainnet) by `code_hash = 0x302d35982f865ebcbedb9a9360e40530ed32adb8e10b42fbbe70d8312ff7cedf`, `hash_type = type` and [32-byte arguments](https://github.com/nervosnetwork/quantum-resistant-lock-script/blob/main/docs/advanced.md#script-args). Sum each unspent output once by transaction hash and output index. Include the face value of Nervos DAO Cells. Unclaimed compensation is excluded. Unexpected argument lengths stop the reading for review.
- **Denominator.** Apply the [CKB Explorer circulating supply formula](https://github.com/nervosnetwork/ckb-explorer/blob/2f78457261b66a998f34a523a6c36ca4cb49f2fc/app/models/market_data.rb#L111-L115) for this lock's lifetime. The scheduled allocation locks had expired before deployment. Read `C_i` and `S_i` as little-endian unsigned 64-bit integers at byte offsets 0 and 16 of the same header's DAO field. Subtract `S_i`, the 8.4 billion CKB genesis burn and the bug bounty lock's unspent balance from `C_i`. The [script constants](docs/data.js) include the exact bounty lock. A change to Explorer's definition would require a review.
- **Cross-check.** [The browser](docs/data.js) enumerates live Cells with `get_cells` and checks the sum against `get_cells_capacity`. [The CLI](scripts/replay.mjs) instead pages through `get_transactions` for both locks through H, fetches the committed transactions, checks their canonical block positions, adds outputs and removes spends in transaction order. It checks the target block hash again after replay. In live mode it also compares both totals with current indexed capacity and rejects intervening changes to either lock. The historical replay uses no current balances.
- **Trust boundary.** Both paths check the mainnet genesis hash and use the [public RPC endpoints](https://docs.nervos.org/docs/getting-started/rpcs) at [mainnet.ckb.dev](https://mainnet.ckb.dev/) and [mainnet.ckbapp.dev](https://mainnet.ckbapp.dev/) in fallback order. They share script constants and rely on the selected indexer's completeness. Neither is a consensus proof or a vote across independent nodes. A reorganization can replace a recent block. See the [CKB RPC reference](https://github.com/nervosnetwork/ckb/blob/develop/rpc/README.md).

## Reading the dashboard

The share measures CKB value under one direct lock. It cannot establish the percentage of people, wallets or transactions using post-quantum signatures, network-wide security, off-chain Fiber payments or the protection of indirectly controlled funds. One person may control multiple locks and several people may share one. The number of funded addresses counts distinct lock arguments. A script match alone cannot establish key custody, spendability or implementation security.

The [address checker](https://kydchen.github.io/ckb-pqc-tracker/?lang=en#address) decodes [CKB mainnet addresses](https://github.com/nervosnetwork/rfcs/blob/master/rfcs/0021-ckb-address-format/0021-ckb-address-format.md) locally. Entered addresses stay in the browser. The [registry](docs/address.js) separates recognized signing schemes from unknown, delegated and conditional locks. Address classification does not add other scripts to the headline calculation. The page exports bilingual snapshot and trend PNGs in wide and square formats.

### Timing and availability

- The page queries mainnet on load, on return to the visible tab and every 60 seconds while visible. **Mainnet verified** means the selected node passed the consistency checks. **Cached snapshot** indicates a saved reading or delayed node data. **Bundled snapshot** is the [packaged fallback at block 21,222,334](docs/verification/baseline-21222334.json). Node failures and readings more than 20 minutes old are labeled. Check the displayed block time, especially if the RPC endpoints are blocked. The static files must still be available to load the page.
- The [bundled trend](docs/baseline.json) starts on January 13, 2026. It combines historical lock activity with [Explorer daily circulating supply](https://mainnet-api.explorer.nervos.org/api/v1/daily_statistics/circulating_supply). The browser extends it by reversing later transactions to UTC+8 day boundaries and reconciling the result to the baseline. Today ends at the displayed block. A separate history message identifies an incomplete refresh. Use block-level evidence for exact balances.
- The [archive workflow](.github/workflows/archive.yml) is scheduled for **00:17 UTC daily** and supports manual runs on `main`. It runs tests and the offline check, then replays the indexed mainnet tip and appends JSON and CSV to the [archive branch](https://github.com/kydchen/ckb-pqc-tracker/tree/archive). Inspect [run history](https://github.com/kydchen/ckb-pqc-tracker/actions/workflows/archive.yml) for missed or delayed jobs. Use the recorded block time for each sample. Daily archives can differ from UTC+8 closing values. The dashboard reads mainnet independently of the scheduled job.

## Maintenance and feedback

GitHub Pages serves [docs/](docs/) from `main` as static files. Run `npm test` for the offline suite and `python3 -m http.server 8000 --directory docs` to preview locally. Before changing lock definitions or supply rules, check the deployment and Explorer sources, run the historical regression and verify a fresh block on a second node. Preserve old records and document any definition change.

[Open an issue](https://github.com/kydchen/ckb-pqc-tracker/issues) with the block number, hash, time, data status, expected value and observed value. For a new lock, include its public deployment and spending rules. Keep private keys, seeds and private RPC credentials out of reports.

The [earlier public deployment](https://ckb-quantum-tracker.kyd405836552.workers.dev/) remains available separately.

## License

The tracker's original code and documentation are available under the [MIT License](LICENSE). See [third-party notices and data credits](THIRD_PARTY_NOTICES.md) for dependency licenses and data sources.
