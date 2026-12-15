import {readFileSync,readdirSync} from 'node:fs';
const dir='results/contention';
const results=[];
for (const name of readdirSync(dir).filter(n=>n.startsWith('probe-'))) {
  const r=JSON.parse(readFileSync(dir+'/'+name+'/probe.json','utf8'));
  const shards=r.tests?.shards??[];
  const verified=shards.flatMap(s=>s.windows??[]);
  const peak=Math.max(0,...verified.map(([t])=>verified.filter(([a,b])=>a<=t && t<b).length));
  const warm=shards.flatMap(s=>s.caseMs?.slice(1)??[]).sort((a,b)=>a-b);
  const mid=warm.length/2;
  const success=r.success && shards.length===r.workers && peak===r.workers &&
    verified.length===3*r.workers && r.leases.length===r.workers && r.leases.every(l=>l.mode===r.mode);
  const span=(Math.max(...verified.map(w=>w[1]))-Math.min(...verified.map(w=>w[0])))/1000;
  const max=key=>Math.max(...r.samples.map(s=>s[key]));
  results.push({id:r.run,mode:r.mode,n:r.workers,leases:r.leases.length,ready:r.readyMs?Math.round(r.readyMs/1000):null,
    peak,perMinute:success?+(verified.length*60/span).toFixed(1):null,verified:verified.length,success,warm:success?+((warm[mid-1]+warm[mid])/2000).toFixed(1):null,
    cpu:Math.round(max('cpu')),memory:+(max('used')/2**30).toFixed(1),compressed:+(max('compressed')/2**30).toFixed(1)});
}
console.log(JSON.stringify(results));
