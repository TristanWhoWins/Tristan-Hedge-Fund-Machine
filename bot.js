// Runs on GitHub Actions: records a forecast per asset per day and scores old ones. memory/log.json is the memory.
const fs=require("fs"),{daily,volModel}=require("./vol.js"),file="memory/log.json";
const log=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):[],today=Math.floor(Date.now()/864e5)*86400;
for(const f of fs.readdirSync("data")){
  if(!/\.json$/.test(f)||/^(daily_|long_|report|papers|IDR)/.test(f))continue;
  const s=f.slice(0,-5),d=daily(JSON.parse(fs.readFileSync("data/"+f)).bars).filter(k=>k[0]<today);
  for(const e of log)if(e.s===s&&e.hit===undefined){const nx=d.find(k=>k[0]>e.day);if(nx){e.actual=nx[4];e.hit=nx[4]>=e.low&&nx[4]<=e.high}}
  const p=d.length>60&&volModel(d);
  if(p&&!log.some(e=>e.s===s&&e.day===p.day))log.push({s,day:p.day,low:+p.low.toFixed(4),high:+p.high.toFixed(4)});
}
fs.mkdirSync("memory",{recursive:true});fs.writeFileSync(file,JSON.stringify(log.slice(-30000)));
console.log("memori:",log.length,"prediksi");
