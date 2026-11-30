import {createPaseoClient} from '@getpaseo/client';
import {DaemonClient} from '@getpaseo/client/internal/daemon-client';
import {writeFile} from 'node:fs/promises';
import {RemoteReader} from '../client/remote-reader';
import {taskSchema} from '../shared/model';
const api=createPaseoClient({url:'ws://127.0.0.1:6767/ws',reconnect:{enabled:false},connectTimeoutMs:10000});
const rpc=new DaemonClient({url:'ws://127.0.0.1:6767/ws',clientId:'personal-workbench-fleet-check',clientType:'cli',reconnect:{enabled:false},connectTimeoutMs:10000});
try{
 await Promise.all([api.connect(),rpc.connect()]);
 const reader=new RemoteReader(async observation=>taskSchema.parse(await rpc.invokePluginRpc('personal-workbench','workbench.remote.read',observation)));
 const start=Date.now();const board=await reader.board(api,{id:'srv_NwyF8Vw7iQ23',label:'本机只读检查'});
 const candidate=board.tasks.find(t=>t.status==='idle'&&!t.warning);const detail=candidate?await reader.detail(api,{id:'srv_NwyF8Vw7iQ23',label:'本机只读检查'},candidate.id):null;
 const report={checkedAt:new Date().toISOString(),mode:'Read-only real local host through aggregation reader + installed remote.read RPC; no record writes',count:board.tasks.length,elapsedMs:Date.now()-start,readFailures:board.tasks.filter(t=>t.warning.includes('失败')).length,detailHasSource:!!detail?.source,scoped:board.tasks.every(t=>t.hostId==='srv_NwyF8Vw7iQ23'),realMultipleHostsVerified:false};
 await writeFile('artifacts/fleet/host-read.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await Promise.all([api.close(),rpc.close()]);}
