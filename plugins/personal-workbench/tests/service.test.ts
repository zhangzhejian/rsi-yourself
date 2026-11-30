import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type {PluginHandlerContext} from '@getpaseo/plugin/server';
import {Service} from '../server/service';
import {Store} from '../server/store';
import {emptyAnnotation} from '../shared/model';
async function scenario(run:(env:ReturnType<typeof mock>,service:Service)=>Promise<void>){const dir=await mkdtemp(join(tmpdir(),'workbench-service-'));try{await run(mock(),new Service(new Store(join(dir,'reviews.json'))));}finally{await rm(dir,{recursive:true,force:true});}}
function mock(){
 const agent={id:'a',title:'任务',cwd:'/project',provider:'codex',status:'idle',updatedAt:'2026-11-30T00:03:00Z',lastUserMessageAt:'2026-11-30T00:00:00Z',attentionReason:'finished'};
 const rows=[{seqStart:1,seqEnd:1,timestamp:'2026-11-30T00:00:00Z',item:{type:'user_message',text:'完成任务'}},{seqStart:2,seqEnd:2,timestamp:'2026-11-30T00:02:00Z',item:{type:'assistant_message',text:'【已完成】任务：本地完成，尚未上线。'}}];
 let failed=false;
 const api={agents:{list:async()=>({entries:[{agent}],pageInfo:{hasMore:false}}),ref:()=>({refresh:async()=>({agent}),timeline:{refetch:async()=>{if(failed)throw Error('offline');return {entries:rows};}}})}} as unknown as PluginHandlerContext['paseo'];
 return {agent,rows,api,fail:()=>{failed=true;}};
}
test('真实结构的会话能分类；列表不带回复正文，详情保留来源',()=>scenario(async(e,s)=>{
 const board=await s.board(e.api);assert.equal(board.tasks[0].bucket,'review');assert.equal(board.tasks[0].reply,'');const task=await s.detail(e.api,'a');assert.match(task.reply,/尚未上线/);assert.match(task.source,/seq 2/);
}));
test('新用户输入后的旧回复不能被当作当前轮结果',()=>scenario(async(e,s)=>{
 e.agent.lastUserMessageAt='2026-11-30T00:04:00Z';const task=await s.detail(e.api,'a');assert.equal(task.bucket,'unknown');assert.equal(task.reply,'');
}));
test('保存时重新核查会话轮次，旧表单不能覆盖新轮次',()=>scenario(async(e,s)=>{
 const task=await s.detail(e.api,'a');e.rows[1].item.text='【需要你决定】下一步如何发布？';await assert.rejects(s.save(e.api,{id:'a',revision:task.revision,version:0,annotation:emptyAnnotation()}),/新一轮/);
}));
test('成功验收可重读、撤销；下一轮验收重新开始',()=>scenario(async(e,s)=>{
 const task=await s.detail(e.api,'a'),a=emptyAnnotation();a.accepted=true;a.stages={implementation:{status:'verified',evidence:'测试记录'},deployment:{status:'na',evidence:'本轮未包含发布'},effect:{status:'na',evidence:'本轮未包含线上验证'}};
 const saved=await s.save(e.api,{id:'a',revision:task.revision,version:0,annotation:a});assert.equal(saved.bucket,'accepted');assert.equal((await s.detail(e.api,'a')).bucket,'accepted');
 const undone=await s.save(e.api,{id:'a',revision:task.revision,version:1,annotation:{...a,accepted:false}});assert.equal(undone.bucket,'review');
 e.rows[1].seqStart=3;e.rows[1].seqEnd=3;e.rows[1].item.text='【已完成】新的结果';const next=await s.detail(e.api,'a');assert.equal(next.version,0);assert.equal(next.annotation.stages.implementation.status,'unknown');
}));
test('读取失败明确显示警告，不伪造完成',()=>scenario(async(e,s)=>{e.fail();const task=await s.detail(e.api,'a');assert.equal(task.bucket,'unknown');assert.match(task.warning,/读取失败/);}));
test('会话名称、本轮任务与结论独立；确认回复继承任务，运行中也读取任务名',()=>scenario(async(e,s)=>{
 e.agent.title='个人工作台开发';e.rows[0].item.text='优化跨主机缓存';e.rows.push({seqStart:3,seqEnd:3,timestamp:'2026-11-30T00:03:00Z',item:{type:'user_message',text:'好的 那你改一下'}});e.agent.lastUserMessageAt='2026-11-30T00:03:00Z';e.agent.status='running';
 const task=await s.detail(e.api,'a');assert.equal(task.title,'个人工作台开发');assert.equal(task.taskTitle,'优化跨主机缓存');assert.equal(task.taskTitleOrigin,'inherited');assert.equal(task.bucket,'running');assert.equal(task.reply,'');
}));

test('本地详情从原始会话取决策上下文；列表不附带长摘要',()=>scenario(async(e,s)=>{
 e.rows[0].item.text='把本机与 Mac mini 的待办统一展示';e.rows[1].item.text='当前进展：预览已完成。\n决策背景：安装后开始读取真实会话。\n需要决定：是否安装？\nA：安装，可用真实数据。\nB：保持预览，不改环境。\n【需要你决定】是否安装？';
 const t=await s.detail(e.api,'a');assert.equal(t.decisionContext?.question?.text,'是否安装？');assert.equal(t.decisionContext?.request?.text,e.rows[0].item.text);assert.equal(t.annotation.decision.question,'');assert.equal((await s.board(e.api)).tasks[0].decisionContext,undefined);
}));
