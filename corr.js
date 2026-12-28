// Co-movement on daily returns. "next" looks one day ahead, so it is the only predictive column.
function returns(d){return new Map(d.slice(1).map((k,i)=>[k[0],k[4]/d[i][4]-1]))}
function relation(a,b){
  const A=returns(a),B=returns(b),days=[...A.keys()].filter(t=>B.has(t)).slice(-500);if(days.length<60)return null;
  const x=days.map(t=>A.get(t)),y=days.map(t=>B.get(t)),av=v=>v.reduce((s,q)=>s+q,0)/v.length;
  const cor=(u,v)=>{const mu=av(u),mv=av(v);return av(u.map((q,i)=>(q-mu)*(v[i]-mv)))/Math.sqrt(av(u.map(q=>(q-mu)**2))*av(v.map(q=>(q-mv)**2)))};
  const sd=Math.sqrt(av(x.map(q=>q*q))),drops=x.map((q,i)=>q<-sd?i:-1).filter(i=>i>=0),next=drops.filter(i=>i+1<y.length);
  return {n:days.length,corr:cor(x,y),lag:cor(x.slice(0,-1),y.slice(1)),drops:drops.length,
    sameDown:av(drops.map(i=>+(y[i]<0))),nextUp:av(next.map(i=>+(y[i+1]>0))),baseUp:av(y.map(q=>+(q>0))),today:x.at(-1),sd,day:days.at(-1)};
}
if(typeof module!=="undefined")module.exports={relation};
