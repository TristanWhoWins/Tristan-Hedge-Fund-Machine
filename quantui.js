const val=(id,d)=>{const v=parseFloat($(id).value);return v>=0?v:d};
const costs=()=>(val("#fee",.1)+val("#slip",.05))/100,pct=x=>(x*100).toFixed(2)+"%";
const tick=()=>new Promise(r=>setTimeout(r,30));
let eqPlot;
function equity(eq){
  if(eqPlot){eqPlot.destroy();eqPlot=null}if(eq.length<2)return;
  const x=new Plottable.Scales.Linear(),y=new Plottable.Scales.Linear();
  const l=new Plottable.Plots.Line().addDataset(new Plottable.Dataset([1,...eq].map((v,i)=>({i,v})))).x(d=>d.i,x).y(d=>d.v,y).attr("stroke","#d3a53f");
  eqPlot=new Plottable.Components.Table([[new Plottable.Axes.Numeric(y,"left"),l],[null,new Plottable.Axes.Numeric(x,"bottom")]]);eqPlot.renderTo(d3.select("#eq"));
}
const callout=(ok,t)=>`<div class="bp5-callout bp5-intent-${ok?"success":"danger"}">${t}</div>`;
const summary=s=>`${s.n} trade, menang ${pct(s.win)}, rata-rata ${pct(s.mean)} (CI 95% ${pct(s.ci[0])} s/d ${pct(s.ci[1])}), drawdown ${pct(s.dd)}`;
async function runQuant(){
  if(!D)return;const s=sym,out=$("#out"),cost=costs(),b=D.bars.slice(0,-1);
  if(b.length<600){out.textContent="Riwayat belum cukup.";return}
  out.innerHTML='<div class="bp5-spinner-head">Walk-forward 9 kombinasi parameter...</div>';await tick();
  const f=features(b),m=learnStrategy(b,f,cost,predict),p=predict(b,f,b.length-1,m.width),q=plan(p,m.sm),j=journal(b,store("j").filter(x=>x.s===s),cost);
  const fresh=(Date.now()/1000-b.at(-1)[0])/3600<3,ok=m.pass&&!j.blocked;
  const h=a=>new Map(a.map(k=>[Math.floor(k[0]/3600),k[4]])),pairs=[];
  const peers=U[s]?Object.values(U[s]).join(" ").split(" "):[];for(const c of peers)try{const o=h((await load(c)).bars.slice(0,-1)),v=[...h(b)].filter(([k])=>o.has(k)).map(([k,x])=>[x,o.get(k)]);if(v.length>350)pairs.push([c,pairStrategy(v,cost,peers.length)])}catch(e){}
  if(s!==sym)return;Z=p;draw();
  out.innerHTML=`${callout(ok,ok?"Lolos out-of-sample. Lanjut paper trading.":j.blocked?"DIBLOKIR: hasil nyata jurnal rata-rata rugi.":"TIDAK LOLOS: jangan pasang order.")}
  <h4>Parameter terpilih dari 50% data awal</h4>Lebar zona ${m.width}, jarak stop ${m.sm}. Positif di data validasi: ${m.robust} dari 9 kombinasi.<br>Validasi (25%): ${summary(m.val)}
  <h4>Uji akhir (25% terakhir)</h4>${summary(m.test)}<div id="eq" style="height:160px"></div>
  ${ok&&fresh?`Limit beli <b>${money(q.entry)}</b><br>Target <b>${money(q.tp)}</b><br>Stop <b>${money(q.stop)}</b><br>Unit <b>${size(val("#cap",1000),val("#risk",1)/100,q,cost).toFixed(4)}</b> (modal dalam ${D.cur})`:ok?"Data lebih dari 3 jam, order disembunyikan.":"Syarat: validasi minimal 30 trade dengan batas bawah CI di atas 0, uji akhir minimal 20 trade dan positif, 6 dari 9 kombinasi positif."}
  ${pairs.length?`<h4>Pair trading dengan uji kointegrasi</h4><table><tr><td>Lawan</td><td>Trade</td><td>Rata-rata</td><td>Lolos</td></tr>${pairs.map(([c,x])=>`<tr><td>${nm(c)}</td><td>${x.n}</td><td>${x.n?pct(x.mean):"-"}</td><td>${x.pass?"ya":"tidak"}</td></tr>`).join("")}</table>`:""}`;
  equity(m.test.eq);
}
async function scan(){
  const out=$("#out"),list=[...new Set([root,...Object.values(U[root]).join(" ").split(" ")])],rows=[];
  for(const s of list){out.textContent=`Memindai ${nm(s)}...`;await tick();
    try{const b=(await load(s)).bars.slice(0,-1);if(b.length>=600)rows.push([s,learnStrategy(b,features(b),costs(),predict)])}catch(e){}}
  out.innerHTML=`<h4>Peringkat out-of-sample grup ${nm(root)}</h4><table><tr><td>Aset</td><td>Trade</td><td>Rata-rata</td><td>Lolos</td></tr>${rows.sort((a,c)=>c[1].test.ci[0]-a[1].test.ci[0]).map(([s,m])=>`<tr><td><button data-s="${s}">${nm(s)}</button></td><td>${m.test.n}</td><td>${pct(m.test.mean)}</td><td>${m.pass?"ya":"tidak"}</td></tr>`).join("")}</table>`;
}
async function core(){
  const out=$("#out");out.textContent="Memeriksa 5 aset utama...";const rows=[];
  for(const s of Object.keys(U)){await tick();try{const d=await load(s),b=d.bars.slice(0,-1),age=(Date.now()/1000-d.updated)/3600,m=b.length>=600?learnStrategy(b,features(b),costs(),predict):null;
    rows.push([s,age<3?"segar":"basi",b.length,m?(m.pass?"LOLOS":"tidak"):"data kurang"])}catch(e){rows.push([s,"gagal",0,"-"])}}
  out.innerHTML=`<h4>Ringkasan harian</h4><table><tr><td>Aset</td><td>Data</td><td>Candle</td><td>Strategi</td></tr>${rows.map(([s,a,n,v])=>`<tr><td><button data-s="${s}">${nm(s)}</button></td><td>${a}</td><td>${n}</td><td>${v}</td></tr>`).join("")}</table>`;
}
function backup(){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify({j:store("j"),fb:store("fb"),h:store("h")})]));a.download="jurnal-thfm.json";a.click()}
function restore(file){file.text().then(t=>{const o=JSON.parse(t);for(const k of ["j","fb","h"])if(Array.isArray(o[k]))localStorage[k]=JSON.stringify([...new Map([...store(k),...o[k]].map(x=>[JSON.stringify([x.s,x.t,x.x,x.y,x.day]),x])).values()]);$("#out").textContent="Jurnal dipulihkan."}).catch(()=>$("#out").textContent="File jurnal tidak valid.")}
$("#cr").onclick=core;$("#bk").onclick=backup;$("#rs").onchange=e=>e.target.files[0]&&restore(e.target.files[0]);
$("#qt").onclick=runQuant;$("#sc").onclick=scan;
async function papers(){
  let r,src="data terbaru";
  try{r=await load("papers")}catch(e){try{r=await(await fetch("research/btc_papers.json")).json();src="BTC Bitstamp, arsip sampai 26 Des 2026"}catch(x){return ""}}
  return `<h4>Model berbasis jurnal, harian (${src})</h4>`+Object.entries(r).map(([s,d])=>d.error?`<h4>${nm(s)}</h4>${d.error}`:`<h4>${nm(s)} ${d.start} s/d ${d.end}</h4>Rentang 80% untuk penutupan hari berikutnya: <b>${d.low.toFixed(2)} - ${d.high.toFixed(2)}</b> (cakupan historis ${pct(d.coverage80)}).<table><tr><td>Strategi</td><td>Return/thn</td><td>Sharpe</td><td>Max DD</td><td>18 bln/thn</td><td>Posisi</td></tr>${Object.entries(d.strategies).map(([k,v])=>`<tr><td>${k}</td><td>${pct(v.cagr)}</td><td>${v.sharpe.toFixed(2)}</td><td>${pct(v.maxdd)}</td><td>${pct(v.recent.cagr)}</td><td>${Math.round(v.today*100)}%</td></tr>`).join("")}</table>`).join("")+"<small>Posisi adalah porsi modal menurut aturan, bukan saran beli. Hasil lampau bukan jaminan.</small>";
}
async function mlTable(){
  try{const r=await(await fetch("research/ml_report.json")).json();
    return `<h4>Evaluasi riset ML 5 hari (walk-forward, bukan sinyal live)</h4><table><tr><td>Aset</td><td>Akurasi</td><td>Baseline</td><td>AUC</td><td>Return/thn model / tahan</td></tr>${Object.entries(r).map(([k,d])=>d.error?`<tr><td>${k}</td><td colspan="4">${d.error}</td></tr>`:`<tr><td>${k}</td><td>${pct(d.accuracy)}</td><td>${pct(d.baseline)}</td><td>${d.auc.toFixed(3)}</td><td>${pct(d.model.cagr)} / ${pct(d.hold.cagr)}</td></tr>`).join("")}</table><small>AUC 0,5 setara tebakan acak.</small>`}catch(e){return ""}
}
async function report(){
  const out=$("#out");let r,src="data terbaru";
  try{r=await load("report")}catch(e){try{r=await(await fetch("research/btc_report.json")).json();src="BTC Bitstamp, arsip"}catch(x){out.textContent="Laporan belum tersedia.";return}}
  out.innerHTML=(await mlTable())+(await papers())+`<h4>Walk-forward (${src}), biaya 0,15% per sisi</h4>`+Object.entries(r).map(([s,d])=>d.error?`<h4>${nm(s)}</h4>${d.error}`:`<h4>${nm(s)} ${d.start} s/d ${d.end}</h4><table><tr><td>Strategi</td><td>Trade</td><td>Net</td><td>Sharpe</td><td>Max DD</td></tr>${Object.entries(d.strategies).map(([k,v])=>`<tr><td>${k}</td><td>${v.trades}</td><td>${pct(v.net)}</td><td>${v.sharpe.toFixed(2)}</td><td>${pct(v.maxdd)}</td></tr>`).join("")}</table>Akurasi ${pct(d.model.accuracy)}, baseline ${pct(d.model.baseline)}.`).join("");
}
$("#rp").onclick=report;
