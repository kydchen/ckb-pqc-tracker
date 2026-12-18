const colors = {
  paper: "#F0F5FF", ink: "#142353", muted: "#465678", cobalt: "#293FA7",
  panel: "#182D71", grid: "#465D9B", mint: "#A9F0D3", light: "#EEF4FF",
  pale: "#C9D7F5", rule: "#C7D3E9",
};
const fontStack = '"Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';

const labels = {
  zh: {
    network: "CKB 主网", title: "CKB 抗量子签名采用率",
    description: ["流通 CKB 中，直接使用 SLH-DSA", "（SPHINCS+）抗量子锁的金额占比。"],
    numerator: "使用 SPHINCS+ 的 CKB", denominator: "流通中的 CKB 总量",
    gridTitle: "全网流通量", gridKey: "每格代表流通量的 1%", gridActive: "已采用 SPHINCS+ 的份额",
    block: "区块", sources: "来源  CKB 主网索引器 / CKB Explorer 流通量口径",
    saved: "历史快照", cached: "缓存快照", supplyRead: "流通量查询时间",
    unknown: "暂无比例", timeUnknown: "时间未知",
  },
  en: {
    network: "CKB mainnet", title: "CKB post-quantum adoption",
    description: ["of circulating CKB is held directly under", "the SLH-DSA (SPHINCS+) post-quantum lock."],
    numerator: "CKB held under SPHINCS+", denominator: "Total CKB in circulation",
    gridTitle: "Circulating supply", gridKey: "One square = 1% of supply", gridActive: "Share using SPHINCS+",
    block: "Block", sources: "CKB mainnet indexer / CKB Explorer supply methodology",
    saved: "Archived snapshot", cached: "Cached snapshot", supplyRead: "Supply checked",
    unknown: "Share unavailable", timeUnknown: "Time unavailable",
  },
};

function number(value) {
  if (value == null || String(value).trim() === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function amount(value) {
  const n = number(value);
  if (n === null) return "—";
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: n > 0 && n < 1 ? 8 : 0,
  }).format(n);
}

function compactAmount(value, lang) {
  const n = number(value);
  if (n === null) return { large: "—", detail: "" };
  const units = lang === "zh"
    ? [[1e12, "万亿"], [1e8, "亿"], [1e4, "万"]]
    : [[1e12, "trillion"], [1e9, "billion"], [1e6, "million"], [1e3, "thousand"]];
  const unit = units.find(([scale]) => n >= scale);
  if (!unit) return { large: amount(n), detail: "" };
  const formatted = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n / unit[0]);
  return { large: formatted + " " + unit[1], detail: amount(n) + " CKB" };
}

function dateText(value) {
  if (value == null || value === "") return "";
  const ms = new Date(value).getTime();
  if (!Number.isFinite(ms)) return "";
  return new Date(ms + 8 * 3600000).toISOString().slice(0, 16).replace("T", " ") + " UTC+8";
}

export function hostLabel(value) {
  if (!value) return "";
  try {
    const url = new URL(String(value).includes("://") ? value : "https://" + value);
    if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".") || /^127\.|^0\.0\.0\.0$|\.localhost$/i.test(url.hostname)) return "";
    return url.hostname + url.pathname.replace(/\/$/, "");
  } catch {
    return "";
  }
}

function font(ctx, size, weight = 400) {
  ctx.font = weight + " " + size + "px " + fontStack;
}

function text(ctx, value, x, y, { size, width, weight = 400, color = colors.ink, align = "left" }) {
  font(ctx, size, weight);
  const measured = ctx.measureText(value).width;
  if (width && measured > width) font(ctx, size * width / measured, weight);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

function box(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  ctx.fill();
}

function rule(ctx, x1, x2, y) {
  ctx.fillStyle = colors.rule;
  ctx.fillRect(x1, y, x2 - x1, 2);
}

function brand(ctx, width, pad, y, words, square) {
  const side = square ? 17 : 16;
  const gap = 4;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 2; col++) {
      box(ctx, pad + col * (side + gap), y - side * 1.55 + row * (side + gap),
          side, side, 3, row === 0 && col === 1 ? "#86C6B6" : colors.cobalt);
    }
  }
  text(ctx, "CKB Quantum Tracker", pad + 56, y + 2, { size: square ? 28 : 30, weight: 650 });
  font(ctx, 25, 600);
  const w = Math.ceil(ctx.measureText(words.network).width) + 40;
  box(ctx, width - pad - w, y - 32, w, 48, 24, "#DCE7FC");
  text(ctx, words.network, width - pad - w / 2, y + 1, {
    size: 25, weight: 600, align: "center", color: colors.panel,
  });
}

