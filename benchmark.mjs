import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const remote = process.platform === 'linux';
const result = { host: process.env.BENCH_HOST, runner: process.platform, run: process.env.GITHUB_RUN_ID, commit: process.env.GITHUB_SHA, ms: {} };
const cli = './node_modules/.bin/agent-device';
function measure(name, args) {
  const start = performance.now();
  try {
    const output = execFileSync(cli, [...args, '--json'], {timeout: 180000, encoding:'utf8', stdio:'pipe'});
    return JSON.parse(output);
  } catch (error) {
    // Keep cloud URLs, session identifiers and raw CLI responses out of public logs.
    let reason = 'command failed';
    try { reason = JSON.parse(error.stdout).error.code; } catch {}
    console.error(name, /^[A-Z_0-9]+$/i.test(reason) ? reason : 'failed');
    if (!remote) console.error(error.stdout?.slice(-1800), error.stderr?.slice(-800));
    process.exitCode = 1;
    throw new Error(name + ' failed');
  } finally {
    result.ms[name] = Math.round(performance.now() - start);
    console.log(name, result.ms[name], 'ms');
  }
}
const start = performance.now();
try {
  if (remote) {
    if (!process.env.AGENT_DEVICE_CLOUD_API_KEY) throw new Error('Missing CI key');
    measure('connect', ['connect','cloud','--platform','ios','--vendor','limrun','--device','iphone','--os','iOS 26','--max-minutes','5']);
  } else {
    measure('prepare', ['prepare','ios-runner','--platform','ios','--device','iPhone 16 Pro']);
  }
  const local = remote ? [] : ['--platform','ios','--device','iPhone 16 Pro'];
  measure('install', ['install','./AgentDeviceTester.app', ...local]);
  measure('checkout', ['replay','checkout.ad','--keep-session', ...local]);
  result.passed = true;
} finally {
  try {
    if (remote && process.env.AGENT_DEVICE_CLOUD_API_KEY) measure('disconnect', ['disconnect']);
    if (!remote && result.ms.checkout) measure('close', ['close']);
  } finally {
    result.elapsedMs = Math.round(performance.now() - start);
    result.success = !!result.passed && !process.exitCode;
    console.log('BENCHMARK', JSON.stringify(result));
    writeFileSync('result.json', JSON.stringify(result, null, 2));
  }
}
