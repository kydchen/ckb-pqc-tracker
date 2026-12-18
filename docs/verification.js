import {PQ} from "./data.js";

const words = {
  zh: {
    historicalCsv: "区块 21,223,068 的 130 个 Cell（CSV）",
    trigger: "查看核验依据", title: "采用率核验", formula: "分子 ÷ 分母 × 100%",
    numerator: "分子 · SPHINCS+ 锁定的 CKB", denominator: "分母 · 主网流通的 CKB",
    block: "对应区块", time: "区块时间", hash: "区块哈希",
    cells: n => "在 Explorer 核对 " + n + " 个 Cell",
    download: "下载本区块 Cell 清单（CSV）",
    explorerNote: "若 Explorer 概览显示 0，请看「引用 Cell」的分页明细。列表随主网更新，CSV 保留此区块的清单。",
    explorerOnly: "Explorer「引用 Cell」列出当前未花费的输出，列表会随主网更新。",
    rounded: "这份早期缓存按 0.01 CKB 显示金额。连接主网后可查看完整精度和逐条清单。",
    recompute: "在本地复算这个区块", deployment: "主网锁部署", supply: "Explorer 流通量公式", record: "历史核验样例 · 区块 21,223,068（JSON）"
  },
  en: {
    historicalCsv: "130 cells at block 21,223,068 (CSV)",
    trigger: "Verify this share", title: "Verify the adoption share", formula: "Numerator ÷ denominator × 100%",
    numerator: "Numerator · CKB held under SPHINCS+", denominator: "Denominator · Circulating CKB",
    block: "Mainnet block", time: "Block time", hash: "Block hash",
    cells: n => "Check " + n + (n === "1" ? " cell" : " cells") + " in Explorer",
    download: "Download cells at this block (CSV)",
    explorerNote: "Use the paginated Referring Cells list even if the overview shows 0. Explorer follows the live chain. The CSV preserves this block’s list.",
    explorerOnly: "Explorer’s Referring Cells tab lists currently unspent outputs and updates with the chain.",
    rounded: "This older cache shows amounts to 0.01 CKB. Reconnect to mainnet for full precision and the itemized list.",
    recompute: "Recompute this block from mainnet", deployment: "Mainnet lock deployment", supply: "Explorer supply formula", record: "Historical example · Block 21,223,068 (JSON)"
  }
};

const unit = 100_000_000n;
export function formatShannons(raw, locale) {
  const value = BigInt(raw);
  const integer = value / unit;
  const whole = locale ? integer.toLocaleString(locale) : integer.toString();
  const fraction = (value % unit).toString().padStart(8, "0").replace(/0+$/, "");
  return fraction ? whole + "." + fraction : whole;
}

export function evidencePercent(evidence) {
  const n = BigInt(evidence.capacityShannons), d = BigInt(evidence.supplyShannons);
  const micro = (n * 100_000_000n + d / 2n) / d;
  if (n > 0n && micro === 0n) return "<0.000001%";
  return (micro / 1_000_000n) + "." + (micro % 1_000_000n).toString().padStart(6, "0") + "%";
}

export function cellCsv(snapshot) {
  const header = "block_number,block_hash,tx_hash,output_index,capacity_ckb,capacity_shannons,explorer_transaction";
  const rows = snapshot.evidence.outputs.map(([hash,index,amount]) =>
    [snapshot.block,snapshot.hash,hash,index,formatShannons(amount),amount,"https://explorer.nervos.org/transaction/"+hash].join(","));
  return [header,...rows].join("\r\n")+"\r\n";
}

