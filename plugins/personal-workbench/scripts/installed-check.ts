import {DaemonClient} from '@getpaseo/client/internal/daemon-client';
import {mkdir,writeFile} from 'node:fs/promises';
import {boardSchema,taskSchema} from '../shared/model';
import {preferencesSchema} from '../shared/views';
const rpc=new DaemonClient({url:'ws://127.0.0.1:6767/ws',clientId:'personal-workbench-install-check',clientType:'cli',reconnect:{enabled:false},connectTimeoutMs:10000});
try{
 await rpc.connect();
 const board=boardSchema.parse(await rpc.invokePluginRpc('personal-workbench','workbench.board',{}));
 const preferences=preferencesSchema.parse(await rpc.invokePluginRpc('personal-workbench','workbench.preferences.read',{}));
 const candidate=board.tasks.find(t=>t.bucket==='decision')??board.tasks.find(t=>t.bucket==='action');
 const detail=candidate?taskSchema.parse(await rpc.invokePluginRpc('personal-workbench','workbench.detail',{id:candidate.id})):null;
 if(candidate&&!detail?.decisionContext)throw Error('Installed plugin did not return decision context');
 const report={checkedAt:new Date().toISOString(),mode:'installed plugin RPC, read-only; no user records or messages written',tasks:board.tasks.length,truncated:board.truncated,preferencesReadable:true,preferencesVersion:preferences.version,decisionDetailRead:!!detail,hasOriginal:!!detail?.decisionContext?.original,hasRequest:!!detail?.decisionContext?.request,hasQuestion:!!detail?.decisionContext?.question,options:detail?.decisionContext?.options.length??0,hasSource:!!detail?.source};
 await mkdir('artifacts/installed-0.6',{recursive:true});await writeFile('artifacts/installed-0.6/rpc-check.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await rpc.close();}
