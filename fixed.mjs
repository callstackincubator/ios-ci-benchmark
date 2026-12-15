// Download a completed fixed-60 dispatch or recompute the comparison from stored receipts.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const gh = (...args) => execFileSync('gh', args, {encoding: 'utf8'});
const folder = 'results/fixed';
const id = process.argv[2];
if (id) {
  assert.match(id, /^\d+$/);
  const run = JSON.parse(gh('run','view',id,'--json','headSha,jobs,status,url,attempt'));
  assert.equal(run.status, 'completed');
  assert.equal(run.attempt, 1);
  assert.equal(run.jobs.length, 3);
  const dir = mkdtempSync(join(tmpdir(),'mac-fixed-'));
  try {
    gh('run','download',id,'-D',dir);
    const rows = [4,5,6].map(workers => {
      const job = run.jobs.find(j=>j.name==='probe ('+workers+')');
      const data = read(join(dir,'probe-slim-'+workers,'probe.json'));
      assert.equal(data.workers, workers);
      assert.equal(data.run, id);
      assert.equal(data.commit, run.headSha);
      return {url:run.url,startedAt:job.startedAt,completedAt:job.completedAt,conclusion:job.conclusion,data};
    });
    mkdirSync(folder,{recursive:true});
    writeFileSync(join(folder,id+'.json'), JSON.stringify(rows,null,2)+'\n');
  } finally { rmSync(dir,{recursive:true,force:true}); }
}

const duration = s => Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
const usd = value => '$'+value.toFixed(3);
const local = readdirSync(folder).filter(n=>n.endsWith('.json')).flatMap(n=>read(join(folder,n)));
const report = [];
for (const {data:r,startedAt,completedAt,conclusion,url} of local) {
  const shards = r.tests?.shards ?? [];
  const seconds = (Date.parse(completedAt)-Date.parse(startedAt))/1000;
  assert(seconds > 0);
  assert.equal(r.mode, 'slim');
  assert.equal(r.total, 60);
  const passed = shards.flatMap(s=>s.windows??[]);
  const peak = Math.max(0,...passed.map(([t])=>passed.filter(([a,b])=>a<=t && t<b).length));
  const ok = conclusion==='success';
  if (ok) {
    assert(r.success && r.tests.success);
    assert.equal(r.leases.length,r.workers);
    assert(r.leases.every(l=>l.mode==='slim' && l.model==='iPhone 16 Pro' && l.os.startsWith('26.')));
    assert.equal(shards.length, r.workers);
    assert.equal(passed.length,60);
    assert.equal(peak,r.workers);
    const count = 60/r.workers;
    for (const [i,s] of shards.entries()) {
      assert(s.success && s.commit===r.commit && s.run===r.run && s.cases===count &&
        s.offset===i*count && s.windows.length===count && s.caseMs.length===count &&
        s.caseMs.every((t,k)=>t>0 && t===s.windows[k][1]-s.windows[k][0]));
    }
  }
  report.push(['Mac slim × '+r.workers,(ok?'Pass ':'Fail ')+passed.length+'/60',
    r.readyMs?Math.round(r.readyMs/1000)+' s':'—',duration(seconds),usd(seconds/60*0.08),
    usd(Math.ceil(seconds/60)*0.08),'[Job group]('+url+')']);
}
for (const file of ['49501296310','49509822894']) {
  for (const j of read('results/scaling/'+file+'.json')) {
    if (j.total!==60 || ![4,5,6].includes(j.workers)) continue;
    assert.equal(j.target,'limrun');
    const verified=j.shards.flatMap(s=>s.caseProgress).filter(c=>c.stage==='verified').length;
    report.push(['Limrun × '+j.workers,(j.success?'Pass ':'Fail ')+verified+'/60','—',duration(j.seconds),
      j.usd===null?'—':usd(j.usd),j.roundedUsd===null?'—':usd(j.roundedUsd),'[Job group]('+j.run+')']);
  }
}
report.sort((a,b)=>a[0].localeCompare(b[0]));
console.log('| Configuration | Verified | All leased | Full job | Prorated | Rounded | Source |');
console.log('| --- | ---: | ---: | ---: | ---: | ---: | --- |');
for (const row of report) console.log('| '+row.join(' | ')+' |');
