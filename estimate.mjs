// Scenario calculator, independent of runner discounts and actual settlement receipts.
import { parseArgs } from 'node:util';
const {values} = parseArgs({options:{
  'job-seconds': {type:'string'},
  'device-seconds': {type:'string'},
  'device-rate': {type:'string'},
  'device-unit': {type:'string'},
  'runner-unit': {type:'string'},
}});
const job = Number(values['job-seconds']);
const device = Number(values['device-seconds']);
const rate = Number(values['device-rate']);
const runnerUnit = values['runner-unit'];
const deviceUnit = values['device-unit'];
if (![job,device,rate].every(x=>Number.isFinite(x) && x>0) || device > job ||
    ![runnerUnit,deviceUnit].every(unit=>['minute','second'].includes(unit))) {
  console.error('Usage: node estimate.mjs --job-seconds 90 --device-seconds 50 --device-rate 0.08 --device-unit minute --runner-unit minute');
  process.exit(1);
}
const minutes = (s,unit) => unit==='minute' ? Math.ceil(s/60) : Math.ceil(s)/60;
const usd = n => +n.toFixed(6);
const linux = minutes(job,runnerUnit)*0.004;
const sim = minutes(device,deviceUnit)*rate;
console.log(JSON.stringify({
  scenario:values, linuxUsd:usd(linux), simulatorUsd:usd(sim), totalUsd:usd(sim+linux)
},null,2));
