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
window.tfName=()=>tf===24?"1d":tf<1?Math.round(tf*60)+"m":tf+"h";
const regular=resample;
resample=function(){ // minute timeframes read the extended-hours bars; models keep using D.bars
  if(tf>=1)return regular();const m=new Map();
  for(const x of D?.ext||[]){const k=Math.floor(x[0]/(tf*3600))*Math.round(tf*3600),a=m.get(k);
    if(!a)m.set(k,[k,x[1],x[2],x[3],x[4],x[5]||0]);else{a[2]=Math.max(a[2],x[2]);a[3]=Math.min(a[3],x[3]);a[4]=x[4];a[5]+=x[5]||0}}
  B=[...m.values()]};
const status=document.createElement("div");status.id="session";$("#title").after(status);
for(const [label,v] of [["15m",.25],["5m",1/12],["1m",1/60]]){const b=document.createElement("button");b.textContent=label;b.dataset.tf=v;$("#bar").prepend(b)}
let ws,cur="",lastTick=0,price=0,mark=null;
function connect(s){ws=new WebSocket("wss://streamer.finance.yahoo.com/?version=2");ws.onopen=()=>ws.send(JSON.stringify({subscribe:[s]}));
  ws.onmessage=e=>{if(s!==cur||s!==sym||!D)return;let m=e.data;try{m=JSON.parse(m).message}catch(x){}const d=decodePricing(m);if(d.id!==s||!(d.price>0))return;
    const k=Math.floor(d.time/60000)*60;D.ext=D.ext||[];const last=D.ext.at(-1);if(last&&k<last[0])return;
    if(last&&last[0]===k){last[2]=Math.max(last[2],d.price);last[3]=Math.min(last[3],d.price);last[4]=d.price}else D.ext.push([k,d.price,d.price,d.price,d.price,0]);
    price=d.price;lastTick=Date.now()/1000;if(tf<1){resample();draw()}};
  ws.onclose=()=>{if(s===cur)setTimeout(()=>{if(s===cur)connect(s)},5000)}}
setInterval(()=>{
  if(sym!==cur){cur=sym;ws&&ws.close();price=0;lastTick=0;if(!sym.endsWith("-USD"))connect(sym);else ws=null}
  if(mark){try{TV.candle.removePriceLine(mark)}catch(e){}mark=null}
  if(!D||sym.endsWith("-USD")){status.textContent=sym.endsWith("-USD")?"Kripto: 24 jam":"";return}
  const now=Date.now()/1000,zone=session(now),ext=price||D.ext?.at(-1)?.[4],live=now-lastTick<60;
  status.innerHTML=`Sesi ${zone}${ext?` · ${money(ext)}`:""} · <span style="color:${live?"#35c481":"#e0b040"}">${live?"LIVE":"tidak live"}</span>${tf>=1?" · pilih 1m/5m/15m untuk grafik pre/post":""}`;
  if(ext&&zone!=="reguler")mark=TV.candle.createPriceLine({price:ext*(conv()?fx:1),color:"#4aa3ff",lineWidth:1,lineStyle:2,title:zone==="pre-market"?"Pre":"Post"});
},1000);
// official TradingView widget as an independent reference
const tvbox=document.createElement("div");tvbox.id="tvw";tvbox.hidden=true;$("#bar").after(tvbox);
const wb=document.createElement("button");wb.textContent="Widget TradingView";$("#bar").append(wb);
wb.onclick=()=>{tvbox.hidden=!tvbox.hidden;tvbox.innerHTML="";if(tvbox.hidden)return;
  const s=document.createElement("script");s.src="https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js";s.async=true;
  s.textContent=JSON.stringify({symbol:sym==="BTC-USD"?"BINANCE:BTCUSDT":sym,interval:"5",theme:document.body.classList.contains("light")?"light":"dark",autosize:true,timezone:"Asia/Jakarta",allow_symbol_change:true});
  const c=document.createElement("div");c.className="tradingview-widget-container";c.style.height="100%";c.innerHTML='<div class="tradingview-widget-container__widget" style="height:100%"></div>';c.append(s);tvbox.append(c)};
})();
