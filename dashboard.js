"use strict";

const dictionaries = window.dashboardLabels;
const words = dictionaries.keys.split(" ");
const markets = ["crypto", "cn", "us"];
const modes = ["backtest", "paper"];
const periods = { allRange: 0, threeRange: 3, yearRange: 1 };
const allowed = ["zh-Hans", "zh-Hant", "ja", "ko", "en"];
const state = { market:"us", mode:new URLSearchParams(location.search).get("mode")==="backtest"?"backtest":"paper", language:"zh-Hans", theme:"dark",
                selected:{}, range:"allRange", summary:null, snapshot:null, stale:false };
const q = (id) => document.getElementById(id);
function saved(key) {
  try { return localStorage.getItem("quant-portfolio:" + key); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem("quant-portfolio:" + key, value); } catch {}
}
const initialLanguage = saved("lang");
if (allowed.includes(initialLanguage)) state.language = initialLanguage;
if (saved("theme") === "light") state.theme = "light";
function fromHash() {
  const market = location.hash.slice(1);
  if (markets.includes(market)) state.market = market;
}
fromHash();

const t = (key) => dictionaries[state.language][words.indexOf(key)] || key;
const esc = (value) => String(value).replace(/[&<>"']/g, (c)=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const finite = (x) => typeof x === "number" && Number.isFinite(x);
function number(x, digits = 2) {
  return finite(x) ? new Intl.NumberFormat(state.language,{maximumFractionDigits:digits,minimumFractionDigits:digits}).format(x) : "—";
}
function percent(x, signed = true) {
  return finite(x) ? new Intl.NumberFormat(state.language,{style:"percent",maximumFractionDigits:2,minimumFractionDigits:2,
    signDisplay:signed?"exceptZero":"auto"}).format(x) : "—";
}
function date(value, full = false) {
  if (!value) return "—";
  const stamp = new Date(value);
  if (!Number.isFinite(stamp.getTime())) return "—";
  return new Intl.DateTimeFormat(state.language, full ? {dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Shanghai"}
    : {dateStyle:"medium",timeZone:"UTC"}).format(stamp);
}
const direction = (x) => x > 0 ? "up" : x < 0 ? "down" : "";
const delayMark = (x) => finite(x) ? percent(x===0?0:-Math.abs(x),false) : "—";
const pill = (label, value, group, active) => '<button type="button" class="pill'+(active?' active':'')+
  '" aria-pressed="'+active+'" data-'+group+'="'+esc(value)+'">'+esc(label)+'</button>';
const pillIcon = () => state.theme === "dark"
  ? '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19"/></svg>'
  : '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M19.5 15.3A8.3 8.3 0 0 1 8.7 4.5 8.3 8.3 0 1 0 19.5 15.3Z"/></svg>';
function empty(message) {
  return '<div class="empty"><div><svg aria-hidden="true" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="7" width="30" height="26" rx="5"/><path d="M10 26h20M11 22l5-5 4 3 7-7"/></svg><p class="muted">'+esc(message)+'</p></div></div>';
}
function heading(title, tail = "") {
  return '<div class="section-head"><h2>'+esc(title)+'</h2>'+tail+'</div>';
}
function chartMarkup(series) {
  const data = series.filter(p=>Array.isArray(p) && typeof p[0] === "string" && finite(p[1]));
  const total = data.length;
  if (!total) return empty(t("noPaper"));
  const years = periods[state.range];
  const cutoff = new Date(data[total-1][0]+"T00:00:00Z");
  cutoff.setUTCFullYear(cutoff.getUTCFullYear()-years);
  const view = years && Number.isFinite(cutoff.getTime()) ? data.filter(p=>new Date(p[0])>=cutoff) : data;
  if (!view.length) return empty(t("noPaper"));
  const min = Math.min(...view.map(p=>p[1]));
  const max = Math.max(...view.map(p=>p[1]));
  const span = max-min;
  const margin = span ? span*.1 : Math.max(1,max*.01);
  const lo = Math.max(0,min-margin), hi = max+margin;
  const digits = hi-lo>=4 ? 0 : hi-lo>=.4 ? 1 : 2;
  const X = 65, right = 16, W = matchMedia("(max-width:640px)").matches ? 420 : 760, H = 244, top = 12, bottom = 28;
  const axis = H-bottom, x = i => X+(W-X-right)*(view.length===1?.5:i/(view.length-1));
  const y = v => top+(axis-top)*(hi-v)/(hi-lo);
  const grid = Array.from({length:5},(_,i)=>{
    const value = hi-(hi-lo)*i/4, yy = y(value);
    return '<path class="chart-grid" d="M'+X+' '+yy+'H'+(W-right)+'"/><text x="'+(X-8)+'" y="'+(yy+4)+'" text-anchor="end">'+esc(number(value,digits))+'</text>';
  }).join("");
  const path = view.map((p,i)=>(i?"L":"M")+x(i).toFixed(2)+" "+y(p[1]).toFixed(2)).join(" ");
  const area = view.length>1 ? '<path class="chart-area" d="'+path+' L'+x(view.length-1)+' '+axis+' H'+X+'Z"/>' : "";
  const positions = view.length<2 ? [0] : [...new Set([0,Math.floor((view.length-1)/2),view.length-1])];
  const labels = positions.map(i=>'<text x="'+x(i)+'" y="'+(H-5)+'" text-anchor="'+(view.length===1?"middle":i===0?"start":i===view.length-1?"end":"middle")+'">'+esc(view[i][0])+'</text>').join("");
  const svg = '<svg id="equity-svg" viewBox="0 0 '+W+' '+H+'" tabindex="0" role="img" aria-label="'+esc(t("chart"))+'"><title>'+esc(t("equity"))+'</title>'+grid+area+
    '<path class="chart-line" d="'+path+'"/><circle class="chart-dot" id="chart-dot" cx="'+x(view.length-1)+'" cy="'+y(view.at(-1)[1])+'" r="4"/>'+labels+'</svg>';
  return {html:svg+'<div class="chart-tip" id="chart-tip" hidden></div>',view,x,y,start:X,width:W-X-right,full:W};
}
function bindChart(plot) {
  if (typeof plot === "string") return;
  const svg = q("equity-svg"), tip = q("chart-tip"), dot = q("chart-dot");
  if (!svg || !tip || !dot) return;
  let active = plot.view.length-1;
  function show(index) {
    active = Math.max(0,Math.min(plot.view.length-1,index));
    const [ts,v] = plot.view[active], xx = plot.x(active), yy = plot.y(v);
    dot.setAttribute("cx",xx); dot.setAttribute("cy",yy);
    tip.textContent = date(ts)+" · "+number(v);
    tip.style.left = Math.max(1,Math.min(77,100*xx/plot.full))+"%";
    tip.style.top = Math.max(1,(100*yy/244)-16)+"%";
    tip.hidden = false;
  }
  svg.addEventListener("pointermove",e=>{
    const bounds = svg.getBoundingClientRect();
    const pos = (e.clientX-bounds.left)/bounds.width*plot.full;
    show(Math.round((pos-plot.start)/plot.width*(plot.view.length-1)));
  });
  svg.addEventListener("pointerleave",()=>{tip.hidden = true});
  svg.addEventListener("blur",()=>{tip.hidden = true});
  svg.addEventListener("keydown",e=>{
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {e.preventDefault();show(active+(e.key==="ArrowLeft"?-1:1));}
  });
}
function returnTable(list) {
  if (!list.length) return '<p class="caption">'+esc(t("noPaper"))+'</p>';
  return '<div class="year-grid">'+list.map(([year,ret,dd])=>
    '<section class="year-cell"><h3>'+esc(year)+'</h3><dl>'+
    '<div><dt>'+esc(t("net"))+'</dt><dd class="mono '+direction(ret)+'">'+percent(ret)+'</dd></div>'+
    '<div><dt>'+esc(t("drawdown"))+'</dt><dd class="mono down">'+delayMark(dd)+'</dd></div>'+
    '</dl></section>').join("")+'</div>';
}
const securityNames = Object.freeze({
  TQQQ:"ProShares UltraPro QQQ",
  SOXL:"Direxion Daily Semiconductor Bull 3X ETF",
  LABU:"Direxion Daily S&P Biotech Bull 3X ETF"
});
function securityLabel(symbol) {
  return Object.hasOwn(securityNames, symbol) ? symbol+" · "+securityNames[symbol] : symbol;
}
function tradingTime(value) {
  if (typeof value !== "string" || value.length === 10) return date(value);
  const stamp = new Date(value);
  if (!Number.isFinite(stamp.getTime())) return "—";
  return new Intl.DateTimeFormat(state.language,{
    year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",
    hourCycle:"h23",timeZone:"America/New_York"
  }).format(stamp);
}
function usd(value, maxDigits = 2, signed = true) {
  return finite(value) ? new Intl.NumberFormat(state.language,{
    style:"currency",currency:"USD",maximumFractionDigits:maxDigits,signDisplay:signed?"exceptZero":"never"
  }).format(value) : "—";
}
function eventTable(events, label = t("historyRows")) {
  if (!events.length) return '<p class="caption">'+esc(t("noEvents"))+'</p>';
  return '<p class="table-meta">'+esc(label)+' · '+esc(number(events.length,0))+' · '+esc(t("easternTime"))+'</p>'+
    '<div class="table-wrap trade-scroll" tabindex="0" role="region" aria-label="'+esc(t("timeline"))+'"><table><thead><tr>'+
    '<th scope="col">'+esc(t("tradeTime"))+'</th><th scope="col">'+esc(t("security"))+'</th>'+
    '<th scope="col">'+esc(t("event"))+'</th></tr></thead><tbody>'+
    events.slice().reverse().map(([stamp,kind,symbol])=>
      '<tr><td class="mono trade-time">'+esc(tradingTime(stamp))+'</td><td>'+esc(symbol ? securityLabel(symbol) : "—")+'</td>'+
      '<td>'+esc(t(kind==="open"?"historicalOpen":"historicalClose"))+'</td></tr>'
    ).join("")+'</tbody></table></div>';
}
function tradeLedger(trades) {
  if (!trades.length) return '<p class="caption">'+esc(t("noTradeDetails"))+'</p>';
  const columns = ["security","openedAt","openPrice","closedAt","closePrice","netTradePnl","tradeStatus"];
  const headings = columns.map(col => '<th scope="col">'+esc(t(col))+'</th>').join("");
  const rows = trades.slice().reverse().map(trade =>
    '<tr><td>'+esc(securityLabel(trade.symbol))+'</td>'+
    '<td class="mono trade-time">'+esc(tradingTime(trade.openedAt))+'</td>'+
    '<td class="mono">'+esc(usd(trade.openPrice,6,false))+'</td>'+
    '<td class="mono trade-time">'+esc(tradingTime(trade.closedAt))+'</td>'+
    '<td class="mono">'+esc(usd(trade.closePrice,6,false))+'</td>'+
    '<td class="mono '+direction(trade.netPnl)+'">'+esc(usd(trade.netPnl))+'</td>'+
    '<td>'+esc(t(trade.closedAt?"tradeClosed":"tradeOpen"))+'</td></tr>'
  ).join("");
  return '<p class="table-meta">'+esc(number(trades.length,0))+' · '+esc(t("easternTime"))+'</p>'+
    '<div class="table-wrap trade-scroll" tabindex="0" role="region" aria-label="'+esc(t("tradeDetails"))+'">'+
    '<table><thead><tr>'+headings+'</tr></thead><tbody>'+rows+'</tbody></table></div>';
}
function reference2026Card(data) {
  if (!data) return "";
  return '<section class="card pad reference-2026">'+heading(t("reference2026"))+
    '<p class="table-meta">'+esc(t("referenceThrough"))+' '+esc(date(data.asOf))+' · '+esc(t("dailyDrawdown"))+'</p>'+
    returnTable(data.annual || [])+eventTable(data.events || [],t("reference2026"))+'</section>';
}
function positionCard(data) {
  const count = data.positions;
  const holding = count > 0 ? data.holding : null;
  const content = finite(count) ? (count === 0 ? t("noPositions") : t("positionCount")+" "+number(count,0)) : t("positionUnknown");
  return '<section class="card pad position">'+heading(t("positions"))+
    '<div class="position-value">'+esc(holding?.symbol ? securityLabel(holding.symbol) : content)+'</div>'+
    (holding?.openedAt?'<p class="caption">'+esc(t("openedAt"))+' '+esc(tradingTime(holding.openedAt))+' · '+esc(t("easternTime"))+'</p>':"")+
    '<dl class="floating-pnl"><div><dt>'+esc(t("floatingPnl"))+'</dt><dd class="mono '+direction(data.unrealized)+'">'+esc(usd(data.unrealized))+'</dd></div></dl></section>';
}
function render() {
  document.documentElement.dataset.theme = state.theme;
  document.documentElement.lang = state.language;
  document.title = "Quant Portfolio · "+t(state.market);
  q("locale").value = state.language;
  q("locale").setAttribute("aria-label",t("language"));
  q("markets").setAttribute("aria-label",t("nav"));
  q("markets").innerHTML = markets.map(m=>'<a class="pill'+(state.market===m?' active':'')+'" href="#'+m+'"'+
    (state.market===m?' aria-current="page"':'')+'>'+esc(t(m))+'</a>').join("");
  q("theme").innerHTML = pillIcon()+esc(t(state.theme==="dark"?"themeLight":"themeDark"));
  q("modes").setAttribute("aria-label",t("modes"));
  q("modes").innerHTML = modes.map(m=>pill(t(m),m,"mode",m===state.mode)).join("");
  document.querySelectorAll("[data-i18n]").forEach(el=>{el.textContent=t(el.dataset.i18n)});
  q("market-title").textContent = t(state.market);
  const prefix = state.stale ? t("refreshError")+" " : "";
  q("sync").textContent = prefix+(state.snapshot?.cutoff ? t("cutoff")+" "+date(state.snapshot.cutoff,true) : t("noCutoff"));
  const content = q("market-content");
  const strategies = state.snapshot?.markets?.[state.market] || [];
  if (!strategies.length) {
    content.innerHTML = '<section class="card">'+empty(state.snapshot?t("noMarket"):t("noCutoff"))+'</section>';
    return;
  }
  const selected = strategies.find(x=>x.id===state.selected[state.market]) || strategies[0];
  const data = selected[state.mode] || {};
  const hasReference = state.mode==="paper" && selected.reference2026?.series?.length > 1;
  const hasPublishedTrades = strategies.some(strategy=>strategy.paper?.trades?.length);
  const showReference = hasReference && (state.summary==="reference2026" || (state.summary===null && !hasPublishedTrades));
  const performanceSource = showReference ? "reference2026" : state.mode;
  const performance = selected[performanceSource] || {};
  const stats = performance.metrics || {};
  const reportStats = data.metrics || {};
  const plot = chartMarkup(performance.series || []);
  const cards = strategies.map(s=>{
    const m = s[performanceSource]?.metrics || {};
    const active = selected.id===s.id;
    return '<button type="button" class="card strat-card'+(active?' selected':'')+'" data-strategy="'+esc(s.id)+'" aria-pressed="'+active+'">'+
      '<div class="section-head"><h3>'+esc(s.id)+'</h3><span class="badge">'+esc(t(performanceSource))+'</span></div><div class="strat-metrics"><div><span>'+esc(t("total"))+
      '</span><strong class="mono '+direction(m.total)+'">'+percent(m.total)+'</strong></div><div><span>'+esc(t("drawdown"))+
      '</span><strong class="mono down">'+delayMark(m.dd)+'</strong></div></div></button>';
  }).join("");
  const kpi = (label,value,cls="")=>'<section class="card kpi"><p>'+esc(t(label))+'</p><div class="stat '+cls+'">'+value+'</div></section>';
  const kpis = kpi("total",percent(stats.total),direction(stats.total))+kpi("drawdown",delayMark(stats.dd),"down")+
    kpi("annualReturn",percent(stats.cagr),direction(stats.cagr))+kpi("sharpe",number(stats.sharpe));
  const metricFooter = [finite(reportStats.calmar)?t("calmar")+" "+number(reportStats.calmar):null,
    finite(reportStats.recent)?t("recent")+" "+percent(reportStats.recent):null,data.asOf?t("end")+" "+date(data.asOf,state.mode==="paper"):null].filter(Boolean);
  const ranges = (performance.series || []).length>1 ? '<div class="pill-row range-row" role="group" aria-label="'+esc(t("periods"))+'">'+
    Object.keys(periods).map(r=>pill(t(r),r,"range",state.range===r)).join("")+'</div>' : "";
  const sourceControls = hasReference ? '<div class="pill-row performance-source" role="group" aria-label="'+esc(t("modes"))+'">'+
    pill(t("reference2026"),"reference2026","summary",showReference)+pill(t("paper"),"paper","summary",!showReference)+'</div>' : "";
  const chartLabel = showReference ? t("reference2026")+" · "+t("chart") : t("chart");
  content.innerHTML = sourceControls+'<div class="bento-top"><section class="card pad">'+heading(chartLabel,'<span class="badge">'+esc(selected.id)+' · '+esc(t("navUnit"))+'</span>')+
    '<div class="chart">'+(typeof plot==="string"?plot:plot.html)+'</div>'+ranges+'</section><div class="kpi-area">'+kpis+'</div></div>'+
    heading(t("strategy"))+'<div class="strat-grid">'+cards+'</div>'+
    '<div class="dashboard-details">'+
    (state.mode==="paper"?'<section class="card pad"><p class="mode-note"><strong>'+esc(t("liveLabel"))+'</strong> · '+
      esc(data.startedOn?t("start")+" "+date(data.startedOn):t("liveStart"))+'</p></section>'+positionCard(data):"")+
    '<section class="card pad">'+heading(t("annual"))+returnTable(data.annual || [])+
      '<p class="footer-note">'+esc(t("dailyDrawdown"))+'</p>'+
      (metricFooter.length?'<p class="footer-note">'+esc(metricFooter.join(" · "))+'</p>':"")+'</section>'+
    (state.mode==="paper"
      ? '<section class="card pad">'+heading(t("tradeDetails"))+tradeLedger(data.trades || [])+'</section>'
      : '<section class="card pad">'+heading(t("timeline"))+eventTable(data.events || [])+'</section>'+reference2026Card(selected.reference2026))+
    '</div>'+
    (state.mode==="backtest"?'<p class="footer-note">'+esc(t("research"))+'</p>':"");
  bindChart(plot);
}
q("locale").addEventListener("change",e=>{if(allowed.includes(e.target.value)){state.language=e.target.value;save("lang",state.language);render()}});
q("theme").addEventListener("click",()=>{state.theme=state.theme==="dark"?"light":"dark";save("theme",state.theme);render()});
window.addEventListener("hashchange",()=>{fromHash();state.range="allRange";render()});
document.addEventListener("click",e=>{
  const button = e.target.closest("button");
  if (!button) return;
  if (modes.includes(button.dataset.mode)) {state.mode=button.dataset.mode;state.range="allRange";render();q("modes").querySelector('[aria-pressed="true"]')?.focus();}
  if (button.dataset.summary === "reference2026" || button.dataset.summary === "paper") {
    state.summary=button.dataset.summary;state.range="allRange";render();
    q("market-content").querySelector(".performance-source [aria-pressed='true']")?.focus();
  }
  if (button.dataset.strategy) {state.selected[state.market]=button.dataset.strategy;render();q("market-content").querySelector(".strat-card.selected")?.focus();}
  if (Object.hasOwn(periods,button.dataset.range)) {state.range=button.dataset.range;render();q("market-content").querySelector(".range-row .active")?.focus();}
});
const paperSnapshotUrl = "https://raw.githubusercontent.com/zhailei198426-pixel/us-strategy-dashboard/paper-data/data.json";

async function readSnapshot(url) {
  const response = await fetch(url, {cache:"no-cache", signal:AbortSignal.timeout(9000)});
  if (!response.ok) throw new Error("Snapshot unavailable");
  const snapshot = await response.json();
  if (snapshot.schema !== 1 || !snapshot.markets || markets.some(m => !Array.isArray(snapshot.markets[m]))) {
    throw new Error("Invalid snapshot");
  }
  return snapshot;
}

let refreshing = false;
async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const [site, live] = await Promise.allSettled([readSnapshot("./data.json"), readSnapshot(paperSnapshotUrl)]);
    const next = site.value || state.snapshot || live.value;
    if (!next) throw new Error("Snapshots unavailable");

    const delayed = live.value || state.snapshot;
    const paperAccounts = new Map(delayed?.markets.us.map(account => [account.id, account.paper]) || []);
    const snapshot = {...next, cutoff:delayed?.cutoff || next.cutoff, markets:{...next.markets,
      us:next.markets.us.map(account => ({...account, paper:paperAccounts.get(account.id) || account.paper}))
    }};
    const stale = live.status === "rejected";
    if (JSON.stringify(snapshot) !== JSON.stringify(state.snapshot) || stale !== state.stale) {
      state.snapshot = snapshot;
      state.stale = stale;
      render();
    }
  } catch {
    if (!state.stale) {state.stale = true; render();}
  } finally {
    refreshing = false;
  }
}
render();
refresh();
setInterval(refresh,60000);


matchMedia("(max-width:640px)").addEventListener("change",render);
