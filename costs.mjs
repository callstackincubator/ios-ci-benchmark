// Retail scenarios for recorded jobs. Rates in US cents per minute, checked Dec 13, 2026.
// Blacksmith pricing and agent-device connect cloud list --platform ios --json.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const rates = {
  macos: { label: 'macOS', runner: 8, device: 0 },
  limrun: { label: 'Limrun', runner: 0.4, device: 8, rounded: true },
  expo: { label: 'Expo', runner: 0.4, device: 10 },
  runcloud: { label: 'run.cloud', runner: 0.4, device: 2 },
};
const includeFailed = process.argv[2] === '--attempts';
const files = process.argv.slice(includeFailed ? 3 : 2);
assert(files.length, 'Provide one or more four-job result files from one revision');
const rows = files.flatMap((file) => {
  const batch = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(batch.map((j) => j.target).sort(), Object.keys(rates).sort());
  assert.equal(new Set(batch.map((j) => j.run)).size, 1);
  return batch;
});
assert.equal(new Set(rows.map((j) => j.run)).size, files.length, 'Duplicate dispatch');
assert(!rows.some((j) => j.verifyInputs), 'Input verification is diagnostic only');
assert.equal(new Set(rows.map((j) => j.commit)).size, 1, 'Mixed revisions');
const sizes = new Set(rows.filter((j) => j.framework).map((j) => j.cases ?? 1));
assert.equal(sizes.size, 1, 'Mixed suite sizes');
const median = (numbers) => {
  if (!numbers.length || !numbers.every(Number.isFinite)) return '—';
  const v = numbers.sort((a, b) => a - b);
  return ((v[Math.floor(v.length / 2)] + v[Math.floor((v.length - 1) / 2)]) / 2).toFixed(2) + '¢';
};
console.log(
  includeFailed
    ? '| Target | Passed | All attempts, prorated | All attempts, rounded | Rounded per pass |'
    : '| Target | Passed | Device | Total, prorated runner | Total, rounded runner |',
);
console.log('| --- | ---: | ---: | ---: | ---: |');
for (const [target, rate] of Object.entries(rates)) {
  const attempts = rows.filter((j) => j.target === target);
  const passed = attempts.filter((j) => j.conclusion === 'success');
  const jobs = includeFailed ? attempts : passed;
  const costs = jobs.map((j) => {
    if (!j.framework && j.conclusion !== 'success') return { device: NaN, prorated: NaN, rounded: NaN };
    assert(j.framework === 'e2e' && j.host === 'blacksmith' && j.jobSeconds > 0);
    const minutes = j.phasesMs.billed / 60000;
    const device = rate.device ? rate.device * (rate.rounded ? Math.ceil(minutes) : minutes) : 0;
    const time = j.jobSeconds / 60;
    return {
      device,
      prorated: device + rate.runner * time,
      rounded: device + rate.runner * Math.ceil(time),
    };
  });
  const sum = (key) => costs.reduce((total, c) => total + c[key], 0);
  const currency = (value) => (Number.isFinite(value) ? value.toFixed(2) + '¢' : '—');
  const figures = includeFailed
    ? [sum('prorated'), sum('rounded'), passed.length ? sum('rounded') / passed.length : NaN].map(currency)
    : ['device', 'prorated', 'rounded'].map((k) => median(costs.map((c) => c[k])));
  console.log('| ' + [rate.label, passed.length + '/' + files.length, ...figures].join(' | ') + ' |');
}