function percentage(ctx, value, x, y, width, size, words) {
  if (value === null) {
    text(ctx, words.unknown, x, y - 15, { size: size * .42, width, weight: 650, color: colors.cobalt });
    return;
  }
  const digits = value > 0 && value < .005 ? "<0.01" : value.toFixed(2);
  const gap = size * .035;
  font(ctx, size, 700);
  const nWidth = ctx.measureText(digits).width;
  font(ctx, size * .52, 550);
  const pctWidth = ctx.measureText("%").width;
  const scale = Math.min(1, width / (nWidth + gap + pctWidth));
  text(ctx, digits, x - size * .025 * scale, y, { size: size * scale, weight: 700, color: colors.cobalt });
  text(ctx, "%", x - size * .025 * scale + (nWidth + gap) * scale, y - size * .034 * scale,
      { size: size * .52 * scale, weight: 550, color: colors.cobalt });
}

function coverageGrid(ctx, x, y, w, h, percent, words, square) {
  box(ctx, x, y, w, h, 27, colors.panel);
  const inset = square ? 32 : 33;
  text(ctx, words.gridTitle, x + inset, y + 49, {
    size: square ? 27 : 28, weight: 600, color: colors.light, width: w - inset * 2,
  });
  const stride = square ? 30 : 28;
  const gap = square ? 5 : 4;
  const tile = stride - gap;
  const gridWidth = stride * 10 - gap;
  const left = Math.round(x + (w - gridWidth) / 2);
  const top = Math.round(y + (square ? 89 : 72));
  for (let i = 0; i < 100; i++) {
    const tx = left + (i % 10) * stride;
    const ty = top + Math.floor(i / 10) * stride;
    ctx.fillStyle = colors.grid;
    ctx.fillRect(tx, ty, tile, tile);
    const share = Math.min(1, Math.max(0, (percent ?? 0) - i));
    if (share > 0) {
      ctx.fillStyle = colors.mint;
      ctx.fillRect(tx, ty, tile * share, tile);
    }
  }
  text(ctx, words.gridKey, x + inset, y + h - 66, {
    size: square ? 23 : 24, width: w - inset * 2, weight: 500, color: colors.light,
  });
  ctx.fillStyle = colors.mint;
  ctx.fillRect(x + inset, y + h - 43, 16, 16);
  text(ctx, words.gridActive, x + inset + 27, y + h - 28, {
    size: square ? 21 : 22, width: w - inset * 2 - 27, color: colors.pale,
  });
}

function amounts(ctx, x, y, width, snapshot, words, square, lang) {
  const split = x + width * .48;
  const gap = square ? 70 : 53;
  const numWidth = split - x - gap * .62;
  const denX = split + gap * .62;
  const denWidth = x + width - denX;
  const big = square ? 57 : 46;
  const small = square ? 25 : 24;
  text(ctx, words.numerator, x, y, { size: small, width: numWidth, color: colors.muted, weight: 500 });
  text(ctx, words.denominator, denX, y, { size: small, width: denWidth, color: colors.muted, weight: 500 });
  const yy = y + (square ? 75 : 61);
  const held = compactAmount(snapshot.capacity, lang);
  const supply = compactAmount(snapshot.supply, lang);
  text(ctx, held.large, x, yy, { size: big, width: numWidth, weight: 650 });
  text(ctx, "÷", split, yy - 3, { size: square ? 45 : 39, align: "center", color: "#5A6EA4" });
  text(ctx, supply.large, denX, yy, { size: big, width: denWidth, weight: 650 });
  const detailY = yy + (square ? 44 : 32);
  text(ctx, held.detail, x, detailY, { size: square ? 23 : 21, width: numWidth, color: colors.muted });
  text(ctx, supply.detail, denX, detailY, { size: square ? 23 : 21, width: denWidth, color: colors.muted });
}

