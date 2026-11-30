import {test} from 'node:test';import assert from 'node:assert/strict';
import {fixture} from '../preview/fixtures';import {replyChoices,choiceDraft} from '../shared/reply-choice';import {createReplyApi} from '../client/reply-api';import type {PaseoApi} from '@getpaseo/client';
const task=()=>({...fixture().tasks[0],hostId:'remote',hostLabel:'远程设备'});
test('推荐仅生成具体草稿，不扩展其他授权',()=>{const p=replyChoices(task());assert.equal(p.choices.length,2);assert.equal(p.choices.find(c=>c.recommended)?.text[0],'B');assert.match(choiceDraft(p.choices[1]),/其他未明确选择的事项保持待确认/);});
test('缺失、多项、前置检查、权限、截断不提供快捷推荐',()=>{for(const patch of [{reply:'【需要你决定】合并1575'},{reply:'【需要你决定】另有三项设计\n- A：推荐合并'},{reply:'【需要你决定】请开声音看原曲版\n- 推荐压到60秒'},{warning:'截断'},{reason:'等待权限审批'},{stale:true}])assert.equal(replyChoices({...task(),...patch}).choices.length,0);});
function harness(){
 const t=task();t.id=Math.random().toString(36);
 let state:any={status:'idle',lastUserMessageAt:'2026-11-30',pendingPermissions:[]};
 let entries:any[]=[{seqStart:2,seqEnd:2,item:{type:'assistant_message',text:t.reply}}];
 const sends:any[]=[];let fail=false;
 const handle={refresh:async()=>({agent:state}),timeline:{refetch:async()=>({epoch:'e1',entries})},send:async(text:string,opts:any)=>{sends.push({text,opts});if(fail)throw Error('lost receipt');}};
 const api=createReplyApi(host=>{assert.equal(host,'remote');return {agents:{ref:(id:string)=>{assert.equal(id,t.id);return handle;}}} as unknown as PaseoApi;},async()=>t,()=>{});
 return {api,t,sends,setState:(v:any)=>state={...state,...v},change:()=>entries.push({seqStart:3,seqEnd:3,item:{type:'user_message',text:'new'}}),fail:()=>fail=true,receipt:()=>entries.push({seqStart:3,seqEnd:3,item:{type:'user_message',text:sends[0].text,messageId:sends[0].opts.messageId}})};
}
test('发送到来源主机，重复点击只发一次',async()=>{const h=harness(),p=await h.api.prepare(h.t);assert.equal(await h.api.send(p,'选择 B'),'sent');assert.equal(await h.api.send(p,'选择 B'),'sent');assert.equal(h.sends.length,1);assert.equal(h.sends[0].text,'选择 B');});
test('会话更新后阻止发送，草稿由调用者保留',async()=>{const h=harness(),p=await h.api.prepare(h.t);h.change();await assert.rejects(h.api.send(p,'选择 B'),/更新/);assert.equal(h.sends.length,0);});
test('运行、权限审批与后台工作阻止发送',async()=>{for(const state of [{status:'running'},{pendingPermissions:[{}]},{backgroundWork:{runningCount:1}},{archivedAt:'today'}]){const h=harness(),p=await h.api.prepare(h.t);h.setState(state);await assert.rejects(h.api.send(p,'选择 B'));assert.equal(h.sends.length,0);}});
test('结果不确定禁止重发，仅凭消息ID确认已送达',async()=>{const h=harness(),p=await h.api.prepare(h.t);h.fail();assert.equal(await h.api.send(p,'选择 B'),'uncertain');await assert.rejects(h.api.send(p,'选择 B'),/核对/);assert.equal(await h.api.check(p),'uncertain');h.receipt();assert.equal(await h.api.check(p),'sent');assert.equal(h.sends.length,1);});
test('并发提交只能发一次',async()=>{const h=harness(),p=await h.api.prepare(h.t);const result=await Promise.allSettled([h.api.send(p,'选择 B'),h.api.send(p,'选择 B')]);assert.equal(h.sends.length,1);assert.equal(result.filter(r=>r.status==='fulfilled').length,1);});

import {ReplyLedgerStore} from '../server/reply-ledger';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
test('发送记录原子占用，重启保留结果，跨主机隔离',async()=>{const dir=await mkdtemp(join(tmpdir(),'workbench-reply-'));try{const file=join(dir,'receipts.json'),store=new ReplyLedgerStore(file),i={hostId:'a',id:'same',revision:'r1'};const outcomes=await Promise.allSettled([store.update(i,{text:'同意 A'}),store.update(i,{text:'同意 A'})]);assert.equal(outcomes.filter(o=>o.status==='fulfilled').length,1);const next=new ReplyLedgerStore(file),receipt=await next.read(i);assert.equal(receipt?.state,'uncertain');await next.update(i,{messageId:receipt!.messageId});assert.equal((await new ReplyLedgerStore(file).read(i))?.state,'sent');assert.equal(await next.read({...i,hostId:'b'}),null);await assert.rejects(next.update(i,{text:'再发'}));await writeFile(file,'broken');await assert.rejects(next.update({...i,hostId:'b'},{text:'发送'}));}finally{await rm(dir,{recursive:true});}});
