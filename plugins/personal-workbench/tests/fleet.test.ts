import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mergeBoards,taskKey,type Observation,type HostView} from '../shared/fleet';
import {RemoteRecords} from '../server/remote-records';
import {RemoteReader,bounded} from '../client/remote-reader';
import {Store} from '../server/store';
import {emptyAnnotation,type Board,type Task} from '../shared/model';
import type {PluginHandlerContext} from '@getpaseo/plugin/server';
const o:Observation={hostId:'host-a',hostLabel:'主机 A',id:'same-id',title:'远程任务',workspace:'/repo',provider:'codex',status:'idle',updatedAt:'2026-11-30T01:00:00Z',lastUserMessageAt:'2026-11-30T00:00:00Z',permission:false,error:false,background:false,reply:'【已完成】本地修复，尚未发布',source:'same-id · seq 2',warning:''};
async function records(fn:(records:RemoteRecords)=>Promise<void>){const dir=await mkdtemp(join(tmpdir(),'workbench-fleet-'));try{await fn(new RemoteRecords(new Store(join(dir,'reviews.json'))));}finally{await rm(dir,{recursive:true,force:true});}}
test('同名同 ID 会话跨主机隔离，旧本机命名空间不冲突',()=>records(async r=>{
 const a=await r.read(o),b=await r.read({...o,hostId:'host-b',hostLabel:'主机 B'});assert.notEqual(taskKey(a),taskKey(b));assert.notEqual(a.revision,b.revision);
 const annotation=emptyAnnotation();annotation.goal='只属于主机 A';await r.save({observation:o,revision:a.revision,version:0,annotation});
 assert.equal((await r.read(o)).annotation.goal,'只属于主机 A');assert.equal((await r.read({...o,hostId:'host-b'})).annotation.goal,'');
}));
test('远程新结果拒绝旧表单，来源读取失败拒绝写入',()=>records(async r=>{
 const task=await r.read(o);await assert.rejects(r.save({observation:{...o,reply:'【已完成】新的结果'},revision:task.revision,version:0,annotation:emptyAnnotation()}),/新内容/);
 await assert.rejects(r.save({observation:{...o,warning:'读取失败'},revision:task.revision,version:0,annotation:emptyAnnotation()}),/来源不完整/);
}));
test('离线主机保留旧数据并标记过时，不影响在线主机且移除主机不再混入',()=>records(async r=>{
 const a=await r.read(o),b=await r.read({...o,hostId:'host-b'});const base={fetchedAt:'2026-11-30T00:00:00Z',truncated:false,warning:''};
 const boards:Record<string,Board>={'host-a':{...base,tasks:[a]},'host-b':{...base,tasks:[b]}};
 const hosts:HostView[]=[{id:'host-a',label:'A',status:'online',sync:'live',error:'',updatedAt:base.fetchedAt},{id:'host-b',label:'B',status:'offline',sync:'polling',error:'断线',updatedAt:base.fetchedAt}];
 const merged=mergeBoards(hosts,boards);assert.equal(merged.tasks.length,2);assert.equal(merged.tasks[0].stale,false);assert.equal(merged.tasks[1].stale,true);
 assert.equal(mergeBoards(hosts.slice(0,1),boards).tasks.length,1);
}));
test('远程读取复用现有标准 API，不要求远程插件；缓存也按主机隔离',()=>records(async r=>{
 let calls=0;const agent={id:'same-id',title:'任务',cwd:'/repo',provider:'codex',status:'idle',updatedAt:o.updatedAt,lastUserMessageAt:o.lastUserMessageAt};
 const api={agents:{list:async()=>({entries:[{agent}],pageInfo:{hasMore:false}}),ref:()=>({refresh:async()=>({agent}),timeline:{refetch:async()=>{calls++;return {entries:[{seqStart:2,seqEnd:2,timestamp:o.updatedAt,item:{type:'assistant_message',text:o.reply}}]};}}})}} as unknown as PluginHandlerContext['paseo'];
 const reader=new RemoteReader(value=>r.read(value));const first=await reader.board(api,{id:'a',label:'A'});await reader.board(api,{id:'a',label:'A'});await reader.board(api,{id:'b',label:'B'});
 assert.equal(calls,2);assert.equal(first.tasks[0].hostId,'a');assert.equal(first.tasks[0].bucket,'review');
}));
test('无响应主机有超时边界',async()=>{await assert.rejects(bounded(new Promise(()=>{}),10),/超时/);});

test('远程上下文跟随来源主机；同 ID 不混入另一设备目标',()=>records(async records=>{
 const make=(goal:string)=>{const agent={id:'same-id',title:'任务',cwd:'/repo',provider:'codex',status:'idle',updatedAt:o.updatedAt,lastUserMessageAt:o.lastUserMessageAt};const entries=[{seqStart:1,timestamp:o.lastUserMessageAt!,item:{type:'user_message',text:goal}},{seqStart:2,timestamp:o.updatedAt,item:{type:'assistant_message',text:'需要决定：是否继续？\n【需要你决定】是否继续？'}}];return {agents:{ref:()=>({refresh:async()=>({agent}),timeline:{refetch:async()=>({entries,epoch:'e',hasOlder:false})}})}} as unknown as PluginHandlerContext['paseo'];};
 const reader=new RemoteReader(value=>records.read(value));const a=await reader.detail(make('修改课程练习界面'),{id:'a',label:'A'},'same-id'),b=await reader.detail(make('修改工作台标签筛选'),{id:'b',label:'B'},'same-id');assert.equal(a.decisionContext?.original?.text,'修改课程练习界面');assert.equal(b.decisionContext?.original?.text,'修改工作台标签筛选');assert.notEqual(a.revision,b.revision);
}));
