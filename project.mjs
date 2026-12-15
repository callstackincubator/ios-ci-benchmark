// Extrapolate from successful 10-case jobs. Keep first-case and setup overhead once per shard.
import { readFileSync, readdirSync } from 'node:fs';
const jobs = ['ten','diagnostics'].flatMap(dir => readdirSync('results/'+dir)
  .filter(name=>name.endsWith('.json'))
  .flatMap(name=>JSON.parse(readFileSync('results/'+dir+'/'+name,'utf8'))));
function median(values) {
  const sorted = [...values].sort((a,b)=>a-b);
  const mid = Math.floor(sorted.length/2);
  return (sorted[mid]+sorted[sorted.length-1-mid])/2;
}
const rows = [];
for (const target of ['expo','runcloud','limrun']) {
  const sample = jobs.filter(j=>j.target===target && j.conclusion==='success' && j.cases===10);
  if (!sample.length) throw Error('Missing calibration data');
  for (const total of [30,60]) for (const workers of total===30?[1,2,3]:[1,2,3,4,5,6,10]) {
    const scenarios = sample.map(j=>{
      const warm = (j.phasesMs.checkout-j.caseMs[0])/9000;
      const delta = (total/workers-10)*warm;
      const seconds = j.jobSeconds+delta;
      const billed = j.phasesMs.billed/1000+delta;
      const device = target==='limrun' ? Math.ceil(billed/60)*0.08 :
        Math.ceil(billed)/60*(target==='expo'?0.10:0.02);
      return {seconds,warm,connect:j.phasesMs.connect/1000,setup:j.phasesMs.setup/1000,
        usd:workers*device+seconds/60*0.004};
    });
    const row = {target,total,workers,n:sample.length};
    for (const key of Object.keys(scenarios[0])) row[key]=+median(scenarios.map(s=>s[key])).toFixed(4);
    rows.push(row);
  }
}
console.log(JSON.stringify(rows,null,2));