export function mountVerification(stateLabel) {
  const byId = id => document.getElementById(id);
  const trigger = byId("verify-ratio"), dialog = byId("verification");
  const download = byId("proof-download");
  let lang = "zh", latest, pinned, csvUrl, previousHash = "";
  const locale = () => lang === "zh" ? "zh-CN" : "en-US";

  function render() {
    const {snapshot,mode,issue} = pinned, evidence = snapshot.evidence;
    const t = words[lang], loc = locale();
    const amount = (exact, approximate) => (evidence ? formatShannons(exact, loc) : "≈ " +
      approximate.toLocaleString(loc, {minimumFractionDigits:2,maximumFractionDigits:2})) + " CKB";
    byId("proof-percent").textContent = evidence ? evidencePercent(evidence) : "≈ " + snapshot.percent.toFixed(6) + "%";
    byId("proof-numerator").textContent = amount(evidence?.capacityShannons,snapshot.capacity);
    byId("proof-denominator").textContent = amount(evidence?.supplyShannons,snapshot.supply);
    byId("proof-precision").hidden = Boolean(evidence);
    byId("proof-precision").textContent = evidence ? "" : t.rounded;
    const block = byId("proof-block-link");
    block.textContent = "#" + snapshot.block.toLocaleString(loc);
    block.href = "https://explorer.nervos.org/block/" + snapshot.hash;
    byId("proof-state").textContent = stateLabel(mode,issue);
    const time = byId("proof-time");
    time.dateTime = snapshot.timestamp;
    time.textContent = new Date(Date.parse(snapshot.timestamp)+8*3_600_000).toISOString().slice(0,19).replace("T"," ")+" UTC+8";
    byId("proof-hash").textContent = snapshot.hash;
    byId("proof-command").textContent = "node scripts/recompute.mjs --block " + snapshot.block;
    const cells = byId("proof-cells");
    cells.textContent = t.cells(snapshot.cells.toLocaleString(loc));
    cells.href = "https://explorer.nervos.org/" + lang + "/script/" + PQ.code_hash + "/" + PQ.hash_type + "/referring_cells";
    byId("proof-explorer-note").textContent = evidence ? t.explorerNote : t.explorerOnly;
  }

  function open() {
    if (!latest || pinned || document.querySelector("dialog[open]")) return;
    pinned = latest;
    render();
    download.hidden = !pinned.snapshot.evidence;
    if (!download.hidden) {
      csvUrl = URL.createObjectURL(new Blob([cellCsv(pinned.snapshot)],{type:"text/csv;charset=utf-8"}));
      download.href = csvUrl;
      download.download = "ckb-sphincs-cells-" + pinned.snapshot.block + ".csv";
    }
    previousHash = location.hash === "#verification" ? "" : location.hash;
    if (location.hash !== "#verification") {
      const url = new URL(location.href); url.hash = "verification"; history.replaceState(null,"",url);
    }
    dialog.showModal();
    document.body.classList.add("modal-open");
  }

  function openIfLinked() { if (location.hash === "#verification") open(); }
  trigger.addEventListener("click",open);
  byId("proof-close").addEventListener("click",() => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const b = dialog.getBoundingClientRect();
    if (event.clientX<b.left || event.clientX>b.right || event.clientY<b.top || event.clientY>b.bottom) dialog.close();
  });
  dialog.addEventListener("close",() => {
    document.body.classList.remove("modal-open");
    if (csvUrl) URL.revokeObjectURL(csvUrl);
    download.removeAttribute("href"); csvUrl = null; pinned = null;
    if (location.hash === "#verification") {
      const url = new URL(location.href); url.hash = previousHash; history.replaceState(null,"",url);
    }
  });
  window.addEventListener("hashchange",() => {
    if (location.hash === "#verification") openIfLinked();
    else if (dialog.open) dialog.close();
  });
  return {
    openIfLinked,
    setLanguage(value) {
      lang = value;
      document.querySelectorAll("[data-proof]").forEach(el => {el.textContent = words[lang][el.dataset.proof];});
      if (pinned) render();
    },
    update(snapshot, mode, issue) {
      latest = snapshot ? {snapshot,mode,issue} : null;
      trigger.disabled = !latest;
      if (latest && !navigator.onLine) openIfLinked();
    }
  };
}
