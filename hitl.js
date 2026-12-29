// The model proposes, the person decides, the next daily close scores both.
const annual=s=>s.endsWith("-USD")?365:252;
async function review(){
  if(!D)return;const why=closed();if(why){$("#out").textContent=why;return}const out=$("#out"),today=Math.floor(Date.now()/86400000)*86400,d=daily(D.bars).filter(x=>x[0]<today),p=volModel(d);
  if(!p){out.textContent="Riwayat harian belum cukup untuk usulan.";return}
  const s=sym,size=Math.min(1,.2/(p.sigma*Math.sqrt(annual(s)))),log=store("h"),pc=x=>(x*100).toFixed(1)+"%";
  let n=0,inside=0,model=0,human=0;
  for(const e of log.filter(x=>x.s===s)){const nx=s===sym&&d.find(k=>k[0]>e.day);if(!nx)continue;const r=nx[4]/e.close-1;n++;inside+=nx[4]>=e.low&&nx[4]<=e.high;model+=e.model*r;human+=e.human*r}
  const stale=today-p.day>5*86400;
  out.innerHTML=`<h4>Usulan untuk ${nm(s)}</h4>Data sampai ${new Date(p.day*1000).toLocaleDateString("id-ID")}${stale?" <b>(basi, jangan diputuskan)</b>":""}<br>Rentang penutupan berikutnya (80%): <b>${money(p.low)} - ${money(p.high)}</b><br>Volatilitas harian: ${pc(p.sigma)}<br>Porsi maksimum (target risiko 20%/thn): <b>${pc(size)}</b>
  <br><small>Uji ${p.n} hari: cakupan ${pc(p.coverage)}; galat volatilitas ${pc(Math.abs(p.skill))} ${p.skill>0?"lebih kecil":"lebih besar"} dari EWMA. Arah harga tidak diprediksi.${p.n<250||p.coverage<.75?" <b>Peringatan: uji untuk aset ini belum andal.</b>":""}</small>
  <h4>Keputusan Anda</h4>Porsi % <input id="hs" type="number" min="0" max="100" value="${(size*100).toFixed(0)}" style="width:70px"> Alasan <input id="hr" style="width:100%">
  <button id="ok">Catat keputusan</button> <button id="no">Tolak (0%)</button>
  <h4>Papan skor</h4>${n?`${n} keputusan dinilai. Dalam rentang ${inside}. Hasil usulan model ${pc(model)}, hasil keputusan Anda ${pc(human)}.`:"Belum ada keputusan yang bisa dinilai."}`;
  const save=h=>{if(stale)return;const why=$("#hr").value.trim();
    if(Math.abs(h-size)>.05&&!why){$("#hr").placeholder="Wajib isi alasan kalau berbeda dari usulan";return}
    localStorage.h=JSON.stringify([...log.filter(x=>!(x.s===s&&x.day===p.day)),{s,day:p.day,close:p.close,low:p.low,high:p.high,model:size,human:h,why}]);review()};
  $("#ok").onclick=()=>save(Math.min(100,Math.max(0,+$("#hs").value||0))/100);$("#no").onclick=()=>save(0);
}
$("#hb").onclick=review;
