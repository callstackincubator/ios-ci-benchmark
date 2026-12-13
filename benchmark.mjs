import { ensureDaemon } from "agent-device";
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';

const remote = process.platform === 'linux';
const result = { framework: 'e2e', host: process.env.BENCH_HOST, runner: process.platform,
  run: process.env.GITHUB_RUN_ID, commit: process.env.GITHUB_SHA, ms: {}, success: false };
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
    const keywords = ["Missing hosted lease","permission","denied","requires","refused","scope","tenant","bound","plugin","mismatch","unknown","not found","not configured","no longer","not permitted","No daemon","boot failed","prepare failed","install failed","not running","unsupported","not available","not supported","unable","action","beforeAll","failed to","No matching","timed out","missing","failed","not visible","device","attach","not installed","iOS","error","reason",'leased','released','booting','prepare','runner','install','connect','disconnect','lease','session','plugin','daemon','timeout','platform','invalid','unsupported','not found','Form','field-name','field-email','shipping-pickup','payment-cash','checkbox-agree','submit-order','Order summary','Ada Lovelace chose'];
    console.error('e2e diagnostics', keywords.filter(s=>log.includes(s)), log.replace(/\x1b\[[0-9;]*m/g,"").match(/\b[A-Z]{2,}_[A-Z_]{2,}\b/g)?.slice(0,8));
    throw Error('e2e failed');
  }
  const timing = JSON.parse(readFileSync('checkout-time.json','utf8'));
  result.ms.setup = timing.start - start;
  result.ms.checkout = timing.end - timing.start;
  result.ms.cleanup = Date.now() - timing.end;
  result.success = true;
} finally {
  result.elapsedMs = Date.now() - start;
  console.log('BENCHMARK', JSON.stringify(result));
  writeFileSync('result.json', JSON.stringify(result, null, 2));
}