function provenance(ctx, opt, words, square, w, pad) {
  const { snapshot: s, state, sourceHost } = opt;
  const chainTime = dateText(s.timestamp);
  const supplyTime = dateText(s.supplyTimestamp);
  const host = hostLabel(sourceHost);
  const stateText = state === "cached" ? words.cached : (state === "snapshot" ? words.saved : "");
  const tag = [chainTime || words.timeUnknown, words.block + " " + amount(s.block), stateText].filter(Boolean).join("  ·  ");
  const y = square ? 1040 : 746;
  rule(ctx, pad, w - pad, y);
  text(ctx, tag, pad, y + 48, { size: square ? 25 : 25, width: w - 2 * pad, weight: 550 });
  const showSupplyTime = supplyTime && supplyTime !== chainTime;
  const leftWidth = host ? (w - pad * 2) * .62 : w - pad * 2;
  text(ctx, words.sources, pad, y + 89, { size: 22, width: leftWidth - 15, color: colors.muted });
  if (host) {
    text(ctx, host, w - pad, y + 89, { size: 22, width: (w - pad * 2) - leftWidth, color: colors.cobalt, align: "right", weight: 550 });
  }
  if (showSupplyTime) {
    text(ctx, words.supplyRead + "  " + supplyTime, pad, y + 122, { size: 20, width: w - pad * 2, color: colors.muted });
  }
}

/** Draw a self-contained, downloadable CKB snapshot in the selected language. */
export function renderShareCard(canvas, options) {
  const { lang = "en", shape = "wide", snapshot } = options;
  if (!snapshot) throw new Error("A mainnet snapshot is required.");
  const square = shape === "square";
  const w = square ? 1200 : 1600;
  const h = square ? 1200 : 900;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable.");
  const words = labels[lang] || labels.en;
  const pad = square ? 62 : 72;
  const supply = number(snapshot.supply);
  const held = number(snapshot.capacity);
  const reported = number(snapshot.percent);
  const raw = held !== null && supply !== null ? (supply > 0 ? 100 * held / supply : null) : reported;
  const percent = raw !== null && Number.isFinite(raw) && raw <= 100 ? raw : null;
  ctx.fillStyle = colors.paper;
  ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = "alphabetic";
  brand(ctx, w, pad, square ? 82 : 75, words, square);
  rule(ctx, pad, w - pad, square ? 130 : 119);
  text(ctx, words.title, pad, square ? 225 : 208, {
    size: square ? 60 : 65, width: w - 2 * pad, weight: 650,
  });
  const chartX = square ? 692 : 1050;
  const chartY = square ? 278 : 241;
  const chartW = w - pad - chartX;
  coverageGrid(ctx, chartX, chartY, chartW, square ? 482 : 460, percent, words, square);
  const heroWidth = chartX - pad - (square ? 42 : 52);
  percentage(ctx, percent, pad, square ? 468 : 416, heroWidth, square ? 160 : 188, words);
  const descY = square ? 551 : 488;
  const lineH = square ? 43 : 45;
  for (const [i, line] of words.description.entries()) {
    text(ctx, line, pad, descY + i * lineH, {
      size: square ? 30 : 37, width: heroWidth - 12, color: colors.ink,
    });
  }
  if (square) {
    rule(ctx, pad, w - pad, 822);
    amounts(ctx, pad, 887, w - 2 * pad, snapshot, words, true, lang);
  } else {
    rule(ctx, pad, chartX - 61, 576);
    amounts(ctx, pad, 634, chartX - 61 - pad, snapshot, words, false, lang);
  }
  provenance(ctx, options, words, square, w, pad);
  return canvas;
}
