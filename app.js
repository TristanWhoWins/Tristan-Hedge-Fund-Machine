const $=s=>document.querySelector(s),cv=$("main canvas"),g=cv.getContext("2d");
let U,sym="PLTR",root="PLTR",tf=1,D,B=[],n=120,off=0,hov,drag,A,Z,fx,idr=false,line,bb,fib,ms,ws,G;
const ICON={line:"M3 17l5-6 4 3 8-9",bb:"M3 8q4-6 9 0t9 0M3 18q4-6 9 0t9 0",fib:"M3 5h18M3 10h18M3 14h18M3 19h18",ms:"M4 16L16 4l4 4L8 20zM9 11l2 2M12 8l2 2",fit:"M4 9V4h5M20 15v5h-5M5 5l5 5M19 19l-5-5",go:"M7 4l13 8-13 8z",theme:"M20 14A8 8 0 1110 4a7 7 0 0010 10z"};
for(const [k,d] of Object.entries(ICON))$("#"+k).insertAdjacentHTML("afterbegin",`<svg class="tb" viewBox="0 0 24 24"><path d="${d}"/></svg>`);
if(localStorage.theme==="light")document.body.classList.add("light");
const skin=()=>{document.body.classList.toggle("bp5-dark",!document.body.classList.contains("light"));document.querySelectorAll("button").forEach(x=>x.classList.add("bp5-button"));document.querySelectorAll("table").forEach(x=>x.classList.add("bp5-html-table","bp5-compact"))};
new MutationObserver(skin).observe(document.body,{childList:true,subtree:true});
let relPlot;
function relChart(rows){
  const box=$("#rel");if(relPlot){relPlot.destroy();relPlot=null}box.style.display=rows.length?"block":"none";if(!rows.length)return;
  const x=new Plottable.Scales.Category(),y=new Plottable.Scales.Linear();
  const bar=new Plottable.Plots.Bar().addDataset(new Plottable.Dataset(rows.map(([q,r])=>({s:q,v:r.rr*100})))).x(d=>nm(d.s),x).y(d=>d.v,y).attr("fill",d=>d.v>=0?"#2e9e6b":"#d1344f");
  relPlot=new Plottable.Components.Table([[null,null,new Plottable.Components.TitleLabel(`Selisih return 12 bar: ${nm(sym)} dikurangi pembanding (%)`)],[null,new Plottable.Axes.Numeric(y,"left"),bar],[null,null,new Plottable.Axes.Category(x,"bottom")]]);
  relPlot.renderTo(d3.select("#rel"));
  new Plottable.Interactions.Click().onClick(p=>{const e=bar.entitiesAt(p)[0];if(e)open_(e.datum.s)}).attachTo(bar);
}
new ResizeObserver(()=>relPlot&&relPlot.redraw()).observe($("#rel"));
const load=async s=>{const r=await fetch(`data/${s}.json`,{cache:"no-cache"});if(!r.ok)throw Error("Data "+s+" tidak tersedia");return r.json()};
const ic=s=>`<span class="ic"><b>${nm(s)[0]}</b><img src="icons/${s}.png" alt="" onerror="this.remove()" onload="this.previousSibling.remove()"></span>`;
const nm=s=>s.replace(/32196|-USD/g,""),store=k=>JSON.parse(localStorage[k]||"[]");
const conv=()=>idr&&D.cur==="USD"&&fx;
const money=v=>(conv()?"Rp":D.cur+" ")+(v*(conv()?fx:1)).toLocaleString("id-ID",{maximumFractionDigits:conv()?0:v<10?4:2});
const when=t=>new Date(t*1000).toLocaleString("id-ID",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",timeZoneName:"short"});
const pc=v=>(v>=0?"+":"")+(v*100).toFixed(2)+"%";
function resample(){const m=new Map();for(const x of D.bars){const k=Math.floor(x[0]/(tf*3600)),a=m.get(k);if(!a)m.set(k,[...x]);else{a[2]=Math.max(a[2],x[2]);a[3]=Math.min(a[3],x[3]);a[4]=x[4];a[5]+=x[5]}}B=[...m.values()]}
function draw(){
  const W=cv.clientWidth,H=cv.clientHeight,dpr=devicePixelRatio||1;cv.width=W*dpr;cv.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0);const css=v=>getComputedStyle(document.body).getPropertyValue(v),R=W-90;
  if(!B.length)return;
  const c=B.map(x=>x[4]),end=B.length-off,start=Math.max(0,end-n),step=R/(n+12),X=i=>(i-start+.5)*step;
  const e20=ema(c,20),e50=ema(c,50),e12=ema(c,12),e26=ema(c,26),mac=c.map((_,i)=>e12[i]-e26[i]),sg=ema(mac,9);
  const sd=c.map((_,i)=>{const w=c.slice(Math.max(0,i-19),i+1),m=mean(w);return [m,Math.sqrt(mean(w.map(v=>(v-m)**2)))]});
  const rsi=c.map((_,i)=>{let u=0,d=0;for(let j=Math.max(1,i-13);j<=i;j++){const q=c[j]-c[j-1];q>0?u+=q:d-=q}return 100*u/(u+d||1)});
  const vis=B.slice(start,end),zs=Z?[...Z.low,...Z.high]:[];
  const lo=Math.min(...vis.map(x=>x[3]),...zs),hi=Math.max(...vis.map(x=>x[2]),...zs),ph=H*.6;
  const scale=(a,b,top,h)=>v=>top+h-(v-a)/(b-a||1)*h,Y=scale(lo,hi,8,ph-16);
  const path=(v,col,y)=>{g.strokeStyle=col;g.beginPath();for(let i=start;i<end;i++)g.lineTo(X(i),y(v[i]));g.stroke()};
  const hline=(y,col,x=0)=>{g.strokeStyle=col;g.beginPath();g.moveTo(x,y);g.lineTo(R,y);g.stroke()};
  const text=(s,x,y,col=css("--m"))=>{g.fillStyle=col;g.fillText(s,x,y)};
  g.font="11px system-ui";
  for(let i=0;i<=5;i++){const v=lo+(hi-lo)*i/5;hline(Y(v),css("--l"));text(money(v),R+4,Y(v)+4)}
  const vm=Math.max(...vis.map(x=>x[5])),V=scale(0,vm,H*.6,H*.1),RS=scale(0,100,H*.72,H*.11);
  const mm=Math.max(...mac.slice(start,end).map(Math.abs)),M=scale(-mm,mm,H*.84,H*.12);
  for(let i=start;i<end;i++){const [t,o,h,l,cl,v]=B[i],x=X(i),col=cl>=o?"#2e9e6b":"#d1344f",w=Math.max(1,step*.65);
    g.fillStyle=g.strokeStyle=col;g.fillRect(x-w/2,V(v),w,V(0)-V(v));
    g.fillRect(x-w/2,Math.min(M(0),M(mac[i]-sg[i])),w,Math.abs(M(mac[i]-sg[i])-M(0)));
    if(!line){g.fillRect(x,Y(h),1,Y(l)-Y(h));g.fillRect(x-w/2,Y(Math.max(o,cl)),w,Math.max(1,Math.abs(Y(o)-Y(cl))))}}
  g.save();g.beginPath();g.rect(0,0,R,ph);g.clip();
  if(line)path(c,"#6fa8dc",Y);path(e20,"#d3a53f",Y);path(e50,"#8d7ae0",Y);
  if(bb)for(const k of [2,-2])path(sd.map(([m,s])=>m+k*s),"#5b7c99",Y);
  g.restore();
  if(fib){const h=Math.max(...vis.map(x=>x[2])),l=Math.min(...vis.map(x=>x[3]));for(const r of [.382,.5,.618]){const y=Y(h-(h-l)*r);hline(y,css("--m"));text("Fib "+r,4,y-3)}}
  if(Z&&!off)for(const [z,col] of [[Z.low,"#2e9e6b"],[Z.high,"#d1344f"]]){g.fillStyle=col+"55";g.fillRect(X(end-1),Y(z[1]),R-X(end-1),Math.max(2,Y(z[0])-Y(z[1])))}
  for(const v of [30,70])hline(RS(v),css("--l"));path(rsi,"#d3a53f",RS);path(mac,"#6fa8dc",M);path(sg,"#d3a53f",M);
  text("Volume",4,H*.6+10);text("RSI 14",4,H*.72+8);text("MACD 12 26 9",4,H*.84+8);
  for(let i=start;i<end;i+=Math.ceil(n/6))text(when(B[i][0]).slice(0,6),X(i),H-4);
  G={start,end,step,idx:x=>Math.max(start,Math.min(end-1,Math.floor(x/step)+start)),price:y=>lo+(ph-8-y)/(ph-16)*(hi-lo)};
  if(A){const b=A.b||hov;if(b){const x1=X(A.i),x2=X(G.idx(b.x)),y1=Y(A.p),p=A.b?A.b.p:G.price(b.y),y2=Y(p),i=A.b?A.b.i:G.idx(b.x),d=p/A.p-1;
    g.fillStyle=d>=0?"#2e9e6b33":"#d1344f33";g.fillRect(x1,y1,x2-x1,y2-y1);
    text(`${pc(d)} (${money(p-A.p)}), ${i-A.i} bar, ${((B[i][0]-B[A.i][0])/3600).toFixed(0)} jam`,Math.min(x1,x2)+4,Math.min(y1,y2)-6,css("--t"))}}
  if(hov&&hov.x<R){const i=G.idx(hov.x),q=B[i],x=X(i);g.setLineDash([4,4]);hline(hov.y,css("--m"));g.beginPath();g.strokeStyle=css("--m");g.moveTo(x,0);g.lineTo(x,H);g.stroke();g.setLineDash([]);
    g.fillStyle=css("--p");g.fillRect(4,2,Math.min(R-8,640),34);
    text(`${when(q[0])} | ${tf===24?"1d":tf+"h"}`,10,15,css("--g"));
    text(`O ${money(q[1])}  H ${money(q[2])}  L ${money(q[3])}  C ${money(q[4])}  ${pc(q[4]/q[1]-1)}  Vol ${q[5].toLocaleString("id-ID")}`,10,30,css("--t"));
    if(hov.y<ph){g.fillStyle=css("--g");g.fillRect(R,hov.y-8,90,16);text(money(G.price(hov.y)),R+4,hov.y+4,"#000")}}
}
const pos=e=>({x:e.offsetX,y:e.offsetY});
cv.onpointerdown=e=>{if(!G)return;const p=pos(e);if(ms||e.shiftKey){if(!A||A.b)A={i:G.idx(p.x),p:G.price(p.y)};else A.b={...p,i:G.idx(p.x),p:G.price(p.y)}}else{drag={x:p.x,off};cv.setPointerCapture(e.pointerId)}draw()};
cv.onpointermove=e=>{if(!G)return;hov=pos(e);if(drag)off=Math.round(Math.max(0,Math.min(B.length-20,drag.off+(hov.x-drag.x)/G.step)));draw()};
cv.onpointerup=()=>drag=null;cv.onpointerleave=()=>{hov=null;draw()};
cv.onwheel=e=>{e.preventDefault();n=Math.round(Math.max(30,Math.min(600,n*(e.deltaY>0?1.15:.87))));draw()};
cv.ondblclick=()=>cv.parentNode.requestFullscreen?.();
async function open_(s){
  relChart([]);sym=s;if(U[s])root=s;ws&&ws.close();Z=A=null;off=0;B=[];draw();$("#book").innerHTML=$("#news").innerHTML="";$("#out").textContent="Tekan Analyze.";
  $("#rail").innerHTML=Object.keys(U).map(k=>`<button data-s="${k}" class="${k===root?"on":""}">${ic(k)}${nm(k)}</button>`).join("");
  $("#peers").innerHTML=Object.entries(U[root]).map(([k,v])=>`<h4>${k}</h4>`+v.split(" ").map(x=>`<button data-s="${x}" class="${x===s?"on":""}">${ic(x)}${nm(x)}</button>`).join("")).join("");
  try{const d=await load(s);if(s!==sym)return;D=d}catch(e){$("#title").textContent=nm(s);$("#out").textContent=e.message;return}
  const PAIR={BTC:"btc",ETH:"eth",SOL:"sol",BNB:"bnb",XRP:"xrp",ADA:"ada",AVAX:"avax",TRX:"trx",DOGE:"doge",LTC:"ltc",BCH:"bch",ZEC:"zec",LINK:"link"}[nm(s)];
  if(PAIR&&s!=="BTC-USD"){ws=new WebSocket(`wss://data-stream.binance.vision/ws/${PAIR}usdt@depth20@100ms`);ws.onmessage=m=>book(JSON.parse(m.data))}
  if(s==="BTC-USD")try{let r=[];for(let i=0,end=Date.now();i<8;i++){const x=await(await fetch("https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1h&limit=1000&endTime="+end)).json();if(!x.length)break;r=x.concat(r);end=x[0][0]-1}D.bars=r.map(k=>[k[0]/1000,+k[1],+k[2],+k[3],+k[4],+k[5]]);D.updated=Date.now()/1000;
    ws=new WebSocket("wss://data-stream.binance.vision/ws/btcusdt@depth20@100ms");ws.onmessage=m=>book(JSON.parse(m.data))}catch(e){}
  if(s!==sym)return;resample();draw();
  if(sym==="BTC-USD"){const k=new WebSocket("wss://data-stream.binance.vision/ws/btcusdt@kline_1h"),book=ws;
    k.onmessage=m=>{if(sym!==s)return k.close();const c=JSON.parse(m.data).k,bar=[c.t/1000,+c.o,+c.h,+c.l,+c.c,+c.v],last=D.bars.at(-1);
      if(bar[0]===last[0])D.bars[D.bars.length-1]=bar;else if(bar[0]>last[0])D.bars.push(bar);D.updated=Date.now()/1000;resample();draw()};
    ws={close(){book&&book.close();k.close()}}}
  const age=(Date.now()/1000-D.updated)/60;
  $("#title").innerHTML=ic(s);$("#title").append(`${nm(s)} · ${D.name||s} · ${money(B.at(-1)[4])}`);
  $("#news").innerHTML=`<small>${extra(B)}</small><h4>Berita</h4>Data diambil ${when(D.updated)}${age>60?". <b>Data lama, jangan dipakai trading.</b>":""}`;
  for(const x of D.news){const a=document.createElement("a");a.href=x.u;a.target="_blank";a.textContent=(x.s>.15?"▲ ":x.s<-.15?"▼ ":"• ")+x.t;$("#news").append(a)}
}
function relative(a,b){const h=x=>new Map(x.map(q=>[Math.floor(q[0]/3600),q[4]])),m=h(b),v=[...h(a)].filter(([k])=>m.has(k)).map(([k,p])=>[p,m.get(k)]).slice(-300);
  if(v.length<50)return null;const r=v.slice(1).map((q,i)=>[q[0]/v[i][0]-1,q[1]/v[i][1]-1]),ma=mean(r.map(q=>q[0])),mb=mean(r.map(q=>q[1])),s=f=>mean(r.map(q=>f(q[0]-ma,q[1]-mb)));
  const corr=s((x,y)=>x*y)/Math.sqrt(s(x=>x*x)*s((x,y)=>y*y)),beta=s((x,y)=>x*y)/s((x,y)=>y*y),sp=[];
  for(let i=12;i<v.length;i++)sp.push(v[i][0]/v[i-12][0]-1-beta*(v[i][1]/v[i-12][1]-1));
  const mu=mean(sp),z=(sp.at(-1)-mu)/Math.sqrt(mean(sp.map(x=>(x-mu)**2)));
  return {rr:v.at(-1)[0]/v.at(-13)[0]-v.at(-1)[1]/v.at(-13)[1],corr,beta,z}}
