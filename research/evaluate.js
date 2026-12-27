// Model comparison. Variants are chosen on days before 2023 and confirmed on 2023 onward.
// Usage: node research/evaluate.js dir   (dir holds SYMBOL.json files of [t,o,h,l,c])
const fs=require('fs'),{volModel}=require('../vol.js'),dir=process.argv[2],CUT=Date.UTC(2023,0,1)/1000;
const V=[["ewma",false],["har",false],["lev",false],["combo",false],["combo",true]],mean=a=>a.reduce((s,x)=>s+x,0)/a.length,res={};
for(const file of fs.readdirSync(dir)){const d=JSON.parse(fs.readFileSync(dir+'/'+file)),sym=file.slice(0,-5);
  for(const [v,a] of V){const t=[];volModel(d,v,a,t);if(t.length>=250)(res[v+(a?"+adaptif":"")]??={})[sym]=t}}
for(const [label,keep] of [["pengembangan <2023",x=>x.day<CUT],["konfirmasi 2023+",x=>x.day>=CUT]]){
  console.log(label);const base={};
  for(const [name,by] of Object.entries(res)){const rows=[];
    for(const [s,t] of Object.entries(by)){const u=t.filter(keep);if(u.length<200)continue;const m=k=>mean(u.map(x=>+x[k]));rows.push({s,ql:m('ql'),mae:m('ae'),rmse:Math.sqrt(m('se')),cov:m('ok'),is:m('is')})}
    if(name==="ewma")for(const r of rows)base[r.s]=r;
    const rel=k=>(mean(rows.map(r=>r[k]/base[r.s][k]))).toFixed(3);
    console.log(name.padEnd(14),'aset',rows.length,'QLIKE',rel('ql'),'MAE',rel('mae'),'RMSE',rel('rmse'),'IntervalScore',rel('is'),'cakupan',(100*mean(rows.map(r=>r.cov))).toFixed(1),'meleset>3poin',rows.filter(r=>Math.abs(r.cov-.8)>.03).length,'menang QLIKE',rows.filter(r=>r.ql<base[r.s].ql).length)}}
