"use strict";

const dictionaries = window.dashboardLabels;
const words = dictionaries.keys.split(" ");
const markets = ["crypto", "cn", "us"];
const modes = ["backtest", "paper"];
const periods = { allRange: 0, threeRange: 3, yearRange: 1 };
const allowed = ["zh-Hans", "zh-Hant", "ja", "ko", "en"];
const state = { market:"us", mode:new URLSearchParams(location.search).get("mode")==="backtest"?"backtest":"paper", language:"zh-Hans", theme:"dark",
                selected:{}, range:"allRange", overview:null, snapshot:null, stale:false };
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
function tradeLedger(history, tracked) {
  const trades = [
    ...history.map(trade=>({...trade,source:"backtestSource"})),
    ...tracked.map(trade=>({...trade,source:"trackedSource",exits:trade.closedAt?[trade]:[]}))
  ].sort((left,right)=>Date.parse(right.openedAt)-Date.parse(left.openedAt));
  const columns = ["openedAt","security","openPrice","fillQuantity",
                   "closedAt","security","closePrice","fillQuantity","netTradePnl","pnlPercent","tradeStatus"];
  const group = (name, columns) => '<th scope="colgroup" colspan="'+columns+'">'+esc(t(name))+'</th>';
  const groups = '<th rowspan="2" scope="col">'+esc(t("tradeSource"))+'</th>'+
    group("entryBlock",4)+group("exitBlock",4)+group("tradeOutcome",3);
  const headings = columns.map(col => '<th scope="col">'+esc(t(col))+'</th>').join("");
  const rows = trades.map(trade => {
    const symbol = esc(securityLabel(trade.symbol));
    const exits = trade.exits.length ? trade.exits : [null];
    const span = ' rowspan="'+exits.length+'"';
    const open = '<td class="trade-source"'+span+'><span class="badge">'+esc(t(trade.source))+'</span></td>'+
      '<td class="mono trade-time"'+span+'>'+esc(tradingTime(trade.openedAt))+'</td>'+
      '<td'+span+'>'+symbol+'</td><td class="mono"'+span+'>'+esc(usd(trade.openPrice,6,false))+'</td>'+
      '<td class="mono"'+span+'>'+esc(number(trade.openQuantity,0))+'</td>';
    return exits.map((exit,index)=>{
      const profitClass = direction(exit?.netPnl);
      const tradeStatus = !exit ? "tradeOpen" : index<exits.length-1 ? "tradePartial" : "tradeClosed";
      return '<tr>'+(index===0?open:"")+
        '<td class="mono trade-time">'+esc(tradingTime(exit?.closedAt))+'</td>'+
        '<td>'+(exit?symbol:"—")+'</td><td class="mono">'+esc(usd(exit?.closePrice,6,false))+'</td>'+
        '<td class="mono">'+esc(number(exit?.closeQuantity,0))+'</td>'+
        '<td class="mono '+profitClass+'">'+esc(usd(exit?.netPnl))+'</td>'+
        '<td class="mono '+profitClass+'">'+percent(exit?.netReturn)+'</td>'+
        '<td>'+esc(t(tradeStatus))+'</td></tr>';
    }).join("");
  }).join("");
  return '<p class="table-meta">'+esc(t("easternTime"))+'</p>'+
    '<div class="table-wrap trade-scroll position-ledger" tabindex="0" role="region" aria-label="'+esc(t("tradeDetails"))+'">'+
    '<table><thead><tr>'+groups+'</tr><tr>'+headings+'</tr></thead><tbody>'+
    (rows || '<tr><td colspan="'+(columns.length+1)+'" class="muted">'+esc(t("noTradeDetails"))+'</td></tr>')+
    '</tbody></table></div>';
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
  const hasHistory = state.mode==="paper" && Boolean(selected.backtestTrades2026?.series?.length);
  const publishedTrade = strategies.some(strategy=>strategy.paper?.trades?.length);
  const useHistory = hasHistory && (state.overview==="backtest2026" || (state.overview===null && !publishedTrade));
  const overview = useHistory ? selected.backtestTrades2026 : data;
  const overviewLabel = useHistory ? t("backtestOverview") : t(state.mode);
  const stats = overview.metrics || {};
  const accountStats = data.metrics || {};
  const plot = chartMarkup(overview.series || []);
  const cards = strategies.map(s=>{
    const m = (useHistory ? s.backtestTrades2026 : s[state.mode])?.metrics || {};
    const active = selected.id===s.id;
    return '<button type="button" class="card strat-card'+(active?' selected':'')+'" data-strategy="'+esc(s.id)+'" aria-pressed="'+active+'">'+
      '<div class="section-head"><h3>'+esc(s.id)+'</h3><span class="badge">'+esc(overviewLabel)+'</span></div><div class="strat-metrics"><div><span>'+esc(t("total"))+
      '</span><strong class="mono '+direction(m.total)+'">'+percent(m.total)+'</strong></div><div><span>'+esc(t("drawdown"))+
      '</span><strong class="mono down">'+delayMark(m.dd)+'</strong></div></div></button>';
  }).join("");
  const kpi = (label,value,cls="")=>'<section class="card kpi"><p>'+esc(t(label))+'</p><div class="stat '+cls+'">'+value+'</div></section>';
  const kpis = kpi("total",percent(stats.total),direction(stats.total))+kpi("drawdown",delayMark(stats.dd),"down")+
    kpi("annualReturn",percent(stats.cagr),direction(stats.cagr))+kpi("sharpe",number(stats.sharpe));
  const metricFooter = [finite(accountStats.calmar)?t("calmar")+" "+number(accountStats.calmar):null,
    finite(accountStats.recent)?t("recent")+" "+percent(accountStats.recent):null,data.asOf?t("end")+" "+date(data.asOf,state.mode==="paper"):null].filter(Boolean);
  const ranges = (overview.series || []).length>1 ? '<div class="pill-row range-row" role="group" aria-label="'+esc(t("periods"))+'">'+
    Object.keys(periods).map(r=>pill(t(r),r,"range",state.range===r)).join("")+'</div>' : "";
  const tradeSection = state.mode==="paper" ?
    '<section class="card pad" id="trade-details" tabindex="-1">'+heading(t("tradeDetails"))+
      tradeLedger(selected.backtestTrades2026?.trades || [],data.trades || [])+'</section>' : "";
  const overviewControls = state.mode==="paper" ? '<div class="overview-controls">'+
    (hasHistory?'<div class="pill-row" role="group" aria-label="'+esc(t("modes"))+'">'+
      pill(t("backtestOverview"),"backtest2026","overview",useHistory)+pill(t("paper"),"paper","overview",!useHistory)+'</div>':"")+
    '<button class="pill" type="button" data-jump-trades aria-controls="trade-details">'+esc(t("jumpTrades"))+'</button></div>' : "";
  const chartTitle = useHistory ? overviewLabel+" · "+t("chart") : t("chart");
  content.innerHTML = overviewControls+'<div class="bento-top"><section class="card pad">'+heading(chartTitle,'<span class="badge">'+esc(selected.id)+' · '+esc(t("navUnit"))+'</span>')+
    '<div class="chart">'+(typeof plot==="string"?plot:plot.html)+'</div>'+ranges+'</section><div class="kpi-area">'+kpis+'</div></div>'+
    heading(t("strategy"))+'<div class="strat-grid">'+cards+'</div>'+
    '<div class="dashboard-details">'+tradeSection+
    (state.mode==="paper"?'<section class="card pad"><p class="mode-note"><strong>'+esc(t("liveLabel"))+'</strong> · '+
      esc(data.startedOn?t("start")+" "+date(data.startedOn):t("liveStart"))+'</p></section>'+positionCard(data):"")+
    '<section class="card pad">'+heading(t("annual"))+returnTable(data.annual || [])+
      '<p class="footer-note">'+esc(t("dailyDrawdown"))+'</p>'+
      (metricFooter.length?'<p class="footer-note">'+esc(metricFooter.join(" · "))+'</p>':"")+'</section>'+
    (state.mode==="backtest"?'<section class="card pad">'+heading(t("timeline"))+eventTable(data.events || [])+'</section>':"")+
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
  if (button.hasAttribute("data-jump-trades")) {
    const section = q("trade-details");
    section?.focus({preventScroll:true});
    section?.scrollIntoView({block:"start"});
  }
  if (button.dataset.overview==="backtest2026" || button.dataset.overview==="paper") {
    state.overview=button.dataset.overview;state.range="allRange";render();
    q("market-content").querySelector(".overview-controls [aria-pressed='true']")?.focus();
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
    const [site, live] = await Promise.allSettled([readSnapshot("./data.json?v=visible-trades-20261208"), readSnapshot(paperSnapshotUrl)]);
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
