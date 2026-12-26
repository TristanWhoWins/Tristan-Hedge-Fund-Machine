const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
function ema(a,n){let k=2/(n+1),p=a[0];return a.map(v=>p=v*k+p*(1-k))}
function features(b){
  const c=b.map(x=>x[4]),e12=ema(c,12),e26=ema(c,26),mac=c.map((_,i)=>e12[i]-e26[i]),sig=ema(mac,9);
  return b.map((x,i)=>{ if(i<50) return null;
    const w=c.slice(i-19,i+1),m=mean(w),sd=Math.sqrt(mean(w.map(v=>(v-m)**2)))||1;
    let up=0,dn=0;for(let j=i-13;j<=i;j++){const d=c[j]-c[j-1];d>0?up+=d:dn-=d}
    const h=b.slice(i-13,i+1),hi=Math.max(...h.map(y=>y[2])),lo=Math.min(...h.map(y=>y[3]));
    return [up/(up+dn||1),(mac[i]-sig[i])/sd,(c[i]-m)/(2*sd),(c[i]-mean(c.slice(i-49,i+1)))/sd/3,
      (c[i]-lo)/(hi-lo||1),Math.min(x[5]/(mean(b.slice(i-19,i+1).map(y=>y[5]))||1),3)/3];
  });
}
const quant=(a,q)=>{a=[...a].sort((x,y)=>x-y);return a[Math.round(q*(a.length-1))]};
// k-nearest neighbours; only bars whose 12-bar outcome was already known at time t
function predict(b,f,t,width=1){
  const n=[];
  for(let i=50;i<=t-12;i++) n.push([f[i].reduce((s,v,j)=>s+(v-f[t][j])**2,0),i]);
  if(n.length<100) return null;
  const k=n.sort((x,y)=>x[0]-y[0]).slice(0,60).map(([,i])=>{const nx=b.slice(i+1,i+13),p=b[i][4];
    return [Math.min(...nx.map(y=>y[3]))/p-1,Math.max(...nx.map(y=>y[2]))/p-1,nx[11][4]>p]});
  const p=b[t][4],r=j=>{const a=k.map(x=>x[j]),m=quant(a,.5);return [.3,.7].map(q=>p*(1+m+(quant(a,q)-m)*width))};
  return {low:r(0),high:r(1),up:mean(k.map(x=>+x[2]))};
}
// walk-forward: how often did price actually touch each predicted zone?
function backtest(b,f,width){
  let n=0,lo=0,hi=0,both=0;
  for(let t=b.length-13;t>200&&n<120;t-=12){
    const p=predict(b,f,t,width); if(!p) break;
    const nx=b.slice(t+1,t+13),L=Math.min(...nx.map(y=>y[3])),H=Math.max(...nx.map(y=>y[2]));
    const a=L>=p.low[0]&&L<=p.low[1],z=H>=p.high[0]&&H<=p.high[1];
    n++;lo+=a;hi+=z;both+=a&&z;
  }
  return {n,lo:lo/n,hi:hi/n,both:both/n};
}
if(typeof module!=="undefined") module.exports={features,predict,backtest};
const sig=z=>1/(1+Math.exp(-z));
function train(X){const w=Array(7).fill(0);
  for(let e=0;e<200;e++){const g=Array(7).fill(0);let n=0;
    for(const [x,y,k] of X){const v=[1,...x],d=(sig(v.reduce((s,a,j)=>s+a*w[j],0))-y)*k;n+=k;v.forEach((a,j)=>g[j]+=d*a)}
    g.forEach((a,j)=>w[j]-=.5*(a/n+.001*w[j]))}
  return x=>sig([1,...x].reduce((s,a,j)=>s+a*w[j],0))}
function learn(b,f,fb){
  const X=[];for(let i=50;i<b.length-12;i++)X.push([f[i],+(b[i+12][4]>b[i][4]),1]);
  const cut=X.length*.7|0,m=train(X.slice(0,cut-12)),te=X.slice(cut),up=te.filter(z=>z[1]).length/te.length;
  return {up:train([...X,...fb.map(z=>[z.x,z.y,5])])(f[b.length-1]),acc:te.filter(z=>(m(z[0])>.5)==!!z[1]).length/te.length,base:Math.max(up,1-up)};
}
if(typeof module!=="undefined") module.exports={features,predict,backtest,learn};
