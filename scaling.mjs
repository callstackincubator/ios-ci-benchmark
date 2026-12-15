import { readFileSync, readdirSync } from 'node:fs';

const rows = [];
for (const file of readdirSync('results/scaling').filter(f=>f.endsWith('.json'))) {
  const jobs = JSON.parse(readFileSync('results/scaling/'+file,'utf8'));
  const paired = jobs.some(j=>j.part);
  if (paired && (jobs.length!==2 || new Set(jobs.map(j=>j.part)).size!==2)) throw Error('Missing part');
  for (const group of paired?[jobs]:jobs.map(j=>[j])) {
    const [job] = group;
    const shards = group.flatMap(j=>j.shards);
    const total = group.reduce((n,j)=>n+j.total,0);
    const covered = new Set(shards.flatMap(s=>Array.from({length:s.cases},(_,k)=>s.offset+k)));
    if (covered.size!==total || Math.min(...covered)!==0 || Math.max(...covered)!==total-1)
      throw Error('Invalid coverage '+file);
    const verified = shards.reduce((n,s)=>n+(s.caseProgress ?? []).filter(c=>c.stage==='verified').length,0);
    const success = group.every(j=>j.conclusion==='success') && verified===total;
    const seconds = (Math.max(...group.map(j=>Date.parse(j.completedAt)))-
      Math.min(...group.map(j=>Date.parse(j.startedAt))))/1000;
    rows.push({id:file.split('.')[0],target:job.target,total,workers:shards.length,runners:group.length,
      mode:job.spacingMs?'stagger':shards.some(s=>s.ms.boot!==undefined)?'preboot':'default',
      verified,success,seconds,usd:group.some(j=>j.usd===null)?null:group.reduce((sum,j)=>sum+j.usd,0)});
  }
}
rows.sort((a,b)=>a.total-b.total || a.target.localeCompare(b.target) || a.workers-b.workers || a.runners-b.runners);
if (process.argv.includes('--json')) console.log(JSON.stringify(rows));
else {
  console.log('| Tests | Platform | Runners × simulators | Start | Verified | Job time | List cost | Run |');
  console.log('| ---: | --- | ---: | --- | --- | ---: | ---: | --- |');
  for (const r of rows) {
    const time = Math.floor(r.seconds/60)+':'+String(r.seconds%60).padStart(2,'0');
    console.log('| '+[r.total,r.target,r.runners+' × '+r.workers/r.runners,r.mode,
      (r.success?'Pass ':'Fail ')+r.verified+'/'+r.total,time,r.usd===null?'—':'$'+r.usd.toFixed(3),
      '['+r.id+'](https://github.com/callstackincubator/ios-ci-benchmark/actions/runs/'+r.id+')'].join(' | ')+' |');
  }
}