function closed(){if(!D)return "Data belum ada.";const now=Date.now()/1000,age=now-D.updated,p=D.session;
  if(age>3*3600)return "Data lebih dari 3 jam. Analisis ditutup demi keamanan.";
  if(sym.endsWith("-USD"))return "";
  return p&&now>=p.start&&now<=p.end?"":"Bursa sedang tutup atau jadwalnya tidak diketahui. Analisis ditutup demi keamanan."}
// keep forecast bounds inside what this asset actually did over 12 bars (2.5th to 97.5th percentile)
function sane(p,b){const lo=[],hi=[];for(let i=Math.max(0,b.length-2000);i<b.length-12;i++){const n=b.slice(i+1,i+13);lo.push(Math.min(...n.map(k=>k[3]))/b[i][4]-1);hi.push(Math.max(...n.map(k=>k[2]))/b[i][4]-1)}
  const q=(a,x)=>a.sort((m,n)=>m-n)[Math.floor(x*(a.length-1))],c=b.at(-1)[4],cl=(v,a)=>Math.min(c*(1+q(a,.975)),Math.max(c*(1+q(a,.025)),v));
  return {...p,low:p.low.map(v=>cl(v,lo)),high:p.high.map(v=>cl(v,hi))}}
async function analyze(){
  if(!D)return;const why=closed();if(why){$("#out").textContent=why;return}const s=sym,b=D.bars.slice(0,-1),f=features(b),out=$("#out");
  if(b.length<300){out.textContent="Riwayat belum cukup untuk dianalisis.";return}
  out.textContent="Melatih model...";await new Promise(r=>setTimeout(r,30));
  const J=store("j"),K=journal(b,J.filter(j=>j.s===s),costs());
  const t=calibrate(b,f,K),p=sane(predict(b,f,b.length-1,t.width),b),m=learn(b,f,[]),score=D.news.length?mean(D.news.map(x=>x.s)):0,at=b.at(-1)[0];
  if(!J.some(j=>j.s===s&&j.t===at))localStorage.j=JSON.stringify([...J,{s,t:at,low:p.low,high:p.high}].slice(-500));
  const rows=[];
  if(U[s])await Promise.all(Object.values(U[s]).join(" ").split(" ").map(async q=>{try{const r=relative(b,(await load(q)).bars);if(r)rows.push([q,r])}catch(e){}}));
  if(s!==sym)return;Z=p;relChart(rows);draw();
  const pc0=v=>Math.round(v*100)+"%";
  out.innerHTML=`<h4>${s==="BTC-USD"||s.endsWith("-USD")?"12 jam ke depan":"12 jam perdagangan ke depan (bursa tutup tidak dihitung)"}</h4>Terendah <b>${p.low.map(money).join(" - ")}</b><br>Tertinggi <b>${p.high.map(money).join(" - ")}</b>
  <h4>Model teknikal</h4>Peluang naik ${pc0(m.up)}. Akurasi uji ${pc0(m.acc)}, tebakan polos ${pc0(m.base)}.${m.acc<=m.base?" <b>Model belum punya keunggulan, abaikan arahnya.</b>":""}<br>Skor Brier ${m.brier.toFixed(3)} (0,25 setara lempar koin).<br>Lebar zona terkalibrasi ${t.width.toFixed(2)} dari ${t.n} sampel. Zona tersentuh: bawah ${pc0(t.lo)}, atas ${pc0(t.hi)}.<br>Jurnal (${K.n} jatuh tempo): low di zona ${K.low}, high di zona ${K.high}, keduanya ${K.joint}, order terisi ${K.fill}, kena target ${K.tp}, kena stop ${K.stop}, PnL bersih rata-rata ${K.pnl.length?pct(mean(K.pnl)):"-"}.
  <h4>Sentimen berita</h4>${D.model&&D.news.length?(score>.15?"Positif":score<-.15?"Negatif":"Netral")+" · skor FinBERT "+score.toFixed(2)+" (−1 sampai 1) dari "+D.news.length+" judul. Mengukur nada berita, belum terbukti memprediksi harga.":"Belum tersedia"}
  ${rows.length?`<h4>Relatif terhadap pembanding</h4><table><tr><td>Aset</td><td>Selisih 12 bar</td><td>Korelasi</td><td>Beta</td><td>Z</td></tr>${rows.sort((a,b)=>b[1].z-a[1].z).map(([q,r])=>`<tr><td>${nm(q)}</td><td>${pc(r.rr)}</td><td>${r.corr.toFixed(2)}</td><td>${r.beta.toFixed(2)}</td><td>${r.z.toFixed(1)}</td></tr>`).join("")}</table>`:""}`;
  out.dataset.x=JSON.stringify(f.at(-1));
}
document.onclick=e=>{const t=e.target.closest("button");if(!t)return;const d=t.dataset,flip=v=>{t.classList.toggle("on",!v);return !v};
  if(d.s)return open_(d.s);if(d.fb){localStorage.fb=JSON.stringify([...store("fb"),{s:sym,x:JSON.parse($("#out").dataset.x),y:+d.fb}]);return analyze()}
  if(d.tf){tf=+d.tf;off=0;A=null;resample();if(tf<1&&!B.length)$("#out").textContent="Data menit (pre/post) belum tersedia untuk aset ini. Jalankan workflow versi terbaru."}else if(t.id==="go")return analyze();else if(t.id==="line")line=flip(line);else if(t.id==="bb")bb=flip(bb);else if(t.id==="fib")fib=flip(fib);else if(t.id==="ms"){ms=flip(ms);A=null}else if(t.id==="fit"){n=120;off=0;A=null}
  else if(t.id==="theme"){localStorage.theme=document.body.classList.toggle("light")?"light":"dark";skin()}else if(t.id==="cur"){if(!fx)return;idr=!idr;t.textContent=idr?"IDR":"USD"}draw()};
