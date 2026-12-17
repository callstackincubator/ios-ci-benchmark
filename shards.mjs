import { setTimeout as delay } from 'node:timers/promises';
import { spawn } from 'node:child_process';
import { copyFileSync, mkdirSync, symlinkSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const total = Number(process.env.BENCH_CASES);
const workers = Number(process.env.BENCH_WORKERS);
const target = process.env.BENCH_TARGET;
const devices = JSON.parse(process.env.BENCH_DEVICES ?? 'null');
const validLocalTotal = process.env.BENCH_SUITE === 'fixed-60'
  ? total === 60 && [4,5,6].includes(workers)
  : total === workers*3;
if (devices ? (devices.length !== workers || !validLocalTotal || target !== 'macos') : ![30,60].includes(total) || !['limrun','macos','runcloud'].includes(target) ||
    ![1,2,3,4,5,6,10].includes(workers) || total % workers ||
    (target === 'runcloud' && workers !== (total === 30 ? 3 : 5)) ||
    (target === 'macos' && workers > 4) || (total === 30 && workers > 3))
  throw Error('Unsupported suite');
const cases = total / workers;
const part = Number(process.env.BENCH_PART ?? 0);
const base = part === 2 ? total : 0;
const spacingMs = target === 'macos' && process.env.BENCH_STAGGER === 'true' ? 55000 : 0;
if (target === 'runcloud') {
  const response = await fetch('https://cloud.agent-device.dev/v1/catalog/view?platform=ios&vendor=runcloud&availability=live', {
    headers: {authorization: 'Bearer ' + process.env.AGENT_DEVICE_CLOUD_API_KEY},
    redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error('Catalog HTTP ' + response.status);
  const {data} = await response.json();
  const offers = data.filter(o=>o.vendor==='runcloud' && o.platform==='ios');
  if (!offers.length) throw Error('No matching catalog offers');
  if (offers.every(o=>o.atAccountLimit)) throw Error('Account at capacity');
  if (offers.every(o=>o.availability==='unavailable')) throw Error('No available capacity');
}
const start = Date.now();
async function shard(index) {
  if (index && spacingMs) await delay(index * spacingMs);
  const cwd = resolve('shard-' + index);
  mkdirSync(cwd);
  for (const file of ['node_modules','AgentDeviceTester.app'])
    symlinkSync(resolve(file),resolve(cwd,file),'dir');
  mkdirSync(resolve(cwd,'tests'));
  for (const file of ['benchmark.mjs','package.json','devicerouter.ts','e2e.config.ts','tests/checkout.e2e.ts'])
    copyFileSync(file,resolve(cwd,file));
  const env = {...process.env, BENCH_CASES:String(cases), BENCH_OFFSET:String(base + index*cases),
    BENCH_SESSION:'benchmark-' + index};
  if (target === 'macos') env.AGENT_DEVICE_STATE_DIR = resolve(cwd,'state');
  if (devices) env.BENCH_UDID = devices[index];
  const child = spawn(process.execPath,['benchmark.mjs'],{cwd,env,stdio:'inherit'});
  const code = await new Promise(resolve => {
    child.once('error',()=>resolve(-1));
    child.once('close',resolve);
  });
  const file = resolve(cwd,'result.json');
  const data = existsSync(file) ? JSON.parse(readFileSync(file,'utf8')) : {};
  return {...data,index,offset:base + index*cases,code,success:code===0 && data.success && data.caseMs?.length===cases};
}
const shards = await Promise.all(Array.from({length:workers},(_,i)=>shard(i)));
const success = shards.every(s=>s.success);
writeFileSync('result.json',JSON.stringify({spacingMs,part,total,workers,target,success,elapsedMs:Date.now()-start,shards},null,2));
if (!success) process.exitCode = 1;
