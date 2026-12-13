// Summarize paired dispatches only. Keep failed jobs visible and never mix test versions.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const files = process.argv.slice(2);
assert(files.length, 'Usage: node summary.mjs results/*.json');
const rows = [];
const targets = ['expo','limrun','macos','runcloud'];
const seen = new Set();
for (const file of files) {
  const pair = JSON.parse(readFileSync(file,'utf8'));
  if (pair.some(j=>j.framework === 'e2e')) assert.deepEqual(pair.map(j=>j.target).sort(), targets);
  else assert.deepEqual(pair.map(j=>j.target).sort(), ['linux','macos']);
  assert.equal(pair[0].run,pair[1].run);
  assert(!seen.has(pair[0].run),'Duplicate run');
  seen.add(pair[0].run);
  rows.push(...pair);
}
assert.equal(new Set(rows.map(j=>j.commit)).size,1,'Mixed revisions');
function median(values) {
  const sorted = [...values].sort((a,b)=>a-b);
  const i = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[i] : (sorted[i-1] + sorted[i]) / 2;
}
const mobile = rows.some(j=>j.framework === 'e2e');
for (const target of mobile ? targets : ['macos','linux']) {
  const jobs = rows.filter(j=>j.target===target);
  const ok = jobs.filter(j=>j.conclusion==='success');
  console.log(target, ok.length, 'of', jobs.length, 'passed');
  if (!ok.length) continue;
  for (const j of ok) {
    assert.equal(j.host,'blacksmith');
    if (j.framework === "e2e") continue;
    assert.equal(Object.keys(j.phasesMs).filter(k=>k.startsWith('step')).length,17);
  }
  const metrics = {
    'Job (s)': j=>j.jobSeconds,
    'Provision through cleanup (s)': j=>j.elapsedMs/1000,
    'Setup before checkout (s)': j=>j.framework === "e2e" ? j.phasesMs.setup/1000 : (j.phasesMs.install+(j.phasesMs.connect ??
      j.phasesMs.provision+j.phasesMs.boot+j.phasesMs.prepare))/1000,
    'Checkout (s)': j=>j.phasesMs.checkout/1000,
    ...(ok[0].framework === "e2e" ? {} : {"First open (s)": j=>j.phasesMs["step1-open"]/1000}),
    ...(mobile ? (target === 'macos' ? {} : {
      'Connect (s)': j=>j.phasesMs.connect/1000,
      'Install (s)': j=>j.phasesMs.install/1000,
      'Disconnect (s)': j=>j.phasesMs.disconnect/1000,
    }) : {'Whole-minute model (USD)': j=>j.totalUsdWholeMinutesEstimate ?? j.runnerUsdWholeMinutes}),
  };
  console.table(Object.fromEntries(Object.entries(metrics).map(([name,fn])=>{
    const v = ok.map(fn);
    assert(v.every(Number.isFinite));
    return [name,{min:Math.min(...v),median:median(v),max:Math.max(...v)}];
  })));
}
