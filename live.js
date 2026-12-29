// Headlines from the "live" branch, re-read every minute. Recent news weighs more (half-life 12 h).
(()=>{
const own=location.hostname.endsWith(".github.io"),repo=own?location.hostname.split(".")[0]+"/"+location.pathname.split("/")[1]:"";
const el=document.createElement("div");el.id="live";$("#news").before(el);let last=null,shown="";
async function poll(){if(!own){return}try{last=await(await fetch(`https://raw.githubusercontent.com/${repo}/live/news.json?t=${Math.floor(Date.now()/6e4)}`)).json()}catch(e){}render()}
function render(){shown=sym;const v=last?.news?.[sym];$("#news").style.display=v?"none":"";if(!v){el.textContent="";return}
  const now=Date.now()/1000,w=v.map(n=>.5**(Math.max(0,now-n.at)/43200)),total=w.reduce((a,b)=>a+b,0),sc=v.reduce((a,n,i)=>a+n.s*w[i],0)/total,age=Math.round((now-last.updated)/60);
  el.innerHTML=`<h4>Sentimen live (FinBERT): ${total?sc.toFixed(2):"-"}</h4><small>Diperbarui ${age} menit lalu${age>45?" <b>(tertunda)</b>":""}, ${v.length} judul</small>`;
  for(const n of v){const a=document.createElement("a");a.href=n.u;a.target="_blank";a.textContent=`${n.s>.15?"▲":n.s<-.15?"▼":"•"} ${n.t} (${Math.round((now-n.at)/3600)} jam lalu)`;el.append(a)}}
poll();setInterval(poll,6e4);setInterval(()=>{if(sym!==shown)render()},1000);
})();
