import {readDecisionContext,type DecisionContext} from '../shared/decision-context';
import {WorkspaceReader} from '../shared/workspace';
import {namesFromMessages,type TaskNames} from '../shared/names';
import {createHash} from 'node:crypto';
import type {PluginHandlerContext} from '@getpaseo/plugin/server';
import {classify,closeout,validateAnnotation,emptyAnnotation,type Annotation,type Board,type Task,buckets} from '../shared/model';
import {Store} from './store';
type Api=PluginHandlerContext['paseo'];
type Agent=Awaited<ReturnType<Api['agents']['list']>>['entries'][number]['agent'];
const hash=(s:string)=>createHash('sha256').update(s).digest('hex').slice(0,24);
export class Service {
  private workspaces=new WorkspaceReader();
  private names=new Map<string,{userAt:string|null;value:TaskNames}>();
  private replies=new Map<string,{decisionContext?:DecisionContext;stamp:string;at:number;reply:string;source:string;warning:string}>();
  constructor(private store:Store){}
  invalidate(id:string){this.replies.delete(id);}
  async task(api:Api,agent:Agent,force=false):Promise<Task>{
    const stamp=JSON.stringify([agent.lastUserMessageAt,agent.status,agent.attentionTimestamp,agent.updatedAt]);
    let observation=this.replies.get(agent.id);
    const running=['running','initializing'].includes(agent.status);
    const previousNames=this.names.get(agent.id);let names=previousNames?.userAt===agent.lastUserMessageAt?previousNames.value:namesFromMessages(agent.title||'',[],previousNames?.value.titleOrigin==='first-request'?[previousNames.value.title]:[]);
    if(force||!observation||observation.stamp!==stamp||Date.now()-observation.at>300000){
      observation={stamp,at:Date.now(),reply:'',source:'',warning:''};
      if(!running||!previousNames||previousNames.userAt!==agent.lastUserMessageAt)try{
        const page=await api.agents.ref(agent.id).timeline.refetch({direction:'tail',limit:60});
        const rows=[...page.entries].sort((a,b)=>a.seqStart-b.seqStart);
        let initial:string[]=previousNames?.value.titleOrigin==='first-request'?[previousNames.value.title]:[];
        if(!agent.title?.trim()&&!initial.length){try{const head=await api.agents.ref(agent.id).timeline.refetch({direction:'after',cursor:{epoch:page.epoch,seq:0},limit:20});if(!head.gap&&!head.staleCursor&&!head.hasOlder)initial=head.entries.filter(x=>x.item.type==='user_message').map(x=>x.item.type==='user_message'?x.item.text:'');}catch{}}
        names=namesFromMessages(agent.title||'',rows.filter(x=>x.item.type==='user_message').map(x=>x.item.type==='user_message'?x.item.text:''),initial);
        if(names.taskTitleOrigin==='session'&&previousNames?.userAt===agent.lastUserMessageAt&&previousNames.value.taskTitleOrigin!=='session')names={...names,taskTitle:previousNames.value.taskTitle,taskTitleOrigin:previousNames.value.taskTitleOrigin};
        this.names.set(agent.id,{userAt:agent.lastUserMessageAt,value:names});if(this.names.size>200)this.names.delete(this.names.keys().next().value!);
        const lastUser=rows.findLastIndex(x=>x.item.type==='user_message');
        const latest=rows.slice(lastUser+1).filter(x=>x.item.type==='assistant_message'&&(!agent.lastUserMessageAt||Date.parse(x.timestamp)>=Date.parse(agent.lastUserMessageAt))).at(-1);
        if(!running&&latest&&latest.item.type==='assistant_message'){
          observation.reply=latest.item.text.slice(-24000);
          observation.source=`${agent.id} · ${latest.timestamp} · seq ${latest.seqStart}–${latest.seqEnd}`;
          if(latest.item.text.length>24000)observation.warning='回复超过 24000 字，仅展示末尾；请在原会话核查完整内容';
        }else if(!running)observation.warning='最近 60 条记录未找到当前轮回复；请打开原会话核查';
        if(force)observation.decisionContext=await readDecisionContext({rows,latestSeq:latest?.seqStart,lastUserMessageAt:agent.lastUserMessageAt,running,epoch:page.epoch,notes:page.gap||page.staleCursor?['末尾记录存在缺口，当前上下文可能不完整。']:[],head:()=>api.agents.ref(agent.id).timeline.refetch({direction:'after',cursor:{epoch:page.epoch,seq:0},limit:40})});
      }catch{observation.warning='会话记录读取失败；保留为待梳理，不推断完成';}
      this.replies.set(agent.id,observation);
      if(this.replies.size>200)this.replies.delete(this.replies.keys().next().value!);
    }
    const revision=hash(JSON.stringify([agent.id,agent.lastUserMessageAt,observation.source,observation.reply]));
    const record=await this.store.read(`${agent.id}:${revision}`);
    const state=classify({status:agent.status,permission:agent.attentionReason==='permission'||('pendingPermissions' in agent&&Array.isArray(agent.pendingPermissions)&&agent.pendingPermissions.length>0),error:agent.attentionReason==='error',background:(agent.backgroundWork?.runningCount??agent.backgroundWork?.count??0)>0,reply:observation.reply,accepted:record.annotation.accepted});
    return {decisionContext:observation.decisionContext,...await this.workspaces.read(api,agent.workspaceId),id:agent.id,...names,title:agent.title||names.title,titleOrigin:agent.title?'paseo':names.titleOrigin,taskTitle:names.taskTitleOrigin==='session'?namesFromMessages(agent.title||names.title,[]).taskTitle:names.taskTitle,workspace:agent.cwd,provider:agent.provider,status:agent.status,updatedAt:agent.updatedAt,revision,...record,...state,...closeout(observation.reply,state),reply:observation.reply,source:observation.source,warning:observation.warning};
  }
  async board(api:Api):Promise<Board>{
    const page=await api.agents.list({filter:{includeArchived:false},sort:[{key:'updated_at',direction:'desc'}],page:{limit:60},timeout:15000});
    const tasks:Task[]=[];let index=0;
    await Promise.all(Array.from({length:4},async()=>{while(index<page.entries.length){const entry=page.entries[index++];tasks.push(await this.task(api,entry.agent));}}));
    tasks.sort((a,b)=>buckets.indexOf(a.bucket)-buckets.indexOf(b.bucket)||b.updatedAt.localeCompare(a.updatedAt));
    let truncated=page.pageInfo.hasMore;
    const compact:Task[]=[];
    for(const task of tasks){const annotation={...emptyAnnotation(),goal:task.annotation.goal.slice(0,160),result:task.annotation.result.slice(0,240),stages:task.annotation.stages,accepted:task.annotation.accepted};for(const key of ['implementation','deployment','effect'] as const)annotation.stages={...annotation.stages,[key]:{...annotation.stages[key],evidence:''}};const row={...task,decisionContext:undefined,reply:'',summary:task.summary.slice(0,300),annotation};if(Buffer.byteLength(JSON.stringify([...compact,row]))>96000){truncated=true;break;}compact.push(row);}
    return {tasks:compact,fetchedAt:new Date().toISOString(),truncated,warning:truncated?'当前仅展示部分最近会话（最多 60 个，响应上限 96 KB）；其余任务请在原观测台查看':''};
  }
  async detail(api:Api,id:string):Promise<Task>{const snapshot=await api.agents.ref(id).refresh();if(!snapshot)throw new Error('会话已不可用');const task=await this.task(api,snapshot.agent,true);while(Buffer.byteLength(JSON.stringify(task))>110000&&task.reply.length){task.reply=task.reply.slice(Math.ceil(task.reply.length/4));task.warning='回复因传输大小限制仅展示末尾，请打开原会话核查';}return task;}
  async save(api:Api,input:{id:string;revision:string;version:number;annotation:Annotation}):Promise<Task>{
    const snapshot=await api.agents.ref(input.id).refresh();
    if(!snapshot)throw new Error('会话已不可用，请刷新');
    const task=await this.task(api,snapshot.agent,true);
    if(task.revision!==input.revision)throw new Error('Agent 已产生新一轮内容，请刷新后重新核查；本次未保存');
    validateAnnotation(input.annotation,task.bucket);
    const record=await this.store.write(`${task.id}:${task.revision}`,input.version,input.annotation);
    return {...task,...record,...(input.annotation.accepted?{bucket:'accepted' as const,reason:'你已验收这一版本'}:task.bucket==='accepted'?{bucket:'review' as const,reason:'已撤销本轮验收'}:{})};
  }
}
