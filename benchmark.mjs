import { ensureDaemon } from 'agent-device';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const remote = process.platform === 'linux';
const result = {
  framework: 'e2e',
  verifyInputs: process.env.BENCH_VERIFY_INPUTS === 'true',
  cases: Number(process.env.BENCH_CASES ?? 1),
  target: process.env.BENCH_TARGET,
  host: process.env.BENCH_HOST,
  runner: process.platform,
  run: process.env.GITHUB_RUN_ID,
  commit: process.env.GITHUB_SHA,
  ms: {},
  success: false,
};
rmSync('failure-code.txt', { force: true });
rmSync('cloud-time.json', { force: true });
rmSync('checkout-time.json', { force: true });
const start = Date.now();
try {
  if (remote) {
    if (!process.env.AGENT_DEVICE_CLOUD_API_KEY) throw Error('Missing CI key');
  } else if (process.env.BENCH_DEVICES && process.env.BENCH_UDID) {
    await ensureDaemon();
  } else {
    const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8' }).trim();
    const ios = JSON.parse(simctl('list', 'runtimes', '-j'))
      .runtimes.filter((r) => r.isAvailable && r.name.startsWith('iOS 26.'))
      .sort((a, b) => b.version.localeCompare(a.version, 'en', { numeric: true }))[0];
    if (!ios) throw Error('iOS 26 runtime required');
    result.runtime = ios.name;
    result.model = 'iPhone 16 Pro';
    process.env.BENCH_UDID = simctl(
      'create',
      process.env.BENCH_SESSION ?? 'Benchmark',
      'com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro',
      ios.identifier,
    );
    if (process.env.BENCH_PREBOOT === 'true') {
      const boot = Date.now();
      execFileSync('xcrun', ['simctl', 'bootstatus', process.env.BENCH_UDID, '-b'], {
        timeout: 300000, stdio: 'ignore',
      });
      result.ms.boot = Date.now() - boot;
    }
    await ensureDaemon();
  }
  const run = spawnSync('./node_modules/.bin/e2e', ['run'], { encoding: 'utf8', timeout: Number(result.cases) > 30 ? 1800000 : 1080000 });
  const log = run.stdout + '\n' + run.stderr;
  if (!remote) console.log(log);
  const events = existsSync('checkout-time.json')
    ? readFileSync('checkout-time.json', 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line))
    : [];
  if (process.env.BENCH_BARRIER) result.windows = events.filter(e=>e.stage==='verified').map(e=>[e.start,e.end]);
  const timings = events.filter((e) => e.stage === 'verified');
  result.caseProgress = Array.from({ length: result.cases }, (_, index) => {
    const event = events.findLast((e) => e.index === index);
    return {
      case: index + 1,
      stages: events.filter((e) => e.index === index).map((e) => e.stage),
      stage: event?.stage ?? 'not-started',
      elapsedMs: event ? event.end - event.start : null,
    };
  });
  if (run.status !== 0) {
    // Never forward cloud daemon output, recordings or credentials to Actions.
    const keywords = [
      'connect',
      'install',
      'leased',
      'released',
      'booting',
      'prepare',
      'snapshot',
      'keyboard',
      'not supported',
      'deadline',
      'timed out',
      'session',
      'daemon',
      'Missing hosted lease',
      'Unexpected booking',
      'Missing Expo daemon',
      'Session lookup failed',
      'Order summary',
    ];
    if (existsSync('failure-code.txt'))
      console.error('Provider error', readFileSync('failure-code.txt', 'utf8'));
    const plain = log.replace(/\x1b\[[0-9;]*m/g, '');
    console.error('Test location', plain.match(/checkout\.e2e\.ts:\d+:\d+/g));
    console.error(
      'Operation',
      plain
        .split('\n')
        .filter((line) => line.includes('_FAILURE:') || line.includes('_CAPABILITY:'))
        .map((line) => keywords.filter((k) => line.includes(k))),
    );
    console.error(
      'e2e diagnostics',
      keywords.filter((s) => log.includes(s)),
      plain.match(
        /\b(?:ENGINE_FAILURE|UNSUPPORTED_CAPABILITY|ASSERTION_FAILED|LOCATOR_NOT_FOUND|ACTION_FAILED|TIMEOUT)\b/g,
      ),
    );
    throw Error('e2e failed');
  }
  if (
    timings.length !== result.cases ||
    timings.some((t, i) => t.index !== i || t.end <= t.start || (i && t.start < timings[i - 1].end))
  )
    throw Error('Incomplete or overlapping checkout cases');
  result.caseMs = timings.map((t) => t.end - t.start);
  result.ms.setup = timings[0].start - start;
  result.ms.checkout = timings.at(-1).end - timings[0].start;
  result.ms.cleanup = Date.now() - timings.at(-1).end;
  result.success = true;
} finally {
  if (remote && existsSync('cloud-time.json'))
    Object.assign(result.ms, JSON.parse(readFileSync('cloud-time.json', 'utf8')));
  result.elapsedMs = Date.now() - start;
  console.log('BENCHMARK', JSON.stringify(result));
  writeFileSync('result.json', JSON.stringify(result, null, 2));
}
