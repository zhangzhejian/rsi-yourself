import {DaemonClient} from '@getpaseo/client/internal/daemon-client';
import {writeFile} from 'node:fs/promises';
import {boardSchema} from '../shared/model';
const client=new DaemonClient({url:'ws://127.0.0.1:6767/ws',clientId:'personal-workbench-subscription-check',clientType:'cli',reconnect:{enabled:false},connectTimeoutMs:10000});
await client.connect();
let subscription:ReturnType<typeof client.observePluginRpc>|undefined;
let timer:ReturnType<typeof setTimeout>|undefined;
try{
 let received=0;let eventResolve=()=>{};let rejectEvent=(e:unknown)=>{};
 const firstEvent=new Promise<void>((resolve,reject)=>{eventResolve=resolve;rejectEvent=reject;});
 subscription=client.observePluginRpc('personal-workbench','workbench.changes',{enabled:true,retry:0,host:'local'});
 subscription.subscribe({snapshot:()=>{},update:message=>{if(message.type==='plugin.rpc.event'){received++;eventResolve();}},error:rejectEvent});
 timer=setTimeout(()=>rejectEvent(new Error('No subscription event within 10 seconds')),10000);
 await subscription.ready;await firstEvent;clearTimeout(timer);
 const start=Date.now();const board=boardSchema.parse(await client.invokePluginRpc('personal-workbench','workbench.board',{}));
 const report={checkedAt:new Date().toISOString(),plugin:'personal-workbench',subscriptionReady:true,eventsReceived:received,boardCount:board.tasks.length,boardRpcMs:Date.now()-start,mode:'read-only; no agent messages or user record writes'};
 await writeFile('artifacts/realtime/host-subscription.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{if(timer)clearTimeout(timer);await subscription?.release();await client.close();}
