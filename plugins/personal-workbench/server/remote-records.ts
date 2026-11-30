import {createHash} from 'node:crypto';
import {remoteRecordKey,type Observation} from '../shared/fleet';
import {classify,closeout,validateAnnotation,type Annotation,type Task} from '../shared/model';
import {Store} from './store';
/** Observations are read through the app's existing host connection, not a new daemon connection. */
export class RemoteRecords {
 constructor(private store:Store){}
 async read(o:Observation):Promise<Task>{
  const revision=createHash('sha256').update(JSON.stringify([o.hostId,o.id,o.lastUserMessageAt,o.source,o.reply])).digest('hex').slice(0,24);
  const record=await this.store.read(remoteRecordKey(o.hostId,o.id,revision));
  const state=classify({...o,accepted:record.annotation.accepted});
  const task:Task={...o,revision,...record,...state,...closeout(o.reply,state)};
  while(Buffer.byteLength(JSON.stringify(task))>110000&&task.reply.length){task.reply=task.reply.slice(Math.ceil(task.reply.length/4));task.warning='回复因传输大小限制仅展示末尾，请打开原会话核查';}
  return task;
 }
 async save(input:{observation:Observation;revision:string;version:number;annotation:Annotation}):Promise<Task>{
  const task=await this.read(input.observation);
  if(task.revision!==input.revision)throw new Error('远程会话已产生新内容，请重新核查；本次未保存');
  if(input.observation.warning)throw new Error('远程来源不完整，无法保存验收；请先恢复读取');
  validateAnnotation(input.annotation,task.bucket);
  const record=await this.store.write(remoteRecordKey(input.observation.hostId,task.id,task.revision),input.version,input.annotation);
  return {...task,...record,...(input.annotation.accepted?{bucket:'accepted' as const,reason:'你已验收这一主机上的当前版本'}:task.bucket==='accepted'?{bucket:'review' as const,reason:'已撤销本轮验收'}:{})};
 }
}
