// Read-only. Job durations come from Actions, not the process timer.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' });
const ids = [...new Set(process.argv.slice(2))];
if (ids.length !== 1 || ids.some((id) => !/^\d+$/.test(id))) throw Error('Usage: node report.mjs RUN_ID');
const rows = [];
for (const id of ids) {
  const run = JSON.parse(gh('run', 'view', id, '--json', 'headSha,jobs,createdAt,url,attempt'));
  if (run.attempt !== 1) throw Error('Use fresh workflow dispatches instead of reruns');
  for (const job of run.jobs) {
    const target = /^checkout \((macos|limrun|expo|runcloud)\)$/.exec(job.name)?.[1];
    if (!target || !job.completedAt || job.status !== 'completed')
      throw Error('Expected a finished checkout job');
    const jobSeconds = (Date.parse(job.completedAt) - Date.parse(job.startedAt)) / 1000;
    const entry = { run: run.url, commit: run.headSha, target, conclusion: job.conclusion, jobSeconds };
    rows.push(entry);

    const dir = mkdtempSync(join(tmpdir(), 'ios-ci-'));
    try {
      try {
        gh('run', 'download', id, '-n', 'timing-' + target, '-D', dir);
      } catch (error) {
        if (job.conclusion !== 'success') continue;
        throw error;
      }
      const data = JSON.parse(readFileSync(join(dir, 'result.json'), 'utf8'));
      if (
        (!data.success && job.conclusion === 'success') ||
        data.target !== target ||
        data.commit !== run.headSha ||
        data.run !== id ||
        data.runner !== (target === 'macos' ? 'darwin' : 'linux')
      )
        throw Error('Inconsistent result');
      Object.assign(entry, {
        framework: data.framework,
        verifyInputs: data.verifyInputs,
        cases: data.cases,
        caseMs: data.caseMs,
        caseProgress: data.caseProgress,
        host: data.host,
        phasesMs: data.ms,
        elapsedMs: data.elapsedMs,
        runtime: data.runtime,
        model: data.model,
      });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
}
console.log(JSON.stringify(rows, null, 2));
