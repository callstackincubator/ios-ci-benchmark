// Read a sharded dispatch. Only store timing / coverage data, never logs.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const gh = (...args) => execFileSync('gh',args,{encoding:'utf8'});
const id = process.argv[2];
if (!/^\d+$/.test(id)) throw Error('Supply a run ID');
const run = JSON.parse(gh('run','view',id,'--json','headSha,jobs,url,attempt,status'));
if (run.attempt!==1 || run.status!=='completed' || !run.jobs.length) throw Error('Expected finished first attempt');
const dir = mkdtempSync(join(tmpdir(),'shards-'));
try {
  gh('run','download',id,'-D',dir);
  const rows = run.jobs.map(job=>{
    const [,part,target,size,n] = /^(?:part ([12]) )?checkout \((macos|limrun|runcloud)\) (30|60)x(\d+)$/.exec(job.name) ?? [];
    const total = part ? 30 : Number(size);
    if (!target) throw Error('Unknown job');
    const data = JSON.parse(readFileSync(join(dir,'timing-'+(part?'part-'+part+'-':'')+target+'-'+n,'result.json'),'utf8'));
    if (data.target!==target || data.total!==+total || data.workers!==+n || data.shards.length!==+n ||
        data.shards.some((s,i)=>s.index!==i || s.offset!==(part==='2'?30:0)+i*total/n || s.run!==id || s.commit!==run.headSha ||
          s.target!==target || s.host!=='blacksmith' || s.cases!==total/n ||
          s.runner!==(target==='macos'?'darwin':'linux') ||
          (s.success && (s.caseMs?.length!==s.cases || s.caseMs.some(ms=>!(ms>0))))) ||
        (job.conclusion==='success' && (!data.success || !data.shards.every(s=>s.success))))
      throw Error('Inconsistent artifact '+job.name);
    const seconds = (Date.parse(job.completedAt)-Date.parse(job.startedAt))/1000;
    const billed = data.shards.map(s=>s.ms.billed);
    const device = target==='macos'?0:billed.every(Number.isFinite)?
      billed.reduce((sum,ms)=>sum+(target==='runcloud'?Math.ceil(ms/1000)*0.02/60:Math.ceil(ms/60000)*0.08),0):null;
    const rate = target==='macos'?0.08:0.004;
    return {startedAt:job.startedAt,completedAt:job.completedAt,run:run.url,commit:run.headSha,conclusion:job.conclusion,seconds,
      usd:device===null?null:+(device+seconds/60*rate).toFixed(6),
      roundedUsd:device===null?null:+(device+Math.ceil(seconds/60)*rate).toFixed(6),...data};
  });
  console.log(JSON.stringify(rows,null,2));
} finally { rmSync(dir,{recursive:true,force:true}); }
