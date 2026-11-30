import type {ReplyLedger,Receipt} from '../shared/reply-ledger';
import type {PaseoApi} from '@getpaseo/client';
import type {Task} from '../shared/model';
export type PreparedReply={task:Task;anchor:string;receipt?:Receipt};
export type ReplyResult='sent'|'uncertain';
export type ReplyApi={prepare:(task:Task)=>Promise<PreparedReply>;send:(prepared:PreparedReply,text:string)=>Promise<ReplyResult>;check:(prepared:PreparedReply)=>Promise<ReplyResult>};
type Attempt={text:string;state:ReplyResult|'sending';messageId:string};
const attempts=new Map<string,Attempt>();
const key=(p:PreparedReply)=>JSON.stringify([p.task.hostId,p.task.id,p.anchor]);
export function createReplyApi(getClient:(host:string)=>PaseoApi,read:(task:Task)=>Promise<Task>,refresh:()=>void,ledger?:ReplyLedger):ReplyApi{
 async function snapshot(task:Task,requireIdle=true){
  if(!task.hostId)throw Error('缺少来源设备，不能发送');
  const agent=getClient(task.hostId).agents.ref(task.id),snapshot=await agent.refresh();
  if(!snapshot)throw Error('原会话已不可用');
  const a=snapshot.agent;
  if(requireIdle&&(a.archivedAt||a.status!=='idle'||a.attentionReason==='permission'||a.pendingPermissions?.length||(a.backgroundWork?.runningCount??a.backgroundWork?.count??0)>0))throw Error('会话正在运行、已归档或需要权限审批，请在原会话核查');
  const page=await agent.timeline.refetch({direction:'tail',limit:60});
  if(page.gap||page.staleCursor)throw Error('会话记录不完整，请在原会话核查');
  return {agent,page,anchor:JSON.stringify([page.epoch,a.lastUserMessageAt,page.entries.map(r=>[r.seqStart,r.seqEnd,r.item])])};
 }
 const identity=(t:Task)=>({hostId:t.hostId!,id:t.id,revision:t.revision});
 return {
  async prepare(task){
   const fresh=await read(task);
   if(fresh.stale||fresh.warning||!fresh.source||!['decision','action','blocked','unknown','review'].includes(fresh.bucket)||/权限/.test(fresh.reason))throw Error('当前会话暂不支持面板回复，请查看原会话');
   const s=await snapshot(fresh),rows=s.page.entries,start=rows.findLastIndex(r=>r.item.type==='user_message'),last=rows.slice(start+1).findLast(r=>r.item.type==='assistant_message');
   if(!last||last.item.type!=='assistant_message'||last.item.text.slice(-24000)!==fresh.reply)throw Error('会话已有新内容，请重新查看后回复');
   const receipt=await ledger?.read(identity(fresh));return {task:fresh,anchor:s.anchor,...(receipt?{receipt}:{})};
  },
  async send(prepared,text){
   if(!text.trim()||text.length>12000)throw Error('请填写 1–12000 字的回复');
   const k=key(prepared),prior=attempts.get(k);if(prior){if(prior.state==='sent')return 'sent';throw Error('这次发送正在处理或结果待核对，请先核对发送结果');}
   const attempt:Attempt={text:text.trim(),state:'sending',messageId:`workbench-${Date.now()}-${Math.random().toString(36).slice(2)}`};attempts.set(k,attempt);
   let dispatched=false;
   try{
    const s=await snapshot(prepared.task);
    if(s.anchor!==prepared.anchor)throw Error('会话已有更新，草稿已保留；请查看最新内容并重新确认');
    // SDK has no atomic compare-and-send; check immediately before dispatch.
    if(ledger){const receipt=await ledger.claim(identity(prepared.task),attempt.text);attempt.messageId=receipt.messageId;const checked=await snapshot(prepared.task);if(checked.anchor!==prepared.anchor)throw Error('会话已有更新，请查看最新内容并重新确认');}
    dispatched=true;
    await s.agent.send(attempt.text,{messageId:attempt.messageId});
    attempt.state='sent';await ledger?.sent(identity(prepared.task),attempt.messageId).catch(()=>{});refresh();return 'sent';
   }catch(error){if(!dispatched){attempts.delete(k);throw error;}attempt.state='uncertain';refresh();return 'uncertain';}
  },
  async check(prepared){
   const attempt=attempts.get(key(prepared))??await ledger?.read(identity(prepared.task));if(!attempt)throw Error('没有待核对的发送记录');
   if(attempt.state==='sent')return 'sent';
   const s=await snapshot(prepared.task,false);
   if(s.page.entries.some(r=>r.item.type==='user_message'&&(r.item.messageId===attempt.messageId||r.item.clientMessageId===attempt.messageId))){attempt.state='sent';await ledger?.sent(identity(prepared.task),attempt.messageId).catch(()=>{});refresh();return 'sent';}
   return 'uncertain';
  },
 };
}
