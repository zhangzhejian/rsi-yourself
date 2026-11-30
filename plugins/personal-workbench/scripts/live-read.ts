import {createPaseoClient} from '@getpaseo/client';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Service} from '../server/service';
import {Store} from '../server/store';
const dir=await mkdtemp(join(tmpdir(),'workbench-live-'));
const client=createPaseoClient({url:'ws://127.0.0.1:6767/ws',reconnect:{enabled:false},connectTimeoutMs:10000});
try{await client.connect();const service=new Service(new Store(join(dir,'reviews.json')));const start=Date.now();const board=await service.board(client);const detail=board.tasks.find(t=>t.status==='idle');const selected=detail?await service.detail(client,detail.id):null;const report={checkedAt:new Date().toISOString(),mode:'read-only',count:board.tasks.length,truncated:board.truncated,elapsedMs:Date.now()-start,replyReadFailures:board.tasks.filter(t=>t.warning.includes('失败')).length,buckets:board.tasks.reduce((a,t)=>(a[t.bucket]=(a[t.bucket]||0)+1,a),{} as Record<string,number>),detailRead:!!selected,detailHasSource:!!selected?.source,workspaceLinked:board.tasks.filter(t=>t.workspaceId).length,workspaceMetadataMissing:board.tasks.filter(t=>t.workspaceMetadataMissing).length,withLabels:board.tasks.filter(t=>t.workspaceLabels?.length).length,payloadBytes:Buffer.byteLength(JSON.stringify(board))};await writeFile(process.env.WORKBENCH_LIVE_REPORT||'artifacts/live-read.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));}finally{await client.close();await rm(dir,{recursive:true,force:true});}
