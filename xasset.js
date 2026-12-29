// Walk-forward logistic regression: after today's close, will TARGET fall on the next day? Uses past data only.
// Features: source and target returns (volatility-scaled), source down-shock, rolling correlation, volatility ratio.
function crossModel(src,tgt){
  const ret=d=>new Map(d.slice(1).map((k,i)=>[k[0],Math.log(k[4]/d[i][4])])),A=ret(src),B=ret(tgt),days=[...A.keys()].filter(t=>B.has(t));
  if(days.length<400)return null;
  const a=days.map(t=>A.get(t)),b=days.map(t=>B.get(t)),av=v=>v.reduce((s,x)=>s+x,0)/v.length,sd=v=>Math.sqrt(av(v.map(x=>x*x)))||1e-9;
  const X=days.map((_,i)=>{if(i<60)return null;const wa=a.slice(i-59,i+1),wb=b.slice(i-59,i+1),sa=sd(wa),sb=sd(wb),c=av(wa.map((x,j)=>x*wb[j]))/(sa*sb);
    return [1,a[i]/sa,b[i]/sb,Math.min(0,a[i]/sa+1),c,c*a[i]/sa,sd(wa.slice(-5))/sa]});
  const sig=z=>1/(1+Math.exp(-z)),dot=(w,x)=>w.reduce((s,v,j)=>s+v*x[j],0);
  const fit=end=>{const w=Array(7).fill(0),lo=Math.max(60,end-750);
    for(let e=0;e<150;e++){const g=Array(7).fill(0);for(let i=lo;i<end;i++){const d=sig(dot(w,X[i]))-(b[i+1]<0);for(let j=0;j<7;j++)g[j]+=d*X[i][j]}
      for(let j=0;j<7;j++)w[j]-=.3*(g[j]/(end-lo)+(j?.02*w[j]:0))}return w};
  let w,brier=0,base=0,up=0,cnt=0;const ps=[],ys=[];
  for(let i=60;i<days.length-1;i++){const y=+(b[i+1]<0);
    if(i>=310){if(!w||i%63===0)w=fit(i);const p=sig(dot(w,X[i])),q=up/cnt;brier+=(p-y)**2;base+=(q-y)**2;ps.push(p);ys.push(y)}
    up+=y;cnt++}
  const order=ps.map((p,i)=>[p,ys[i]]).sort((x,y)=>x[0]-y[0]);let rank=0,pos=0;order.forEach(([,y],i)=>{if(y){rank+=i+1;pos++}});
  const n=ps.length,auc=(rank-pos*(pos+1)/2)/(pos*(n-pos)),skill=1-brier/base;
  const now=sig(dot(fit(days.length-1),X.at(-1)));
  const beta=av(a.slice(-250).map((x,i)=>x*b.slice(-250)[i]))/sd(a.slice(-250))**2;
  return {day:days.at(-1),pDown:now,auc,skill,n,beta,move:Math.exp(a.at(-1))-1,
    level:n>=500&&auc>=.53&&skill>0?"teruji lemah":"tidak ada sinyal"};
}
if(typeof module!=="undefined")module.exports={crossModel};

// Same-day co-movement, validated out of sample: beta is estimated on the previous 250 days only.
function comove(src,tgt){
  const ret=d=>new Map(d.slice(1).map((k,i)=>[k[0],k[4]/d[i][4]-1])),A=ret(src),B=ret(tgt),days=[...A.keys()].filter(t=>B.has(t));
  if(days.length<500)return null;
  const a=days.map(t=>A.get(t)),b=days.map(t=>B.get(t)),av=v=>v.reduce((s,x)=>s+x,0)/v.length;
  const fit=(x,y)=>{const mx=av(x),my=av(y),cxy=av(x.map((q,i)=>(q-mx)*(y[i]-my))),vx=av(x.map(q=>(q-mx)**2)),vy=av(y.map(q=>(q-my)**2));return {beta:cxy/vx,corr:cxy/Math.sqrt(vx*vy),mx,my,sx:Math.sqrt(vx)}};
  let sse=0,sse0=0,hit=0,m=0,down=0;
  for(let i=250;i<days.length;i++){const f=fit(a.slice(i-250,i),b.slice(i-250,i)),p=f.my+f.beta*(a[i]-f.mx);sse+=(b[i]-p)**2;sse0+=(b[i]-f.my)**2;
    if(a[i]<-f.sx){m++;down+=b[i]<0;hit+=(b[i]<0)===(p<0)}}
  const last=fit(a.slice(-250),b.slice(-250)),recent=fit(a.slice(-60),b.slice(-60)),skill=1-sse/sse0;
  return {day:days.at(-1),n:days.length-250,beta:last.beta,corr:last.corr,corr60:recent.corr,skill,hit:hit/m,downRate:down/m,shocks:m,move:a.at(-1),
    valid:skill>.1&&m>=30&&hit/m>=.65};
}
if(typeof module!=="undefined")module.exports.comove=comove;
