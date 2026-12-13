// Read-only. Job durations come from Actions, not the process timer.
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const gh = (...args) => execFileSync('gh', args, {encoding:'utf8'});
const ids = [...new Set(process.argv.slice(2))];
if (!ids.length || ids.some(id=>!/^\d+$/.test(id))) throw Error('Usage: node report.mjs RUN_ID ...');
const rows = [];
for (const id of ids) {
  const run = JSON.parse(gh('run','view',id,'--json','headSha,jobs,createdAt,url,attempt'));
  if (run.attempt !== 1) throw Error('Use fresh workflow dispatches instead of reruns');
  for (const job of run.jobs) {
    const target = /^checkout \((macos|linux)\)$/.exec(job.name)?.[1];
    if (!target || !job.completedAt || job.status !== 'completed') throw Error('Expected a finished checkout job');
    const jobSeconds = (Date.parse(job.completedAt) - Date.parse(job.startedAt))/1000;
    const entry = { run:run.url, commit:run.headSha, target, conclusion:job.conclusion, jobSeconds };
    rows.push(entry);
    if (job.conclusion !== 'success') continue;
    const dir = mkdtempSync(join(tmpdir(),'ios-ci-'));
    try {
      gh('run','download',id,'-n','timing-'+target,'-D',dir);
      const data = JSON.parse(readFileSync(join(dir,'result.json'),'utf8'));
      if (!data.success || data.commit !== run.headSha || data.run !== id ||
          data.runner !== (target === 'macos' ? 'darwin' : 'linux')) throw Error('Inconsistent result');
      Object.assign(entry,{framework:data.framework,host:data.host, phasesMs:data.ms, elapsedMs:data.elapsedMs, runtime:data.runtime, model:data.model});
      if (data.host !== 'blacksmith') continue;
      const rate = target === 'macos' ? 0.08 : 0.004;
      entry.runnerUsdProrated = +(jobSeconds * rate / 60).toFixed(6);
      entry.runnerUsdWholeMinutes = Math.ceil(jobSeconds/60) * rate;
      if (target === 'linux') {
        // Includes connection and release overhead. This estimate cannot replace a settlement receipt.
        entry.deviceUsdWholeMinutesEstimate = Math.ceil(data.elapsedMs/60000)*0.08;
        entry.totalUsdWholeMinutesEstimate = +(entry.runnerUsdWholeMinutes + entry.deviceUsdWholeMinutesEstimate).toFixed(6);
      }
    } finally {
      rmSync(dir,{recursive:true,force:true});
    }
  }
}
console.log(JSON.stringify(rows,null,2));
