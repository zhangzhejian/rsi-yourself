import {readDecisionContext} from '../shared/decision-context';
import {WorkspaceReader} from '../shared/workspace';
import {namesFromMessages} from '../shared/names';
import type {PaseoApi} from '@getpaseo/client';
import {observationSchema,type Observation} from '../shared/fleet';
import {buckets,type Board,type Task} from '../shared/model';
type Api=PaseoApi;
type Agent=Awaited<ReturnType<Api['agents']['list']>>['entries'][number]['agent'];
export async function bounded<T>(work:Promise<T>,ms=12000):Promise<T>{let timer:ReturnType<typeof setTimeout>|undefined;try{return await Promise.race([work,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('主机响应超时，请稍后重试')),ms);})]);}finally{if(timer)clearTimeout(timer);}}
export type ObservationCache=Map<string,{stamp:string;time:number;observation:Observation}>;
export class RemoteReader {
 private workspaces=new Map<string,WorkspaceReader>();
 constructor(private hydrate:(o:Observation)=>Promise<Task>,private cache:ObservationCache=new Map()){}
 private async observe(api:Api,host:{id:string;label:string},agent:Agent,force=false):Promise<Observation>{
  let reader=this.workspaces.get(host.id);if(!reader){reader=new WorkspaceReader();this.workspaces.set(host.id,reader);}
  const workspace=await reader.read(api,agent.workspaceId);
  const key=JSON.stringify([host.id,agent.id]),stamp=JSON.stringify([agent.workspaceId,agent.status,agent.lastUserMessageAt,agent.attentionTimestamp,agent.updatedAt,agent.attentionReason,agent.backgroundWork,agent.title,agent.cwd,agent.provider,agent.pendingPermissions]);
  let cached=this.cache.get(key);
  if(!force&&cached?.stamp===stamp&&Date.now()-cached.time<300000)return {...cached.observation,hostLabel:host.label,...workspace};
  const o:Observation={...workspace,hostId:host.id,hostLabel:host.label.slice(0,300),id:agent.id,title:(agent.title||'未命名任务').slice(0,500),workspace:agent.cwd.slice(0,3000),provider:agent.provider,status:agent.status,updatedAt:agent.updatedAt,lastUserMessageAt:agent.lastUserMessageAt,permission:agent.attentionReason==='permission'||('pendingPermissions' in agent&&Array.isArray(agent.pendingPermissions)&&agent.pendingPermissions.length>0),error:agent.attentionReason==='error',background:(agent.backgroundWork?.runningCount??agent.backgroundWork?.count??0)>0,reply:'',source:'',warning:''};
  const running=['running','initializing'].includes(agent.status);
  Object.assign(o,namesFromMessages(agent.title||'',[],cached?.observation.titleOrigin==='first-request'?[cached.observation.title]:[]));
  if(running&&cached?.observation.lastUserMessageAt===agent.lastUserMessageAt){o.taskTitle=cached.observation.taskTitle;o.taskTitleOrigin=cached.observation.taskTitleOrigin;}
  if(!running||!cached||cached.observation.lastUserMessageAt!==agent.lastUserMessageAt)try{
   const page=await bounded(api.agents.ref(agent.id).timeline.refetch({direction:'tail',limit:60}));
   const rows=[...page.entries].sort((a,b)=>a.seqStart-b.seqStart),start=rows.findLastIndex(row=>row.item.type==='user_message');
   let initial=cached?.observation.titleOrigin==='first-request'?[cached.observation.title]:[];
   if(!agent.title?.trim()&&!initial.length){try{const head=await bounded(api.agents.ref(agent.id).timeline.refetch({direction:'after',cursor:{epoch:page.epoch,seq:0},limit:20}));if(!head.gap&&!head.staleCursor&&!head.hasOlder)initial=head.entries.filter(r=>r.item.type==='user_message').map(r=>r.item.type==='user_message'?r.item.text:'');}catch{}}
   Object.assign(o,namesFromMessages(agent.title||'',rows.filter(r=>r.item.type==='user_message').map(r=>r.item.type==='user_message'?r.item.text:''),initial));
   if(o.taskTitleOrigin==='session'&&cached?.observation.lastUserMessageAt===agent.lastUserMessageAt&&cached.observation.taskTitleOrigin&&cached.observation.taskTitleOrigin!=='session'){o.taskTitle=cached.observation.taskTitle;o.taskTitleOrigin=cached.observation.taskTitleOrigin;}
   const latest=rows.slice(start+1).filter(row=>row.item.type==='assistant_message'&&(!agent.lastUserMessageAt||Date.parse(row.timestamp)>=Date.parse(agent.lastUserMessageAt))).at(-1);
   if(!running&&latest&&latest.item.type==='assistant_message'){o.reply=latest.item.text.slice(-24000);if(latest.item.text.length>24000)o.warning='来源回复超过 24000 字，当前仅保留末尾；请打开原会话核查';o.source=`${agent.id} · ${latest.timestamp} · seq ${latest.seqStart}–${latest.seqEnd}`;}else if(!running)o.warning='最近 60 条记录未找到当前轮回复；请打开来源主机的会话核查';
   if(force)o.decisionContext=await readDecisionContext({rows,latestSeq:latest?.seqStart,lastUserMessageAt:agent.lastUserMessageAt,running,epoch:page.epoch,notes:page.gap||page.staleCursor?['末尾记录存在缺口，当前上下文可能不完整。']:[],head:()=>api.agents.ref(agent.id).timeline.refetch({direction:'after',cursor:{epoch:page.epoch,seq:0},limit:40})});
  }catch{o.warning='远程会话记录读取失败，状态不代表任务完成';}
  o.title=o.title.slice(0,500);observationSchema.parse(o);this.cache.set(key,{stamp,time:o.warning?0:Date.now(),observation:o});if(this.cache.size>200)this.cache.delete(this.cache.keys().next().value!);return o;
 }
 async observation(api:Api,host:{id:string;label:string},id:string){const snapshot=await bounded(api.agents.ref(id).refresh());if(!snapshot)throw new Error('来源主机上的会话已不可用');return this.observe(api,host,snapshot.agent,true);}
 async detail(api:Api,host:{id:string;label:string},id:string){const observation=await this.observation(api,host,id);const task=await this.hydrate({...observation,decisionContext:undefined});return {...task,decisionContext:observation.decisionContext};}
 async board(api:Api,host:{id:string;label:string},cancelled:()=>boolean=()=>false,onProgress?:(board:Board)=>void):Promise<Board>{
  const page=await bounded(api.agents.list({filter:{includeArchived:false},sort:[{key:'updated_at',direction:'desc'}],page:{limit:60},timeout:10000}));
  let index=0,failed=false;const tasks:Task[]=[],deadline=Date.now()+25000;
  try{await Promise.all(Array.from({length:4},async()=>{while(index<page.entries.length&&!cancelled()&&!failed&&Date.now()<deadline){const agent=page.entries[index++].agent;const observation=await this.observe(api,host,agent);if(cancelled()||failed)return;tasks.push(await bounded(this.hydrate({...observation,decisionContext:undefined})));if(!cancelled()&&!failed)onProgress?.({tasks:tasks.map(t=>({...t,decisionContext:undefined,reply:''})),fetchedAt:new Date().toISOString(),truncated:true,warning:`正在读取会话：${tasks.length}/${page.entries.length}，已读到的任务先显示`});}}));}catch(error){failed=true;throw error;}
  if(cancelled())throw new Error('主机读取已取消');
  const truncated=page.pageInfo.hasMore||tasks.length<page.entries.length;
  tasks.sort((a,b)=>buckets.indexOf(a.bucket)-buckets.indexOf(b.bucket)||b.updatedAt.localeCompare(a.updatedAt));
  return {tasks:tasks.map(t=>({...t,decisionContext:undefined,reply:''})),fetchedAt:new Date().toISOString(),truncated,warning:truncated?'仅展示本次已读取的最近会话（最多 60 个）；后续同步继续补齐':''};
 }
}
