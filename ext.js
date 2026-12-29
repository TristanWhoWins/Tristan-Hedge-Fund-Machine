// Pre-market / regular / post-market: 5-minute history from fetch.py plus live ticks from Yahoo's public stream
// (unofficial). Kept apart from the model data, which stays regular-session only.
function decodePricing(b64){ // minimal protobuf reader: id=1, price=2 (float), time=3 (zigzag ms)
  const u=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)),dv=new DataView(u.buffer),o={};let i=0;
  const varint=()=>{let x=0n,s=0n,c;do{c=u[i++];x|=BigInt(c&127)<<s;s+=7n}while(c&128);return x};
  while(i<u.length){const key=Number(varint()),f=key>>3,w=key&7;
    if(w===0){const v=varint();if(f===3)o.time=Number((v>>1n)^-(v&1n))}
    else if(w===2){const n=Number(varint());if(f===1)o.id=new TextDecoder().decode(u.slice(i,i+n));i+=n}
    else if(w===5){if(f===2)o.price=dv.getFloat32(i,true);i+=4}else if(w===1)i+=8;else break}
  return o}
const etClock=new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
function session(t){const p=Object.fromEntries(etClock.formatToParts(t*1000).map(x=>[x.type,x.value])),m=+p.hour*60+ +p.minute;
  if(p.weekday==="Sat"||p.weekday==="Sun")return "tutup";return m>=240&&m<570?"pre-market":m>=570&&m<960?"reguler":m>=960&&m<1200?"post-market":"tutup"}
if(typeof module!=="undefined")module.exports={decodePricing,session};
else (()=>{
const panel=document.createElement("div");panel.id="ext";panel.hidden=true;
panel.innerHTML='<div id="exthead"></div><div><button data-m="5">5m</button><button data-m="15">15m</button><button data-m="60">1h</button></div><div id="extchart"></div>';$("#bar").after(panel);
const tvbox=document.createElement("div");tvbox.id="tvw";tvbox.hidden=true;panel.after(tvbox);
let chart,series,ws,raw=[],min=5,cur="",lastTick=0,price=0,timer;
const make=()=>{chart=LightweightCharts.createChart($("#extchart"),{autoSize:true,timeScale:{timeVisible:true,tickMarkFormatter:t=>new Date(t*1000).toLocaleString("id-ID",{day:"2-digit",hour:"2-digit",minute:"2-digit"})},localization:{timeFormatter:t=>when(t)},layout:{background:{color:"#000"},textColor:"#aab6c3"},grid:{vertLines:{color:"#12171e"},horzLines:{color:"#12171e"}}});
  series=chart.addSeries(LightweightCharts.CandlestickSeries,{})};
const paint=k=>{const s=session(k[0]),up=k[4]>=k[1],col=s==="pre-market"?(up?"#e0b040":"#8a6a1e"):s==="post-market"?(up?"#4aa3ff":"#2a5d99"):(up?"#2e9e6b":"#d1344f");return {time:k[0],open:k[1],high:k[2],low:k[3],close:k[4],color:col,wickColor:col,borderColor:col}};
function bars(){const m=new Map();for(const x of raw){const k=Math.floor(x[0]/(min*60))*min*60,a=m.get(k);if(!a)m.set(k,[k,...x.slice(1,5)]);else{a[2]=Math.max(a[2],x[2]);a[3]=Math.min(a[3],x[3]);a[4]=x[4]}}return [...m.values()]}
function head(){const now=Date.now()/1000,age=now-lastTick,live=ws&&ws.readyState===1&&age<60;
  $("#exthead").innerHTML=`<b>${nm(cur)}</b> · sesi ${session(now)} · ${price?price.toFixed(2):"-"} · <span style="color:${live?"#35c481":"#e0b040"}">${live?"LIVE":lastTick?`tick terakhir ${Math.round(age)} dtk lalu`:"menunggu tick live"}</span> <small>kuning pre, hijau/merah reguler, biru post</small>`}
function tick(p,t){if(!(p>0))return;const k=Math.floor(t/300)*300,last=raw.at(-1);
  if(last&&k<last[0])return;if(last&&last[0]===k){last[2]=Math.max(last[2],p);last[3]=Math.min(last[3],p);last[4]=p}else raw.push([k,p,p,p,p]);
  price=p;lastTick=t;series.update(paint(bars().at(-1)));head()}
function connect(s){ws=new WebSocket("wss://streamer.finance.yahoo.com/?version=2");ws.onopen=()=>ws.send(JSON.stringify({subscribe:[s]}));
  ws.onmessage=e=>{if(s!==cur)return;let m=e.data;try{m=JSON.parse(m).message}catch(x){}const d=decodePricing(m);if(d.id===s)tick(d.price,d.time/1000)};
  ws.onclose=()=>{if(s===cur&&!panel.hidden)setTimeout(()=>s===cur&&!panel.hidden&&connect(s),5000)}}
async function open(){cur=sym;ws&&ws.close();raw=[];price=0;lastTick=0;if(!chart)make();
  try{const d=await load(cur);raw=(d.ext||[]).map(k=>k.slice(0,5))}catch(e){}if(cur!==sym)return;
  price=raw.at(-1)?.[4]||0;series.setData(bars().map(paint));chart.timeScale().fitContent();connect(cur);head()}
const toggle=document.createElement("button");toggle.textContent="Pre/Post live";$("#bar").append(toggle);
toggle.onclick=()=>{panel.hidden=!panel.hidden;toggle.classList.toggle("on",!panel.hidden);if(panel.hidden){ws&&ws.close();cur="";clearInterval(timer)}else{open();timer=setInterval(()=>{if(cur!==sym)open();else head()},1000)}};
panel.addEventListener("click",e=>{const m=+e.target.dataset.m;if(m){min=m;series.setData(bars().map(paint))}});
// official TradingView widget as an independent reference
const wb=document.createElement("button");wb.textContent="Widget TradingView";$("#bar").append(wb);
wb.onclick=()=>{tvbox.hidden=!tvbox.hidden;tvbox.innerHTML="";if(tvbox.hidden)return;
  const s=document.createElement("script");s.src="https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";s.async=true;
  s.textContent=JSON.stringify({symbol:sym==="BTC-USD"?"BINANCE:BTCUSDT":sym,interval:"5",theme:document.body.classList.contains("light")?"light":"dark",autosize:true,timezone:"Asia/Jakarta",allow_symbol_change:true});
  const c=document.createElement("div");c.className="tradingview-widget-container";c.style.height="100%";c.innerHTML='<div class="tradingview-widget-container__widget" style="height:100%"></div>';c.append(s);tvbox.append(c)};
})();
