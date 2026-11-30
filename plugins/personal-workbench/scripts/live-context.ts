import {createPaseoClient} from '@getpaseo/client';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';
import {Service} from '../server/service';import {Store} from '../server/store';
const dir=await mkdtemp(join(tmpdir(),'context-read-')),client=createPaseoClient({url:'ws://127.0.0.1:6767/ws',reconnect:{enabled:false},connectTimeoutMs:10000});
try{await client.connect();const service=new Service(new Store(join(dir,'reviews.json'))),board=await service.board(client),samples=[];
 for(const task of board.tasks.filter(t=>['decision','action'].includes(t.bucket)).slice(0,5)){const detail=await service.detail(client,task.id),c=detail.decisionContext;samples.push({hasContext:!!c,original:!!c?.original,request:!!c?.request,progress:!!c?.progress,why:!!c?.why,question:!!c?.question,kind:c?.kind,options:c?.options.length??0,steps:c?.steps.length??0,recommendation:!!c?.recommendation,waiting:!!c?.waiting,payloadBytes:Buffer.byteLength(JSON.stringify(detail))});}
 const report={mode:'read-only; no messages or user records written',checkedAt:new Date().toISOString(),loaded:board.tasks.length,truncated:board.truncated,samples};await mkdir('artifacts/decision-context',{recursive:true});await writeFile('artifacts/decision-context/live-read.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await client.close();await rm(dir,{recursive:true,force:true});}
