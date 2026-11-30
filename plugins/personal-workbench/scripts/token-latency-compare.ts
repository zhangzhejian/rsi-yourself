import {startTokenPoller} from '../client/token-poller';
import {tokenLive,tokenSnapshot} from '../preview/token-fixtures';
import {writeFile,mkdir} from 'node:fs/promises';
const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
const bridge={live:async()=>{await wait(20);return tokenLive('local',30);},snapshot:async()=>{await wait(650);return tokenSnapshot('local','30d');}};
await mkdir('artifacts/token-latency/optimized',{recursive:true});
const samples=[];
for(let i=0;i<3;i++){
 const start=performance.now();await Promise.all([bridge.snapshot(),bridge.live()]);const beforeMs=Math.round(performance.now()-start);
 const begin=performance.now();let stop=()=>{};const afterMs=await new Promise<number>(resolve=>{stop=startTokenPoller({bridge:()=>bridge,clock:{utcOffsetMinutes:480},range:'30d',windowMinutes:30,onLive:()=>resolve(Math.round(performance.now()-begin)),onSnapshot:()=>{},onError:()=>{}});});stop();await wait(660);samples.push({beforeMs,afterMs});
}
const report={scope:'Controlled first-live-publication experiment, not real remote end-to-end latency',input:{liveMs:20,snapshotMs:650},samples};await writeFile('artifacts/token-latency/optimized/comparison.json',JSON.stringify(report,null,2));console.log(report);
