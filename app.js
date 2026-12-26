const PEERS={PLTR:["SNOW","AI"],SPCX:["RKLB","ASTS"],LMT:["RTX","NOC"],NVDA:["AMD","INTC"],"BTC-USD":["ETH-USD","GC=F"]};
const $=s=>document.querySelector(s);
let sym="PLTR",tf=1,line=false,idr=false,fx=0,D,plot,sub,ws,Z=null,bb=true,fib=false;
const load=s=>fetch(`data/${s}.json`,{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Data "+s+" belum ada. Jalankan workflow.");return r.json()});
const money=v=>idr?"Rp"+Math.round(v*fx).toLocaleString("id-ID"):"$"+v.toFixed(2);
const btn=s=>`<button class="bp5-button ${s===sym?"bp5-active":""}" data-s="${s}"><b>${s==="BTC-USD"?"₿":s[0]}</b>&nbsp;${s}</button>`;
function resample(b){const m=new Map();for(const x of b){const k=Math.floor(x[0]/(tf*3600)),a=m.get(k);
  if(!a)m.set(k,[...x]);else{a[2]=Math.max(a[2],x[2]);a[3]=Math.min(a[3],x[3]);a[4]=x[4];a[5]+=x[5]}}return [...m.values()]}
const wide=sc=>{const a=new Plottable.Axes.Numeric(sc,"left");a.requestedSpace=()=>({minWidth:90,minHeight:0});return a};
function draw(){
  if(plot)plot.destroy();if(sub)sub.destroy();
  const b=resample(D.bars),c=b.map(x=>x[4]),d=b.map((x,i)=>({i,o:x[1],h:x[2],l:x[3],c:x[4]*(idr?fx:1),r:x}));
  const k=idr?fx:1,x=new Plottable.Scales.Linear(),y=new Plottable.Scales.Linear();
  x.domain([Math.max(0,d.length-120),d.length+12]);
  const col=q=>q.r[4]>=q.r[1]?"#2e9e6b":"#c8102e";
  const ln=(vals,color)=>new Plottable.Plots.Line().addDataset(new Plottable.Dataset(vals.map((v,i)=>({i,v:v*k})))).x(q=>q.i,x).y(q=>q.v,y).attr("stroke",color);
  const seg=(a,z,w)=>new Plottable.Plots.Segment().addDataset(new Plottable.Dataset(d)).x(q=>q.i,x).x2(q=>q.i).y(q=>q.r[a]*k,y).y2(q=>q.r[z]*k).attr("stroke",col).attr("stroke-width",w);
  const layers=line?[ln(c,"#8aa4c8")]:[seg(3,2,1),seg(1,4,4)];
  layers.push(ln(ema(c,20),"#d4a017"),ln(ema(c,50),"#7b68c8"));
  const flat=(v,color,from)=>new Plottable.Plots.Line().addDataset(new Plottable.Dataset([from,d.length+12].map(i=>({i,v:v*k})))).x(q=>q.i,x).y(q=>q.v,y).attr("stroke",color);
  if(bb)for(const s of [2,-2])layers.push(ln(c.map((_,i)=>{const w=c.slice(Math.max(0,i-19),i+1),m=mean(w);return m+s*Math.sqrt(mean(w.map(v=>(v-m)**2)))}),"#5b7c99"));
  if(fib){const v=b.slice(-120),hi=Math.max(...v.map(q=>q[2])),lo=Math.min(...v.map(q=>q[3]));for(const r of [.382,.5,.618])layers.push(flat(hi-(hi-lo)*r,"#888",Math.max(0,d.length-120)))}
  if(Z){for(const v of Z.low)layers.push(flat(v,"#2e9e6b",d.length-1));for(const v of Z.high)layers.push(flat(v,"#c8102e",d.length-1))}
  const group=new Plottable.Components.Group(layers);
  plot=new Plottable.Components.Table([[wide(y).formatter(v=>v.toLocaleString("id-ID",{maximumFractionDigits:2})),group],[null,new Plottable.Axes.Numeric(x,"bottom").formatter(i=>b[i]?new Date(b[i][0]*1000).toLocaleDateString("id-ID",{day:"2-digit",month:"short"}):"")]]);
  const fit=()=>{const [a,z]=x.domain(),v=b.slice(Math.max(0,a|0),Math.ceil(z));if(v.length){const all=[...v.map(q=>q[3]),...v.map(q=>q[2]),...(Z?[...Z.low,...Z.high]:[])];y.domain([Math.min(...all)*k*.998,Math.max(...all)*k*1.002])}};
  const rsi=c.map((_,i)=>{let u=0,n=0;for(let j=Math.max(1,i-13);j<=i;j++){const g=c[j]-c[j-1];g>0?u+=g:n-=g}return 100*u/(u+n||1)});
  const ry=new Plottable.Scales.Linear().domain([0,100]),rl=(v,col)=>new Plottable.Plots.Line().addDataset(new Plottable.Dataset(v.map((v,i)=>({i,v})))).x(q=>q.i,x).y(q=>q.v,ry).attr("stroke",col);
  const e12=ema(c,12),e26=ema(c,26),macd=c.map((_,i)=>e12[i]-e26[i]),sig=ema(macd,9);
  const pane=(sc,plots)=>[wide(sc).formatter(Plottable.Formatters.siSuffix(3)),new Plottable.Components.Group(plots)];
  const lin=(v,col,sc)=>new Plottable.Plots.Line().addDataset(new Plottable.Dataset(v.map((v,i)=>({i,v})))).x(q=>q.i,x).y(q=>q.v,sc).attr("stroke",col);
  const bars=(v,col,sc)=>new Plottable.Plots.Segment().addDataset(new Plottable.Dataset(v.map((v,i)=>({i,v})))).x(q=>q.i,x).x2(q=>q.i).y(()=>0,sc).y2(q=>q.v).attr("stroke",col).attr("stroke-width",3);
  const my=new Plottable.Scales.Linear(),vy=new Plottable.Scales.Linear();
  sub=new Plottable.Components.Table([pane(ry,[rl(rsi,"#d4a017"),rl(c.map(()=>70),"#777"),rl(c.map(()=>30),"#777")]),
    pane(my,[bars(macd.map((v,i)=>v-sig[i]),q=>q.v>=0?"#2e9e6b":"#c8102e",my),lin(macd,"#5b9bd5",my),lin(sig,"#d4a017",my)]),
    pane(vy,[bars(b.map(q=>q[5]),"#7a8694",vy)])]).rowPadding(12);
  x.onUpdate(fit);fit();plot.renderTo(d3.select("#chart div"));sub.renderTo(d3.select("#rsi div"));new Plottable.Interactions.PanZoom(x,null).attachTo(group);
}
async function show(s){
  sym=s;Z=null;ws&&ws.close();$("#book").textContent="Order book hanya tersedia untuk BTC.";$("#out").textContent="Tekan Analyze.";
  const root=Object.keys(PEERS).find(k=>k===s||PEERS[k].includes(s));
  $("#assets").innerHTML=Object.keys(PEERS).map(btn).join("");
  $("#peers").innerHTML="<h4>Pembanding</h4>"+[root,...PEERS[root]].map(btn).join("");
  try{const data=await load(s);if(s!==sym)return;D=data}catch(e){$("#out").textContent=e.message;return}
  if(s==="BTC-USD")await live();
  if(s!==sym)return;
  draw();
  $("#news").innerHTML=`<h4>Berita</h4><small>Data: ${new Date(D.updated*1000).toLocaleString("id-ID")}</small>`;
  for(const n of D.news){const a=document.createElement("a");a.href=n.u;a.target="_blank";a.style.display="block";a.textContent=(n.s>0?"▲ ":n.s<0?"▼ ":"• ")+n.t;$("#news").append(a)}
}
async function live(){
  try{const r=await fetch("https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=1000");
    D={...D,updated:Date.now()/1000,bars:(await r.json()).map(k=>[k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5]])}}catch(e){}
  if(sym!=="BTC-USD")return;
  ws=new WebSocket("wss://data-stream.binance.vision/ws/btcusdt@depth10@1000ms");
  ws.onmessage=m=>{const o=JSON.parse(m.data),rows=(a,c)=>a.map(([p,q])=>`<tr style="color:${c}"><td>${money(+p)}</td><td>${(+q).toFixed(4)}</td></tr>`).join("");
    $("#book").innerHTML=`<h4>Order book</h4><table>${rows([...o.asks].reverse(),"#c8102e")}${rows(o.bids,"#2e9e6b")}</table>`};
}
async function analyze(){
  const s=sym,b=D.bars.slice(0,-1),f=features(b),key="w_"+s,w=+localStorage[key]||1,p=predict(b,f,b.length-1,w);
  if(!p){$("#out").textContent="Riwayat data belum cukup.";return}
  const t=backtest(b,f,w),sent=D.news.reduce((a,n)=>a+Math.sign(n.s),0),pct=v=>Math.round(v*100)+"%";
  const ret=a=>new Map(a.slice(1).map((x,i)=>[Math.floor(x[0]/3600),x[4]/a[i][4]-1]));
  const me=ret(b),corr=[];
  for(const q of Object.keys(PEERS).includes(s)?PEERS[s]:[]){try{const o=ret((await load(q)).bars),v=[...me].filter(([k])=>o.has(k)).slice(-200).map(([k,a])=>[a,o.get(k)]);
    const ma=v.reduce((a,z)=>a+z[0],0)/v.length,mb=v.reduce((a,z)=>a+z[1],0)/v.length,sum=g=>v.reduce((a,z)=>a+g(z[0]-ma,z[1]-mb),0);
    corr.push(`${q}: ${(sum((a,c)=>a*c)/Math.sqrt(sum(a=>a*a)*sum((a,c)=>c*c))).toFixed(2)}`)}catch(e){}}
  if(s!==sym)return;
  Z=p;draw();
  $("#out").innerHTML=`<h3>12 bar ke depan</h3><p>Rentang terendah: <b>${p.low.map(money).join(" - ")}</b><br>Rentang tertinggi: <b>${p.high.map(money).join(" - ")}</b></p>
  <p>Teknikal: ${pct(p.up)} kasus serupa berakhir naik.<br>Sentimen berita (terpisah): ${D.news.length?(sent>0?"positif":sent<0?"negatif":"netral")+" ("+sent+")":"tidak ada data"}.</p>
  <p>Uji walk-forward, ${t.n} sampel: zona bawah kena ${pct(t.lo)}, atas ${pct(t.hi)}, keduanya ${pct(t.both)}.</p>
  ${corr.length?`<p>Korelasi return (negatif = berlawanan): ${corr.join(", ")}</p>`:""}
  <button class="bp5-button" data-fb="1">Prediksi berhasil</button> <button class="bp5-button" data-fb="0">Gagal</button>`;
}
document.onclick=e=>{const t=e.target.closest("button");if(!t)return;const q=t.dataset;
  if(q.s)show(q.s);else if(q.tf){tf=+q.tf;draw()}else if(t.id==="bb"){bb=!bb;draw()}else if(t.id==="fib"){fib=!fib;draw()}else if(t.id==="type"){line=!line;draw()}else if(t.id==="go")analyze();
  else if(t.id==="theme")document.body.classList.toggle("bp5-dark");
  else if(t.id==="cur"){if(!fx)return alert("Kurs belum tersedia");idr=!idr;t.textContent=idr?"IDR":"USD";draw();$("#out").textContent="Tekan Analyze."}
  else if(q.fb){const k="w_"+sym,w=+localStorage[k]||1;localStorage[k]=Math.min(2,Math.max(.5,w*(+q.fb?.95:1.1)));t.parentNode.querySelectorAll("[data-fb]").forEach(x=>x.disabled=true)}};
new ResizeObserver(()=>plot&&plot.redraw()).observe($("#chart"));
load("IDR=X").then(d=>fx=d.bars.at(-1)[4]).catch(()=>{});show(sym);
document.ondblclick=e=>{const s=e.target.closest("section");if(s)s.classList.toggle("max")};
