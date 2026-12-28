const assert=require('assert'),q=require('./quant.js'),m=require('./model.js');
const P={entry:100,tp:110,stop:95},bar=(o,h,l,c,t=0)=>[t,o,h,l,c];
assert(q.trade([bar(105,106,101,105)],P,0)===null);
assert.equal(q.trade([bar(102,103,99,101),bar(101,111,100,110)],P,0).exit,"tp");
assert.equal(q.trade([bar(102,103,99,101),bar(101,111,94,100)],P,0).exit,"stop");
assert(q.trade([bar(102,103,99.99,101)],P,.001,.001)===null);   // touch is not a fill
assert.equal(q.size(1000,.01,P,0),2);
// wild miss must not count as coverage
const wild=Array.from({length:12},(_,i)=>bar(100,180,70,100,i+1));
assert.equal(q.journal(wild,[{t:0,low:[97,100],high:[169,170]}],0).joint,0);
let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const walk=n=>{let p=100;return Array.from({length:n},(_,i)=>{const o=p;p*=1+(rnd()-.5)*.02;return [i*3600,o,Math.max(o,p)*1.003,Math.min(o,p)*.997,p,1000*rnd()]})};
const b=walk(2500),f=m.features(b);
// no leakage: changing the future must not change a past prediction
const b2=b.map((k,i)=>i>1500?[k[0],9,9,9,9,9]:k);
assert.deepStrictEqual(m.predict(b,f,1500),m.predict(b2,m.features(b2),1500));
let passed=0;for(let i=0;i<8;i++){const w=walk(2500);passed+=q.learnStrategy(w,m.features(w),.0015,m.predict).pass}
console.log("random walk lolos:",passed,"/ 8");assert(passed<=1);
const x=walk(800),pair=x.map(k=>[k[4]*(1+.02*(rnd()-.5)),k[4]]),other=walk(800);
assert(q.coint(pair).adf<-3.34);
console.log("adf random:",q.coint(x.map((k,i)=>[k[4],other[i][4]])).adf.toFixed(2));
console.log("semua tes lolos");

// volatility model: coverage near 80% and no look-ahead
{const {volModel}=require('./vol.js');
const d=walk(1500).map((k,i)=>[i*86400,k[1],k[2],k[3],k[4]]),a=[],c=[];
const p=volModel(d,"combo",true,a);assert(Math.abs(p.coverage-.8)<.05,"cakupan "+p.coverage);
volModel(d.map((k,i)=>i>1000?[k[0],9,10,8,9]:k),"combo",true,c);
assert.deepStrictEqual(a.filter(x=>x.day<=d[1000][0]),c.filter(x=>x.day<=d[1000][0]));
console.log("tes volatilitas lolos")}

// cross-asset model finds a planted one-day lead and stays silent on noise
{const {crossModel}=require('./xasset.js'),a=walk(1400).map((k,i)=>[i*86400,k[1],k[2],k[3],k[4]]);
let p=100;const lead=a.map((k,i)=>{if(i>1)p*=1+.6*(a[i-1][4]/a[i-2][4]-1)+(rnd()-.5)*.01;return [i*86400,p,p,p,p]}),noise=walk(1400).map((k,i)=>[i*86400,k[1],k[2],k[3],k[4]]);
assert(crossModel(a,lead).auc>.65);assert(crossModel(a,noise).auc<.56);console.log("tes lintas-aset lolos")}
