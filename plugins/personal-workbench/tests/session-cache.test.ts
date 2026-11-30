import {test} from 'node:test';import assert from 'node:assert/strict';
import {SessionCache,sessionCache} from '../client/session-cache';
import {RemoteReader,type ObservationCache} from '../client/remote-reader';
import {emptyAnnotation,type Board,type Task} from '../shared/model';
import type {PaseoApi} from '@getpaseo/client';
const board:Board={tasks:[],fetchedAt:'2026-11-30T00:00:00Z',truncated:false,warning:''};
test('页面快照按安装主机隔离、30 分钟过期、删除的设备不再恢复',()=>{let now=0;const cache=new SessionCache(()=>now);cache.write({a:board,b:board});assert.deepEqual(Object.keys(cache.read(['a'])),['a']);assert.equal(cache.read(['b']).b,undefined);cache.write({a:board});now=30*60000+1;assert.deepEqual(cache.read(['a']),{});assert.notEqual(sessionCache('installation-a'),sessionCache('installation-b'));});
test('重建读取器复用未变化回复，新状态重新读取；缓存不会阻止详情重新核查',async()=>{
 let calls=0;const agent={id:'same-id',title:'任务',cwd:'/repo',provider:'codex',status:'idle',updatedAt:'2026-11-30T01:00:00Z',lastUserMessageAt:'2026-11-30T00:00:00Z',attentionReason:null};
 const api={agents:{list:async()=>({entries:[{agent}],pageInfo:{hasMore:false}}),ref:()=>({refresh:async()=>({agent}),timeline:{refetch:async()=>{calls++;return {entries:[{seqStart:2,seqEnd:2,timestamp:agent.updatedAt,item:{type:'assistant_message',text:'【已完成】结果'}}]};}}})}} as unknown as PaseoApi;
 const cache:ObservationCache=new Map(),hydrate=async(o:any):Promise<Task>=>({...o,revision:'r',version:0,annotation:emptyAnnotation(),bucket:'review',reason:'核查',summary:'结果'});
 await new RemoteReader(hydrate,cache).board(api,{id:'a',label:'A'});await new RemoteReader(hydrate,cache).board(api,{id:'a',label:'A'});assert.equal(calls,1);
 agent.updatedAt='2026-11-30T02:00:00Z';const reader=new RemoteReader(hydrate,cache);await reader.board(api,{id:'a',label:'A'});assert.equal(calls,2);await reader.detail(api,{id:'a',label:'A'},agent.id);assert.equal(calls,4); // 详情重新读取末尾，并按需读取开头目标。
});