new ResizeObserver(draw).observe(cv);
(async()=>{U=await(await fetch("universe.json")).json();load("IDR=X").then(d=>fx=d.bars.at(-1)[4]).catch(()=>{});const q=new URLSearchParams(location.search).get('panel');if(q){document.body.classList.add('panel');root=Object.keys(U).find(k=>k===q||Object.values(U[k]).join(' ').split(' ').includes(q))||root}open_(q||sym)})();
function city(){const c=$("#city"),x=c.getContext("2d"),W=c.width=c.clientWidth,H=c.height=c.clientHeight;let seed=7;const r=()=>(seed=seed*48271%2147483647)/2147483647;
  for(let i=0;i<W;){const w=16+r()*34,h=H*(.25+r()*.65);x.fillStyle="#6b7f95";x.fillRect(i,H-h,w,h);if(r()>.6)x.fillRect(i+w/2,H-h-10,2,10);
    x.fillStyle="#d3a53f";for(let a=i+4;a<i+w-4;a+=7)for(let b=H-h+5;b<H-4;b+=8)if(r()>.72)x.fillRect(a,b,2,3);i+=w+2}}
addEventListener("resize",city);city();
skin();
let prevBook=new Map();
function extra(b){if(b.length<20)return "";const w=b.slice(-14),hi=Math.max(...w.map(k=>k[2])),lo=Math.min(...w.map(k=>k[3]));
  const atr=w.reduce((s,k,i)=>{const p=b[b.length-14+i-1][4];return s+Math.max(k[2]-k[3],Math.abs(k[2]-p),Math.abs(k[3]-p))},0)/14;
  return `Stochastic 14: ${(100*(b.at(-1)[4]-lo)/(hi-lo||1)).toFixed(0)} · ATR 14: ${money(atr)}`}
function book(o){const bid=o.bids.reduce((s,x)=>s+ +x[1],0),ask=o.asks.reduce((s,x)=>s+ +x[1],0),spread=o.asks[0][0]-o.bids[0][0];const max=Math.max(...[...o.asks,...o.bids].map(x=>+x[1])),next=new Map();
  const row=(a,side)=>a.map(([p,q])=>{const k=side+p,was=prevBook.get(k);next.set(k,+q);
    return `<tr class="${was===undefined||+q>was?"fg":+q<was?"fr":""}" style="color:${side==="a"?"#ff5570":"#35c481"};background:linear-gradient(to left,${side==="a"?"#ff557033":"#35c48133"} ${(q/max*100).toFixed(0)}%,transparent 0)"><td>${money(+p)}</td><td>${(+q).toFixed(4)}</td></tr>`}).join("");
  $("#book").innerHTML=`<h4>Order book</h4>Spread ${money(spread)} · imbalance bid ${(100*bid/(bid+ask)).toFixed(0)}%<table>${row([...o.asks].reverse(),"a")}${row(o.bids,"b")}</table>`;prevBook=next}
