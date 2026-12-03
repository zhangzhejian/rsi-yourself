import {test} from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {TokenStore} from '../server/vendor/token-core.js';
import {snapshotSchema,summarize,total,combineLive,streamName} from '../shared/tokens';
import {registerCollector,collectorFor} from '../client/token-bridge';
import {tokenSnapshot,tokenLive} from '../preview/token-fixtures';
test('独立采集 Codex：缓存拆分、推理不重复、重复扫描与重启不重复计数',async()=>{
 const root=await mkdtemp(join(tmpdir(),'workbench-token-')),logs=join(root,'logs'),directory=join(root,'ledger'),now=Date.parse('2026-11-30T10:00:00Z');await mkdir(logs);
 const usage={input_tokens:100,cached_input_tokens:40,cache_write_input_tokens:10,output_tokens:20,reasoning_output_tokens:12,total_tokens:120};
 const event={type:'event_msg',timestamp:new Date(now-1000).toISOString(),payload:{type:'token_count',info:{last_token_usage:usage,total_token_usage:usage}}};
 await writeFile(join(logs,'rollout-test.jsonl'),[{type:'session_meta',payload:{id:'thread',cwd:'/demo'}},{type:'turn_context',payload:{model:'demo-model'}},{type:'event_msg',timestamp:new Date(now-5000).toISOString(),payload:{type:'task_started'}},{type:'response_item',payload:{type:'message',role:'user',content:[{type:'input_text',text:'PRIVATE_PROMPT'}]}},event,event].map(x=>JSON.stringify(x)).join('\n')+'\n');
 const options={directory,roots:[{source:'codex',path:logs}],now:()=>now,poll:false};let store=new TokenStore(options);
 try{await store.ready;const first=snapshotSchema.parse(await store.read({range:'7d',utcOffsetMinutes:480}));assert.equal(first.totals.calls,1);assert.equal(first.totals.input,50);assert.equal(first.totals.cacheWrite,10);assert.equal(first.totals.cacheRead,40);assert.equal(first.totals.reasoning,12);assert.equal(total(first.totals),120);await store.poll(true);assert.equal(snapshotSchema.parse(await store.read({range:'7d',utcOffsetMinutes:480})).totals.calls,1);await store.close();assert.ok(!(await readFile(join(directory,'tokens.json'),'utf8')).includes('PRIVATE_PROMPT'));store=new TokenStore(options);await store.ready;assert.equal(total(snapshotSchema.parse(await store.read({range:'7d',utcOffsetMinutes:480})).totals),120);}finally{await store.close();await rm(root,{recursive:true,force:true});}
});
test('跨设备统计累加，零用量仍可区分未接入',()=>{const a=tokenSnapshot('local','7d'),b=tokenSnapshot('remote-a','7d'),sum=summarize([a,b]);assert.equal(total(sum.totals),2100000);assert.equal(sum.daily.length,7);assert.equal(sum.models.length,1);assert.equal(total(sum.models[0]),2100000);assert.equal(summarize([]).daily.length,0);});
test('跨设备实时桶按时间对齐而非下标相加',()=>{const a=tokenLive('local',30),b=tokenLive('remote-a',30);a.output=Array(180).fill(0);b.output=Array(180).fill(0);a.output[179]=100;b.output[178]=200;b.start=new Date(Date.parse(a.start)+10000).toISOString();const sum=combineLive([a,b],30);assert.equal(sum.output[178],300);assert.equal(sum.output[179],0);assert.equal(sum.rate,30);});
test('同一 host 重复注册不重复汇总，旧实例清理不删除新实例',()=>{const bridge={snapshot:async()=>tokenSnapshot('local','7d'),live:async()=>tokenLive('local',30)},removeOld=registerCollector('test-host',bridge),newBridge={...bridge},removeNew=registerCollector('test-host',newBridge);removeOld();assert.equal(collectorFor('test-host'),newBridge);removeNew();assert.equal(collectorFor('test-host'),undefined);});
test('到达量独立按时间聚合，不混入计时曲线',()=>{const a=tokenLive('local',30),b=tokenLive('remote-a',30);a.output.fill(0);b.output.fill(0);a.arrivalOutput=Array(180).fill(0);b.arrivalOutput=Array(180).fill(0);a.arrivalOutput[179]=100;b.arrivalOutput[178]=200;b.start=new Date(Date.parse(a.start)+10000).toISOString();const sum=combineLive([a,b],30);assert.equal(sum.arrivalOutput[178],300);assert.ok(sum.output.every(n=>n===0));});

test('实时会话优先显示标题，缺标题时显示来源和短 ID',()=>{
  assert.equal(streamName({title:'修复登录页',source:'claude',sessionId:'01a23820-c90e-4f00'}),'修复登录页');
  assert.equal(streamName({title:null,source:'codex',sessionId:'01a23820-c90e-4f00'}),'Codex 会话 · 01a23820');
});
