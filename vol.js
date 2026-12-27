// HAR on log range variance (Corsi 2009; Garman & Klass 1980), split-conformal 80% range. Past data only.
function daily(bars){const m=new Map();for(const [t,o,h,l,c] of bars){const k=Math.floor(t/86400),a=m.get(k);if(!a)m.set(k,[k*86400,o,h,l,c]);else{a[2]=Math.max(a[2],h);a[3]=Math.min(a[3],l);a[4]=c}}return [...m.values()]}
function solve(A,y){const n=y.length;for(let i=0;i<n;i++){for(let r=i+1;r<n;r++){const f=A[r][i]/A[i][i];for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];y[r]-=f*y[i]}}const x=Array(n);for(let i=n-1;i>=0;i--){let s=y[i];for(let c=i+1;c<n;c++)s-=A[i][c]*x[c];x[i]=s/A[i][i]}return x}
// variant: ewma | har | lev (HAR + downside term, Corsi & Reno 2012) | combo (lev and EWMA, Bates & Granger 1969)
// adaptive: conformal level follows recent misses (Gibbs & Candes 2021)
function volModel(d,variant="combo",adaptive=true,trace){
  const av=a=>a.reduce((s,x)=>s+x,0)/a.length;
  const rv=d.map(([,o,h,l,c],i)=>Math.max(1e-8,.5*Math.log(h/l)**2-.386*Math.log(c/o)**2+(i?Math.log(o/d[i-1][4])**2:0)));
  const X=rv.map((v,i)=>i<21?null:[1,Math.log(v),Math.log(av(rv.slice(i-4,i+1))),Math.log(av(rv.slice(i-21,i+1))),...(variant==="har"?[]:[Math.min(0,d[i][4]/d[i-1][4]-1)/Math.sqrt(av(rv.slice(i-21,i+1)))])]);
  const K=variant==="har"?4:5;let level=.8,beta,smear,ew=rv[0],ql=0,qlE=0,n=0,hit=0,m=0;const z=[];let fc,q;
  for(let i=1;i<d.length;i++){
    ew=.94*ew+.06*rv[i];
    if(i<60)continue;
    if(!beta||i%21===0){const A=Array.from({length:K},()=>Array(K).fill(0)),b=Array(K).fill(0),ids=[];for(let j=Math.max(21,i-1000);j<i;j++)ids.push(j);
      for(const j of ids){const y=Math.log(rv[j+1]);X[j].forEach((u,r)=>{b[r]+=u*y;X[j].forEach((v,c)=>A[r][c]+=u*v)})}
      for(let r=1;r<K;r++)A[r][r]+=.1;beta=solve(A,b);smear=av(ids.map(j=>Math.exp(Math.log(rv[j+1])-X[j].reduce((s,v,k)=>s+v*beta[k],0))))}
    const reg=smear*Math.exp(X[i].reduce((s,v,k)=>s+v*beta[k],0));
    fc=variant==="ewma"?ew:variant==="combo"?Math.sqrt(reg*ew):reg;
    const last=z.slice(-500).sort((a,b)=>a-b);q=last.length>=40?last[Math.floor((adaptive?level:.8)*(last.length-1))]:null;
    if(i+1<d.length){const r=Math.abs(d[i+1][4]/d[i][4]-1),t=rv[i+1];
      ql+=t/fc-Math.log(t/fc)-1;qlE+=t/ew-Math.log(t/ew)-1;n++;
      if(q){const h=q*Math.sqrt(fc),ok=r<=h;m++;hit+=ok;level=Math.min(.98,Math.max(.6,level+.01*(.8-ok)));
        trace&&trace.push({day:d[i+1][0],ql:t/fc-Math.log(t/fc)-1,ae:Math.abs(Math.sqrt(t)-Math.sqrt(fc)),se:(Math.sqrt(t)-Math.sqrt(fc))**2,ok,is:2*h+10*Math.max(0,r-h)})}z.push(r/Math.sqrt(fc))}
  }
  if(!q)return null;
  const c=d.at(-1)[4],half=q*Math.sqrt(fc);
  return {day:d.at(-1)[0],close:c,low:c*(1-half),high:c*(1+half),sigma:Math.sqrt(fc),coverage:hit/m,n,skill:1-ql/qlE};
}
if(typeof module!=="undefined")module.exports={daily,volModel};
