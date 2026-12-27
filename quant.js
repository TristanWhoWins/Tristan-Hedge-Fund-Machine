// cost = fee + slippage, per side. A limit buy only fills if price trades through it.
function plan(p,sm=1){const entry=p.low[1];return {entry,tp:p.high[0],stop:p.low[0]-sm*(p.low[1]-p.low[0])}}
function trade(next,{entry,tp,stop},cost,through=0){
  let buy=null;const done=(sell,exit)=>({r:sell*(1-cost)/(buy*(1+cost))-1,exit});
  for(const [,o,h,l] of next){
    const fresh=buy===null;
    if(fresh){if(l>entry*(1-through))continue;buy=Math.min(o,entry)}
    if(l<=stop)return done(fresh?Math.min(buy,stop):Math.min(o,stop),"stop");
    if(!fresh&&h>=tp)return done(Math.max(o,tp),"tp");
  }
  return buy===null?null:done(next.at(-1)[4],"time");
}
const avg=a=>a.reduce((s,x)=>s+x,0)/(a.length||1);
function stats(r,alpha=.05){
  const n=r.length;if(!n)return {n:0,mean:0,ci:[0,0],win:0,total:0,dd:0,eq:[],pass:false};
  let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  const L=Math.max(2,Math.round(Math.cbrt(n))),B=4000; // circular moving-block bootstrap
  const boot=Array.from({length:B},()=>{let s=0;for(let i=0;i<n;){const a=rnd()*n|0;for(let k=0;k<L&&i<n;k++,i++)s+=r[(a+k)%n]}return s/n}).sort((a,b)=>a-b);
  let e=1,peak=1,dd=0;const eq=r.map(x=>{e*=1+x;peak=Math.max(peak,e);dd=Math.max(dd,1-e/peak);return e});
  const ci=[boot[B*alpha/2|0],boot[Math.min(B-1,B*(1-alpha/2)|0)]];
  return {n,mean:avg(r),ci,win:r.filter(x=>x>0).length/n,total:e-1,dd,eq,pass:n>=30&&ci[0]>0};
}
// Parameters are chosen on the first 70% of windows and judged only on the last 30%.
function learnStrategy(b,f,cost,predict){
  const times=[];for(let t=200;t<=b.length-13;t+=12)times.push(t);
  const c1=times.length*.5|0,c2=times.length*.75|0,grid=[];  // select / validate / final test
  for(const width of [.6,1,1.4]){
    const ps=times.map(t=>predict(b,f,t,width));
    for(const sm of [.5,1,2]){
      const run=(a,z)=>{const r=[];for(let i=a;i<z;i++){if(!ps[i])continue;const q=plan(ps[i],sm);if(q.tp<=q.entry*(1+2*cost))continue;
        const x=trade(b.slice(times[i]+1,times[i]+13),q,cost,cost);if(x)r.push(x.r)}return stats(r)};
      grid.push({width,sm,train:run(0,c1),val:run(c1,c2),test:run(c2,times.length)});
    }
  }
  const usable=grid.filter(g=>g.train.n>=20),best=(usable.length?usable:grid).reduce((a,g)=>g.train.mean>a.train.mean?g:a);
  const robust=grid.filter(g=>g.val.n>=20&&g.val.mean>0).length;
  return {...best,robust,pass:best.train.mean>0&&best.val.pass&&best.test.n>=20&&best.test.mean>0&&robust>=6};
}
function journal(b,entries,cost){
  const o={n:0,low:0,high:0,joint:0,fill:0,tp:0,stop:0,pnl:[]};
  for(const j of entries){const nx=b.filter(k=>k[0]>j.t).slice(0,12);if(nx.length<12)continue;
    const L=Math.min(...nx.map(k=>k[3])),H=Math.max(...nx.map(k=>k[2])),lo=L>=j.low[0]&&L<=j.low[1],hi=H>=j.high[0]&&H<=j.high[1],x=trade(nx,plan(j),cost,cost);
    o.n++;o.low+=lo;o.high+=hi;o.joint+=lo&&hi;if(x){o.fill++;o.pnl.push(x.r);if(x.exit!=="time")o[x.exit]++}}
  o.blocked=o.pnl.length>=20&&avg(o.pnl)<0;return o;
}
// Engle-Granger: OLS of log prices, then Dickey-Fuller on the residual (5% critical value about -3.34)
function coint(v){
  const x=v.map(q=>Math.log(q[1])),y=v.map(q=>Math.log(q[0])),mx=avg(x),my=avg(y);
  const beta=avg(x.map((q,i)=>(q-mx)*(y[i]-my)))/avg(x.map(q=>(q-mx)**2)),e=y.map((q,i)=>q-my-beta*(x[i]-mx));
  const all=e.slice(0,-1).map((q,i)=>e[i+1]-q),lag=e.slice(1,-1),d=all.slice(1),p=all.slice(0,-1),dot=(u,v)=>u.reduce((s,q,i)=>s+q*v[i],0);
  const a11=dot(lag,lag),a12=dot(lag,p),a22=dot(p,p),det=a11*a22-a12*a12,g=(a22*dot(lag,d)-a12*dot(p,d))/det,h=(a11*dot(p,d)-a12*dot(lag,d))/det;
  const se=Math.sqrt(d.reduce((s,q,i)=>s+(q-g*lag[i]-h*p[i])**2,0)/(d.length-2)*a22/det);
  return {beta,adf:g/se,z:e.at(-1)/Math.sqrt(avg(e.map(q=>q*q)))};
}
function pairStrategy(v,cost,tests=1){
  const r=[];
  for(let t=300;t<v.length-12;t+=12){const c=coint(v.slice(t-300,t+1));
    if(!(c.adf<-3.34&&c.beta>0&&Math.abs(c.z)>2))continue;
    const g=(v[t+12][0]/v[t][0]-1)-c.beta*(v[t+12][1]/v[t][1]-1);
    r.push((-Math.sign(c.z)*g-2*cost*(1+c.beta))/(1+c.beta));
  }
  return stats(r,.05/tests);  // Bonferroni across pairs
}
function size(capital,risk,{entry,stop},cost){const loss=entry-stop+cost*(entry+stop);return Math.max(0,Math.min(capital*risk/loss,capital/(entry*(1+cost))))}
if(typeof module!=="undefined")module.exports={plan,trade,stats,learnStrategy,journal,coint,pairStrategy,size};
