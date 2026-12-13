import { checkout } from './checkout.mjs';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const remote = process.platform === 'linux';
const result = { host: process.env.BENCH_HOST, runner: process.platform, run: process.env.GITHUB_RUN_ID, commit: process.env.GITHUB_SHA, ms: {} };
const cli = './node_modules/.bin/agent-device';
function measure(name, args) {
  const start = performance.now();
  try {
    const output = execFileSync(cli, [...args, '--json'], {timeout: name === 'prepare' ? 465000 : 180000, encoding:'utf8', stdio:'pipe'});
    return JSON.parse(output);
  } catch (error) {
    // Keep cloud URLs, session identifiers and raw CLI responses out of public logs.
    let reason = 'command failed';
    try {
      const e = JSON.parse(error.stdout).error;
      reason = e.code;
      const detail = e.details?.reason;
      if (/^[a-z0-9_-]{1,60}$/.test(detail ?? '')) console.error('Reason:', detail);
      if (Number.isInteger(e.details?.line)) console.error('Script line:',e.details.line);
      if (remote && name.startsWith('step')) {
        const terms = ['plugin','session','platform','target','requires','not supported','app','bundle','file','path','flag','wait','timeout','open','selector','missing','replay','cloud','device','script','driver','provider','connect','local','remote','context','command','lease','daemon','invalid','unsupported','ios','not found','argument'];
        console.error('Diagnostic categories:',terms.filter(t => e.message?.toLowerCase().includes(t)));
      }
    } catch {}
    console.error(name, error.code, error.signal, /^[A-Z_0-9]+$/i.test(reason) ? reason : 'failed');
    if (!remote) console.error(error.stdout?.slice(-1800), error.stderr?.slice(-800));
    process.exitCode = 1;
    throw new Error(name + ' failed');
  } finally {
    result.ms[name] = Math.round(performance.now() - start);
    console.log(name, result.ms[name], 'ms');
  }
}
const start = performance.now();
let local = [];
try {
  if (remote) {
    if (!process.env.AGENT_DEVICE_CLOUD_API_KEY) throw new Error('Missing CI key');
    measure('connect', ['connect','cloud','--platform','ios','--vendor','limrun','--device','iphone','--os','iOS 26','--max-minutes','5']);
  } else {
    const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], {encoding:'utf8'}).trim();
    const ios = JSON.parse(simctl('list','runtimes','-j')).runtimes
      .filter(r => r.isAvailable && r.name.startsWith('iOS 26.'))
      .sort((a,b) => b.version.localeCompare(a.version, 'en', {numeric:true}))[0];
    if (!ios) throw new Error('iOS 26 runtime required');
    result.runtime = ios.name;
    result.model = 'iPhone 16 Pro';
    const id = simctl('create', 'Benchmark', 'com.apple.CoreSimulator.SimDeviceType.iPhone-16-Pro', ios.identifier);
    local = ['--platform','ios','--udid',id];
    result.ms.provision = Math.round(performance.now() - start);
    measure('boot', ['boot', ...local,'--timeout','150000']);
  }
  measure('install', ['install','./AgentDeviceTester.app', ...local]);
  if (!remote) measure('prepare', ['prepare','ios-runner', ...local,'--timeout','420000']);
  const checkoutStart = performance.now();
  try {
    checkout.forEach((args, i) => measure('step'+(i+1)+'-'+args[0], i === 0 ? [...args,...local] : args));
  } finally {
    result.ms.checkout = Math.round(performance.now() - checkoutStart);
  }
  result.passed = true;
} finally {
  try {
    if (remote && process.env.AGENT_DEVICE_CLOUD_API_KEY) measure('disconnect', ['disconnect']);
    if (!remote && result.ms.checkout) measure('close', ['close','com.callstack.agentdevicelab',...local]);
  } finally {
    result.elapsedMs = Math.round(performance.now() - start);
    result.success = !!result.passed && !process.exitCode;
    console.log('BENCHMARK', JSON.stringify(result));
    writeFileSync('result.json', JSON.stringify(result, null, 2));
  }
}
