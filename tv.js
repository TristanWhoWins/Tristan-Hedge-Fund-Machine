// Chart built on TradingView Lightweight Charts (Apache-2.0). Replaces the canvas draw().
(()=>{
const L=LightweightCharts,box=document.createElement("div");box.id="tv";cv.before(box);cv.style.display="none";
const legend=document.createElement("div");legend.id="legend";box.append(legend);
const chart=L.createChart(box,{autoSize:true,crosshair:{mode:0},rightPriceScale:{borderVisible:false},
  timeScale:{timeVisible:true,rightOffset:12,tickMarkFormatter:t=>new Date(t*1000).toLocaleString("id-ID",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})},
  localization:{timeFormatter:t=>when(t)}});
const add=(type,o,pane=0)=>chart.addSeries(type,{priceLineVisible:false,lastValueVisible:false,...o},pane);
const thin=c=>({color:c,lineWidth:1,crosshairMarkerVisible:false});
const candle=add(L.CandlestickSeries,{upColor:"#2e9e6b",downColor:"#d1344f",borderVisible:false,wickUpColor:"#2e9e6b",wickDownColor:"#d1344f",lastValueVisible:true,priceLineVisible:true});
const close=add(L.LineSeries,{color:"#6fa8dc",lineWidth:2}),e20=add(L.LineSeries,thin("#d3a53f")),e50=add(L.LineSeries,thin("#8d7ae0"));
const up=add(L.LineSeries,thin("#5b7c99")),dn=add(L.LineSeries,thin("#5b7c99"));
const vol=add(L.HistogramSeries,{priceFormat:{type:"volume"}},1),rsi=add(L.LineSeries,thin("#d3a53f"),2),hist=add(L.HistogramSeries,{},3),mac=add(L.LineSeries,thin("#6fa8dc"),3),sg=add(L.LineSeries,thin("#d3a53f"),3);
for(const p of [30,70])rsi.createPriceLine({price:p,color:"#777",lineWidth:1,axisLabelVisible:false});
chart.panes().forEach((p,i)=>p.setStretchFactor(i?1:4));
let tool="",first=null,key="",lines=[],shapes=[],times=[];
const saved=()=>store("draw_"+sym),save=a=>localStorage["draw_"+sym]=JSON.stringify(a);
const k=()=>conv()?fx:1;
function drawings(){
  shapes.forEach(s=>s.remove());shapes=[];
  for(const d of saved()){
    if(d.type==="h"){const l=candle.createPriceLine({price:d.p*k(),color:"#d3a53f",lineWidth:1});shapes.push({remove:()=>candle.removePriceLine(l)});continue}
    // snap both ends to loaded bars so another timeframe keeps the same line
    const snap=t=>times.reduce((a,b)=>Math.abs(b-t)<Math.abs(a-t)?b:a,times[0]),a=snap(d.a.t),b=snap(d.b.t);if(a===b)continue;
    const s=add(L.LineSeries,{color:d.type==="m"?"#e8c15a":"#4aa3ff",lineWidth:2,crosshairMarkerVisible:false,autoscaleInfoProvider:()=>null});
    s.setData([{time:a,value:d.a.p*k()},{time:b,value:d.b.p*k()}].sort((x,y)=>x.time-y.time));
    if(d.type==="m")L.createSeriesMarkers(s,[{time:b,position:d.b.p>=d.a.p?"aboveBar":"belowBar",shape:"circle",color:"#e8c15a",
      text:`${pc(d.b.p/d.a.p-1)} · ${Math.abs(times.indexOf(b)-times.indexOf(a))} bar · ${(Math.abs(b-a)/3600).toFixed(0)} jam`}]);
    shapes.push({remove:()=>chart.removeSeries(s)});
  }
}
draw=function(){
  const light=document.body.classList.contains("light");
  chart.applyOptions({layout:{background:{color:light?"#fff":"#000"},textColor:light?"#17202a":"#aab6c3"},grid:{vertLines:{color:light?"#eef1f4":"#12171e"},horzLines:{color:light?"#eef1f4":"#12171e"}}});
  const m=k(),c=B.map(x=>x[4]);times=B.map(x=>x[0]);
  const s=(series,v)=>series.setData(v.map((value,i)=>({time:times[i],value})));
  candle.setData(B.map(x=>{const d={time:x[0],open:x[1]*m,high:x[2]*m,low:x[3]*m,close:x[4]*m},z=tf<1&&!sym.endsWith("-USD")?session(x[0]):"";
    if(z==="pre-market")d.color=d.wickColor=x[4]>=x[1]?"#e0b040":"#8a6a1e";else if(z==="post-market")d.color=d.wickColor=x[4]>=x[1]?"#4aa3ff":"#2a5d99";return d}));candle.applyOptions({visible:!line});
  s(close,c.map(v=>v*m));close.applyOptions({visible:!!line});
  s(e20,ema(c,20).map(v=>v*m));s(e50,ema(c,50).map(v=>v*m));
  const band=q=>c.map((_,i)=>{const w=c.slice(Math.max(0,i-19),i+1),a=mean(w);return (a+q*Math.sqrt(mean(w.map(v=>(v-a)**2))))*m});
  s(up,bb?band(2):[]);s(dn,bb?band(-2):[]);
  vol.setData(B.map(x=>({time:x[0],value:x[5],color:x[4]>=x[1]?"#2e9e6b88":"#d1344f88"})));
  s(rsi,c.map((_,i)=>{let u=0,d=0;for(let j=Math.max(1,i-13);j<=i;j++){const q=c[j]-c[j-1];q>0?u+=q:d-=q}return 100*u/(u+d||1)}));
  const a12=ema(c,12),a26=ema(c,26),md=c.map((_,i)=>a12[i]-a26[i]),si=ema(md,9);s(mac,md);s(sg,si);
  hist.setData(md.map((v,i)=>({time:times[i],value:v-si[i],color:v>=si[i]?"#2e9e6b":"#d1344f"})));
  lines.forEach(l=>candle.removePriceLine(l));lines=[];
  const pl=(price,color,title)=>lines.push(candle.createPriceLine({price:price*m,color,title,lineWidth:1,lineStyle:2}));
  if(Z){pl(Z.low[0],"#2e9e6b","rendah");pl(Z.low[1],"#2e9e6b","");pl(Z.high[0],"#d1344f","");pl(Z.high[1],"#d1344f","tinggi")}
  if(fib&&B.length){const v=B.slice(-120),hi=Math.max(...v.map(x=>x[2])),lo=Math.min(...v.map(x=>x[3]));for(const r of [.382,.5,.618])pl(hi-(hi-lo)*r,"#888","Fib "+r)}
  if(B.length){const z=B.at(-1);legend.textContent=`${nm(sym)} · ${tfName()} · O ${money(z[1])} H ${money(z[2])} L ${money(z[3])} C ${money(z[4])} · RSI dan MACD di panel bawah`;drawings();const id=sym+tf+m;if(id!==key){key=id;chart.panes().forEach((_,i)=>chart.priceScale("right",i).applyOptions({autoScale:true}));chart.timeScale().setVisibleLogicalRange({from:B.length-140,to:B.length+12})}}
};
chart.subscribeCrosshairMove(p=>{const i=p.time?times.indexOf(p.time):B.length-1,q=B[i];if(!q){legend.textContent="";return}
  legend.textContent=`${nm(sym)} · ${tfName()} · ${when(q[0])}  O ${money(q[1])}  H ${money(q[2])}  L ${money(q[3])}  C ${money(q[4])}  ${pc(q[4]/q[1]-1)}  Vol ${q[5].toLocaleString("id-ID")}`});
chart.subscribeClick(p=>{const want=tool||(ms?"m":"");if(!want||!p.point)return;const i=Math.round(chart.timeScale().coordinateToLogical(p.point.x)),price=candle.coordinateToPrice(p.point.y);
  if(price===null||!times.length)return;const pt={t:times[Math.max(0,Math.min(times.length-1,i))],p:price/k()};
  if(want==="h")save([...saved(),{type:"h",p:pt.p}]);else if(!first){first=pt;return}else{save([...saved(),{type:want,a:first,b:pt}]);first=null}drawings()});
const btn=(label,fn)=>{const b=document.createElement("button");b.textContent=label;b.onclick=e=>{e.stopPropagation();fn(b)};$("#bar").append(b);return b};
const pick=(v,b)=>{tool=tool===v?"":v;first=null;for(const x of [tl,hl])x.classList.remove("on");if(tool)b.classList.add("on")};
const tl=btn("Garis tren",b=>pick("t",b)),hl=btn("Garis datar",b=>pick("h",b));
btn("Hapus 1",()=>{save(saved().slice(0,-1));drawings()});btn("Hapus semua",()=>{save([]);drawings()});
btn("Log",b=>{const on=b.classList.toggle("on");chart.priceScale("right").applyOptions({mode:on?1:0})});
btn("Layar penuh",()=>document.fullscreenElement?document.exitFullscreen():box.requestFullscreen());
addEventListener("keydown",e=>{if(e.target.tagName==="INPUT")return;if(e.key==="Escape"){first=null;tool="";for(const x of [tl,hl])x.classList.remove("on")}
  if(e.altKey&&e.code==="KeyT")pick("t",tl);if(e.altKey&&e.code==="KeyH")pick("h",hl);if(e.altKey&&e.code==="KeyR"){chart.priceScale("right").applyOptions({autoScale:true});chart.timeScale().scrollToRealTime()}});
window.TV={chart,candle,close};if(B.length)draw();
})();
