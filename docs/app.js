import {liveSnapshot, extendHistory, snapshotFrom, dayKey} from "./data.js";
import {renderShareCard} from "./share.js";
import {renderTrend, renderTrendCard} from "./trend.js";
import {mountAddressLookup} from "./address-ui.js";
import {mountVerification, formatShannons} from "./verification.js";

const copy={
  zh:{skip:"跳至内容",navHistory:"历史趋势",method:"统计口径",export:"导出分享图",network:"Nervos CKB 主网",
    title:"CKB 抗量子采用率",intro:"流通中的 CKB 有多少直接使用 SLH-DSA（SPHINCS+）抗量子锁？",
    repository:"GitHub 源码与复算方法",archives:"区块归档",
    ratioLabel:"占 CKB 流通总量",numLabel:"采用 SPHINCS+ 的 CKB",denLabel:"流通中的 CKB 总量",gridUnit:"每一格代表流通量的 1%",gridLegend:"已采用 SPHINCS+",
    refresh:"刷新",addresses:"有余额的地址",liveCells:"未花费的 Cell",daoLabel:"采用金额中位于 Nervos DAO 的比例",
    historyTitle:"采用趋势",days30:"30 天",days90:"90 天",all:"全部",shareMetric:"流通量占比",capMetric:"CKB 金额",addrMetric:"地址数",shareTrend:"导出趋势图",
    methodIntro:"这是独立维护的主网资金统计。",whatCount:"什么计入抗量子采用？",
    whatBody:"分子是直接使用已核对的 SLH-DSA（SPHINCS+）主网锁的未花费 Cell 面值之和，包含 Nervos DAO Cell。地址按完整锁脚本去重，一人可有多个地址，多人也可共用一个地址。这个比例衡量资金采用情况。全网安全性、其他锁和 Fiber 链下支付需单独评估。",
    deployRef:"SPHINCS+ 主网部署记录",totalQuestion:"分母为什么用流通量？",totalBody:"分母采用 CKB Explorer 的流通量口径，扣除了创世销毁、尚未发放的二级发行以及漏洞赏金地址余额。当前比例的分子和分母取自同一个主网区块。历史比例使用对应日期的流通量。",
    supplyRef:"CKB Explorer 流通量公式",updateQuestion:"数据什么时候更新？",updateBody:"页面打开时查询主网索引器，保持可见时每 60 秒重新核对。历史曲线按 UTC+8 日末统计，最后一天截至标明的区块。节点暂时不可用时，保留最后一次核实的数据和时间。",
    nodeRef:"CKB 公共主网节点",footSource:"签名方案来源",chartAlt:"CKB 抗量子采用历史图。可用左右方向键逐日查看数值。",close:"关闭",preview:"社交分享图片预览",
    cardCurrent:"当前占比",cardTrend:"历史趋势",wide:"横版 16∶9",square:"方版 1∶1",download:"下载 PNG",deviceShare:"分享图片",
    stateLive:"主网已核实",stateSnapshot:"随站快照",stateCached:"缓存快照",checking:"正在核对主网",offline:"节点暂不可用",slow:"节点数据有延迟",
    supplyHist:"每天采用 SPHINCS+ 的 CKB 占当日流通量的比例。",amountHist:"每天直接使用 SPHINCS+ 锁的未花费 CKB。",addrHist:"每天仍持有 SPHINCS+ 锁定 CKB 的不同地址数。",
    block:"区块",verified:"数据截至",loadingHistory:"正在核对新增日期的历史数据…",historyTo:"目前可核对的历史截至",loadError:"暂时无法读取数据，请刷新重试。",saved:"已生成 PNG",downloadFail:"图片生成失败，请重试。",shareFail:"设备暂时无法分享，可以下载 PNG。",addrUnit:"个地址",lng:"图表语言",metricGroup:"历史指标",rangeGroup:"时间范围",kindGroup:"图片内容",shapeGroup:"图片比例",mainStats:"主网采用指标"},
  en:{skip:"Skip to content",navHistory:"History",method:"Methodology",export:"Export image",network:"Nervos CKB mainnet",
    title:"CKB post-quantum adoption",intro:"How much circulating CKB is held directly under the SLH-DSA (SPHINCS+) lock?",
    repository:"GitHub source and methodology",archives:"Block archives",
    ratioLabel:"Share of circulating CKB",numLabel:"CKB held under SPHINCS+",denLabel:"Total CKB in circulation",gridUnit:"Each square is 1% of circulating supply",gridLegend:"Uses SPHINCS+",
    refresh:"Refresh",addresses:"Addresses with a balance",liveCells:"Unspent cells",daoLabel:"Share of the tracked balance in Nervos DAO",
    historyTitle:"Adoption over time",days30:"30 days",days90:"90 days",all:"All time",shareMetric:"Supply share",capMetric:"CKB amount",addrMetric:"Addresses",shareTrend:"Export trend",
    methodIntro:"An independently maintained measure of funds on CKB mainnet.",whatCount:"What counts as post-quantum adoption?",
    whatBody:"We add the face value of unspent cells that directly use the published SLH-DSA (SPHINCS+) mainnet lock, including Nervos DAO cells. Each distinct lock script counts once. People can share an address or control several. This share measures funds. Network security, other locks and off-chain Fiber payments each need separate assessment.",
    deployRef:"SPHINCS+ mainnet deployment",totalQuestion:"How is circulating supply measured?",totalBody:"We use CKB Explorer’s definition. It excludes the genesis burn, unissued secondary issuance, and the bug bounty address balance. The current numerator and denominator use the same mainnet block. Each historical percentage uses that day’s circulating supply.",
    supplyRef:"CKB Explorer supply formula",updateQuestion:"When is the data updated?",updateBody:"The page queries the mainnet indexer when opened and checks every 60 seconds while visible. Historical values use the end of each UTC+8 day. The latest day ends at the displayed block. If the nodes are unavailable, the page keeps the last verified figures and timestamp.",
    nodeRef:"CKB public mainnet nodes",footSource:"Signature lock source",chartAlt:"Historical CKB post-quantum adoption. Use the left and right arrow keys to explore each day.",close:"Close",preview:"Share image preview",
    cardCurrent:"Current share",cardTrend:"Historical trend",wide:"Wide 16∶9",square:"Square 1∶1",download:"Download PNG",deviceShare:"Share image",
    stateLive:"Mainnet verified",stateSnapshot:"Bundled snapshot",stateCached:"Cached snapshot",checking:"Checking mainnet",offline:"Nodes unavailable",slow:"Node data delayed",
    supplyHist:"CKB held under SPHINCS+ as a share of that day’s circulating supply.",amountHist:"Unspent CKB held directly under the SPHINCS+ lock each day.",addrHist:"Distinct addresses holding CKB under the SPHINCS+ lock each day.",
    block:"Block",verified:"As of",loadingHistory:"Checking recent history…",historyTo:"Verified history through",loadError:"Data could not be loaded. Refresh to try again.",saved:"PNG ready",downloadFail:"Could not create the image. Please try again.",shareFail:"Device sharing is unavailable. You can download the PNG.",addrUnit:"addresses",lng:"Chart language",metricGroup:"Historical metric",rangeGroup:"Time range",kindGroup:"Image content",shapeGroup:"Image dimensions",mainStats:"Mainnet adoption metrics"}
};
const $=id=>document.getElementById(id);
const getStore=k=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem(k,v);return true;}catch{return false;}};
const pref=new URLSearchParams(location.search).get("lang")||getStore("q-lang");
let lang=["zh","en"].includes(pref)?pref:(navigator.language.toLowerCase().startsWith("zh")?"zh":"en");
let snap,series,baked,mode="snapshot",issue="",busy=false,histMessage="",kind="snapshot",shape="wide",cardLang=lang,freeze;
let metric="percent",range="all",focus=null,chart=null;
const dictionary=()=>copy[lang];
const addressLookup = mountAddressLookup();
const verification = mountVerification(snapshotStatus);
const write=(id,text)=>{$(id).textContent=text;};
const utc8=t=>new Date(new Date(t).getTime()+8*3600000).toISOString().slice(0,16).replace("T"," ")+" UTC+8";
const fmt=(n,max=2)=>new Intl.NumberFormat(lang==="zh"?"zh-CN":"en-US",{maximumFractionDigits:max}).format(n);
function pctText(n){
  if(n>0 && n<.005) return "<0.01";
  return n.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
}
function compact(n){
  const units=lang==="zh"?[[1e12,"万亿"],[1e8,"亿"],[1e4,"万"]]:[[1e12,"T"],[1e9,"B"],[1e6,"M"],[1e3,"K"]];
  const unit=units.find(([scale])=>n>=scale);
  return (unit?fmt(n/unit[0])+(lang==="zh"?" ":"")+unit[1]:fmt(n))+" CKB";
}
function buttons(parent,field,current){$(parent).querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset[field]===current)));}
function snapshotStatus(mode,issue){
  const t=dictionary(),states={live:t.stateLive,cached:t.stateCached,snapshot:t.stateSnapshot};
  return (issue?t[issue]+" · ":"")+states[mode];
}
function translate(){
  const t=dictionary();
  document.documentElement.lang=lang==="zh"?"zh-CN":"en";
  document.title=t.title+" · CKB Quantum Tracker";
  document.querySelectorAll("[data-t]").forEach(el=>el.textContent=t[el.dataset.t]);
  document.querySelectorAll("[data-aria]").forEach(el=>el.setAttribute("aria-label",t[el.dataset.aria]));
  for(const [id,key] of [["ranges","rangeGroup"],["metrics","metricGroup"],["card-types","kindGroup"],["card-shapes","shapeGroup"],["card-langs","lng"]]) $(id).setAttribute("aria-label",t[key]);
  document.querySelector(".indicators").setAttribute("aria-label",t.mainStats);
  buttons("page-langs","lang",lang);
  addressLookup.setLanguage(lang);
  verification.setLanguage(lang);
  showSnapshot();drawTrend();
}
function showSnapshot(){
  const t=dictionary();
  if(!snap){write("status",t.checking);return;}
  if(mode==="live" && Date.now()-Date.parse(snap.timestamp)>20*60000){mode="cached";issue="slow";}
  write("percent",pctText(snap.percent));write("amount",compact(snap.capacity));write("supply",compact(snap.supply));
  const loc=lang==="zh"?"zh-CN":"en-US";
  $("amount").title=(snap.evidence?formatShannons(snap.evidence.capacityShannons,loc):"≈ "+fmt(snap.capacity))+" CKB";
  $("supply").title=(snap.evidence?formatShannons(snap.evidence.supplyShannons,loc):"≈ "+fmt(snap.supply))+" CKB";
  write("addresses",fmt(snap.addresses,0));write("cells",fmt(snap.cells,0));
  write("dao",snap.capacity>0?pctText(100*snap.dao/snap.capacity)+"%":"—");
  const grid=$("unit-grid");
  if(!grid.childElementCount){for(let i=0;i<100;i++)grid.appendChild(document.createElement("i"));}
  [...grid.children].forEach((cell,i)=>cell.style.setProperty("--fill",Math.min(1,Math.max(0,snap.percent-i))*100+"%"));
  grid.setAttribute("aria-label",pctText(snap.percent)+"%. "+t.gridUnit);
  write("status",snapshotStatus(mode,issue));
  $("status").dataset.mode=mode;
  write("observation",t.verified+" "+utc8(snap.timestamp));
  $("height").textContent=t.block+" "+fmt(snap.block,0);
  $("height").href="https://explorer.nervos.org/block/"+snap.block;
  $("refresh").disabled=busy;
  $("refresh").setAttribute("aria-busy",String(busy));
  verification.update(snap,mode,issue);
}
function metricValue(row){
  if(metric==="percent") return pctText(100*row[1]/row[2])+"%";
  if(metric==="capacity") return fmt(row[1])+" CKB";
  return fmt(row[3],0)+" "+dictionary().addrUnit;
}
function drawTrend(){
  const t=dictionary();
  buttons("metrics","metric",metric);buttons("ranges","range",range);
  write("history-sub",t[{percent:"supplyHist",capacity:"amountHist",addresses:"addrHist"}[metric]]);
  if(!series)return;
  chart=renderTrend($("plot"),{lang,rows:series.rows,range,metric,focusIndex:focus});
  const chosen=chart.rows[focus??(chart.rows.length-1)];
  write("readout",chosen?chosen[0]+"  ·  "+metricValue(chosen):"");
  write("history-status",histMessage==="loading"?t.loadingHistory:histMessage==="partial"?t.historyTo+" "+series.day:"");
}
function validSeries(s){
  return s && Number.isSafeInteger(s.block)&&/^0x[0-9a-f]{64}$/.test(s.hash)&&!isNaN(Date.parse(s.timestamp))&&
   Array.isArray(s.rows)&&s.rows.length>0&&s.rows.length<30000&&s.rows.at(-1)[0]===s.day&&s.rows.every((r,i)=>Array.isArray(r)&&r.length===6&&
    /^\d{4}-\d{2}-\d{2}$/.test(r[0])&&(!i||r[0]>s.rows[i-1][0])&&r.slice(1).every(n=>Number.isFinite(n)&&n>=0)&&r[2]>0&&r[1]<=r[2]);
}
async function refresh(){
  if(busy||!baked)return;
  busy=true;showSnapshot();
  try{
    const live=await liveSnapshot();
    const current=live.snapshot;
    const lag=Date.now()-Date.parse(current.timestamp);
    if(lag < -15*60000 || (snap && current.block<snap.block))throw new Error("Behind a verified snapshot");
    snap=current;mode=lag>20*60000?"cached":"live";issue=mode==="cached"?"slow":"";
    showSnapshot();verification.openIfLinked();
    histMessage=series.day!==dayKey(snap.timestamp)?"loading":"";drawTrend();
    try{
      let next;
      try { next=await extendHistory(series,live); }
      catch(err) {
        if(series.block===baked.block)throw err;
        next=await extendHistory(baked,live);
      }
      series=next;histMessage="";
      if(!save("pq-daily-v2",JSON.stringify(next)) && next.evidence){
        const {evidence,...chartOnly}=next;
        save("pq-daily-v2",JSON.stringify(chartOnly));
      }
    }catch{histMessage="partial";}
  }catch{
    if(mode==="live")mode="cached";
    issue="offline";
  }finally{busy=false;showSnapshot();verification.openIfLinked();drawTrend();}
}
async function init(){
  translate();updateShareAvailability();
  try {
    const [resp,evidence]=await Promise.all([
      fetch("./baseline.json"),
      fetch("./verification/baseline-21222334.json").then(r=>r.ok?r.json():null).catch(()=>null)
    ]);
    if(!resp.ok)throw new Error("Missing baseline");
    baked=await resp.json();
    if(!validSeries(baked))throw new Error("Invalid baseline");
    baked.evidence=evidence;
    series=baked;
    try{
      const saved=JSON.parse(getStore("pq-daily-v2"));
      if(validSeries(saved)&&saved.block>baked.block){series=saved;mode="cached";}
    }catch{/* Fall back to the independently verified bundled series. */}
    snap=snapshotFrom(series);showSnapshot();drawTrend();updateShareAvailability();
    await refresh();
  }catch{write("status",dictionary().loadError);$("refresh").disabled=false;}
}
function updateShareAvailability(){document.querySelectorAll("[data-open-share],#trend-export").forEach(b=>b.disabled=!snap);}
function group(id,attr,handler){$(id).addEventListener("click",e=>{const b=e.target.closest("button");if(b&&b.dataset[attr])handler(b.dataset[attr]);});}
group("page-langs","lang",value=>{
  lang=value;save("q-lang",lang);
  const url=new URL(location.href);url.searchParams.set("lang",lang);history.replaceState(null,"",url);
  translate();
});
group("metrics","metric",value=>{metric=value;focus=null;drawTrend();});
group("ranges","range",value=>{range=value;focus=null;drawTrend();});
$("refresh").addEventListener("click",()=>{if(!baked)location.reload();else refresh();});
$("plot").addEventListener("pointermove",e=>{if(!chart||e.pointerType==="touch")return;const i=chart.indexAt(e.clientX);if(i!==focus){focus=i;drawTrend();}});
$("plot").addEventListener("click",e=>{if(chart){focus=chart.indexAt(e.clientX);drawTrend();}});
$("plot").addEventListener("pointerleave",()=>{focus=null;drawTrend();});
$("plot").addEventListener("keydown",e=>{
  if(!chart||!["ArrowLeft","ArrowRight","Home","End","Escape"].includes(e.key))return;
  e.preventDefault();const last=chart.rows.length-1;
  focus=e.key==="Escape"?null:e.key==="Home"?0:e.key==="End"?last:Math.min(last,Math.max(0,(focus??last)+(e.key==="ArrowLeft"?-1:1)));drawTrend();
});
new ResizeObserver(()=>drawTrend()).observe($("plot").parentElement);
const dialog=$("share-dialog");
function cardInfo(){
  const fromHistory=kind==="trend";
  return {lang:cardLang,shape,rows:freeze.series.rows,range:freeze.range,
    snapshot:fromHistory?snapshotFrom(freeze.series):freeze.snap,
    state:fromHistory&&freeze.series.block!==freeze.snap.block?"snapshot":freeze.mode,sourceHost:new URL("./",location.href).href};
}
function drawPoster(){
  if(!freeze)return;
  buttons("card-types","kind",kind);buttons("card-shapes","shape",shape);buttons("card-langs","clang",cardLang);
  const canvas=$("poster"), info=cardInfo();
  if(kind==="trend")renderTrendCard(canvas,info);else renderShareCard(canvas,info);
  write("download-size",canvas.width+" × "+canvas.height+"  PNG");write("download-status","");
}
function openPoster(type){
  if(!snap||!series)return;
  freeze={snap:{...snap},mode,series,range};kind=type;cardLang=lang;
  drawPoster();dialog.showModal();document.body.classList.add("modal-open");
  $("native-share").hidden=!(navigator.canShare && typeof File==="function" && navigator.canShare({files:[new File([""],"chart.png",{type:"image/png"})]}));
}
group("card-types","kind",value=>{kind=value;drawPoster();});
group("card-shapes","shape",value=>{shape=value;drawPoster();});
group("card-langs","clang",value=>{cardLang=value;drawPoster();});
document.querySelectorAll("[data-open-share]").forEach(b=>b.addEventListener("click",()=>openPoster("snapshot")));
$("trend-export").addEventListener("click",()=>openPoster("trend"));
$("close-share").addEventListener("click",()=>dialog.close());
dialog.addEventListener("close",()=>{document.body.classList.remove("modal-open");freeze=null;});
dialog.addEventListener("click",e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
async function pngAction(native){
  const info=cardInfo();const name="ckb-pq-"+kind+"-"+dayKey(info.snapshot.timestamp)+"-"+info.snapshot.block+"-"+cardLang+"-"+shape+".png";
  const t=dictionary();const button=native?$("native-share"):$("download");
  button.disabled=true;
  try {
    const blob=await new Promise((resolve,reject)=>$("poster").toBlob(b=>b?resolve(b):reject(new Error("PNG unavailable")),"image/png"));
    if(native){await navigator.share({files:[new File([blob],name,{type:"image/png"})]});}
    else{const a=document.createElement("a");const url=URL.createObjectURL(blob);a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);write("download-status",t.saved);}
  }catch(err){if(err.name!=="AbortError")write("download-status",native?t.shareFail:t.downloadFail);}
  finally{button.disabled=false;}
}
$("download").addEventListener("click",()=>pngAction(false));
$("native-share").addEventListener("click",()=>pngAction(true));
setInterval(()=>{if(!document.hidden)refresh();},60000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refresh();});
init();
