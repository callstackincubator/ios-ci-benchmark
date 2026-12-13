import { ensureDaemon } from "agent-device";
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const remote = process.platform === 'linux';
const result = { framework: 'e2e', target: process.env.BENCH_TARGET, host: process.env.BENCH_HOST, runner: process.platform,
  run: process.env.GITHUB_RUN_ID, commit: process.env.GITHUB_SHA, ms: {}, success: false };
rmSync('failure-code.txt', {force:true});
rmSync('cloud-time.json', {force:true});
rmSync('checkout-time.json', {force:true});
const start = Date.now();
try {
  if (remote) {
    if (!process.env.AGENT_DEVICE_CLOUD_API_KEY) throw Error('Missing CI key');
  } else {
    const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], {encoding:'utf8'}).trim();
    const ios = JSON.parse(simctl('list','runtimes','-j')).runtimes
      .filter(r => r.isAvailable && r.name.startsWith('iOS 26.'))
      .sort((a,b) => b.version.localeCompare(a.version, 'en', {numeric:true}))[0];
    if (!ios) throw Error('iOS 26 runtime required');
    result.runtime = ios.name;
    result.model = 'iPhone 16 Pro';
    process.env.BENCH_UDID = simctl('create', 'Benchmark', 'com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro', ios.identifier);

  }
  if (!remote) await ensureDaemon();
  const run = spawnSync('./node_modules/.bin/e2e', ['run'], {encoding:'utf8', timeout:720000});
  const log = run.stdout + '\n' + run.stderr;
  if (!remote) console.log(log);
  if (run.status !== 0) {
    // Never forward cloud daemon output, recordings or credentials to Actions.
    const keywords = ['error', 'did not', 'exceeded', 'timed out', 'timeout', 'deadline', 'socket', 'aborted', 'closed', 'failed', 'unexpected', 'connection', 'response', 'client', 'invalid', 'expired', 'request', 'unsupported', 'denied', 'protocol', 'permission', 'transport', 'HTTP', '401', '403', '409', '400', '502', '503', '504', '500', 'bad', 'json', 'JSON', 'unavailable', 'target', 'active', 'accessibility', 'not found', 'device', 'tree', 'too large', 'unauthorized', 'session', 'needs', 'no app', 'app is', 'argument', 'refused', 'too many', 'limit', 'action', 'reason', 'bundle', 'query', 'Ada chose', 'app.open', 'close', 'scrollUntilVisible', 'press', 'screen', 'actions', 'launch', 'relaunch', 'fill', 'capture', 'screenshot', 'swipe', 'keyboard', 'scroll', 'record', 'video', 'snapshot', 'logs', 'log ', 'wait', 'application', 'Enter', 'clear', 'tap', 'gesture', 'permission', 'status', 'reset', 'orientation', 'network', 'alert', 'setOrientation', 'performance', 'device.info', 'prepare ios-runner', 'request', 'bundle', 'session', 'boot ', 'platform', 'restarted', 'restart', 'text', "Unexpected booking","Session lookup failed","Missing Expo daemon","Missing hosted lease", "returned a lease without", "scope", "tenant", "mismatch", "No daemon", "boot failed", "not supported", "requires", "not found", "install failed", "timed out", "not visible", "attach", "leased", "released", "booting", "prepare", "runner", "install", "connect", "disconnect", "plugin", "timeout", "Form", "field-name", "field-email", "shipping-pickup", "payment-cash", "checkbox-agree", "submit-order", "Order summary", "Ada Lovelace chose"];
    if (existsSync('failure-code.txt')) console.error('Provider error', readFileSync('failure-code.txt','utf8'));
    const plain = log.replace(/\x1b\[[0-9;]*m/g, "");
    console.error("Test location", plain.match(/checkout\.e2e\.ts:\d+:\d+/g));
    console.error("Operation", plain.split("\n").filter(line=>line.includes("_FAILURE:") || line.includes("_CAPABILITY:")).map(line=>keywords.filter(k=>line.includes(k))));
    console.error('e2e diagnostics', keywords.filter(s=>log.includes(s)), log.replace(/\x1b\[[0-9;]*m/g,"").match(/\b[A-Z]{2,}_[A-Z_]{2,}\b/g)?.slice(0,8));
    throw Error('e2e failed');
  }
  const timing = JSON.parse(readFileSync('checkout-time.json','utf8'));
  result.ms.setup = timing.start - start;
  result.ms.checkout = timing.end - timing.start;
  result.ms.cleanup = Date.now() - timing.end;
  result.success = true;
} finally {
  if (remote && existsSync('cloud-time.json')) Object.assign(result.ms, JSON.parse(readFileSync('cloud-time.json','utf8')));
  result.elapsedMs = Date.now() - start;
  console.log('BENCHMARK', JSON.stringify(result));
  writeFileSync('result.json', JSON.stringify(result, null, 2));
}
