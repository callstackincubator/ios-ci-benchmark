import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdirSync, writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { cpus, totalmem } from 'node:os';
import { resolve } from 'node:path';

const workers = Number(process.env.BENCH_WORKERS);
if (process.platform !== 'darwin' || process.env.GITHUB_ACTIONS !== 'true' || ![2,3,4,5,6,7,8].includes(workers))
  throw Error('Run only on disposable macOS workers');
const fixed = process.env.BENCH_SUITE === 'fixed-60';
if (fixed && ![4,5,6].includes(workers)) throw Error('Unsupported fixed-work split');
const total = fixed ? 60 : workers * 3;
const mode = process.env.BENCH_MODE;
if (!['full','slim'].includes(mode)) throw Error('Invalid mode');
const home = mkdtempSync('/tmp/ios-ci-');
const cmd = resolve('tools/node_modules/.bin/simlock');
const run = async (...args) => (await promisify(execFile)(cmd,args,{
  env:{...process.env,SIMLOCK_HOME:home},timeout:600000,
})).stdout;
writeFileSync(home+'/config.json',JSON.stringify({
  drivers:{ios:{deviceSet:'default'}},
  capacity:{strategy:'fixed',config:{maxRunning:workers,ios:{maxDevices:workers,maxRunning:workers}}},
  warmPool:{enabled:false},update:{check:false}
}));
const start = Date.now();
const result = {workers,total,mode,run:process.env.GITHUB_RUN_ID,commit:process.env.GITHUB_SHA,
  ram:totalmem(),version:'0.11.0',leases:[],samples:[],success:false};
const save = ()=>writeFileSync('probe.json',JSON.stringify(result,null,2));
const leases=[];
const devices=[];
let previous;
function sample() {
  const ticks=cpus().reduce((s,c)=>[s[0]+c.times.idle,s[1]+Object.values(c.times).reduce((a,b)=>a+b)], [0,0]);
  const vm=execFileSync('vm_stat',{encoding:'utf8'});
  const pages=label=>Number(vm.split('\n').find(l=>l.startsWith(label+':'))?.split(':')[1].trim().replace('.',''));
  const pageSize=Number(vm.match(/page size of (\d+)/)?.[1]);
  const cpu=previous?100*(1-(ticks[0]-previous[0])/(ticks[1]-previous[1])):null;
  previous=ticks;
  result.samples.push({ms:Date.now()-start,cpu,compressed:pages('Pages occupied by compressor')*pageSize,
    used:(pages('Pages active')+pages('Pages wired down')+pages('Pages occupied by compressor'))*pageSize});
  save();
}
sample();
const timer=setInterval(sample,5000);
try {
  await run('status','--json');
  const grants=await Promise.allSettled(Array.from({length:workers},async(_,i)=>{
    const grant=JSON.parse(await run('lease','--platform','ios','--device','iPhone 16 Pro','--os','>=26 <27',
      '--mode',mode,'--agent-id','ci-'+i,'--detach','--ttl','30m','--timeout','9m'));
    leases.push(grant.lease.id);
    const d=grant.device;
    result.leases.push({index:i,ms:Date.now()-start,mode:d.mode,os:d.spec.osVersion,model:d.spec.model});
    save();
    if(d.mode!==mode || d.physical || !d.driverDeviceId || grant.environment.SIMLOCK_IOS_DEVICE_SET)
      throw Error('Unexpected lease mode or device set');
    devices[i]=d.driverDeviceId;
  }));
  for (const g of grants) if(g.status==='rejected') console.error(g.reason.message.slice(-700));
  if(new Set(devices.filter(Boolean)).size!==workers) throw Error('Incomplete device set');
  result.readyMs=Date.now()-start;
  mkdirSync('barrier');
  const outcome=await promisify(execFile)(process.execPath,['shards.mjs'],{
    env:{...process.env,BENCH_CASES:String(total),BENCH_TARGET:'macos',BENCH_HOST:'blacksmith',
      BENCH_DEVICES:JSON.stringify(devices),BENCH_BARRIER:resolve('barrier')},maxBuffer:8000000
  }).catch(e=>e);
  if(outcome.code) console.error(outcome.stdout?.slice(-1800),outcome.stderr?.slice(-500));
  result.tests=JSON.parse(readFileSync('result.json','utf8'));
  result.success=result.tests.success;
  if(!result.success) process.exitCode=1;
} finally {
  clearInterval(timer);
  result.durationMs=Date.now()-start;
  save();
  await Promise.all(leases.map(id=>run('release',id).catch(()=>console.warn('Lease cleanup failed'))));
}
