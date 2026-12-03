import {test} from 'node:test';import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {Prices,costOf,priceOf,trimPrices} from '../server/pricing';
import {TokenStore} from '../server/vendor/token-core.js';
import {combineCost,costNote,usd} from '../shared/tokens';
const table=trimPrices({
 'claude-opus-5-5':{input_cost_per_token:4e-6,output_cost_per_token:2e-5,cache_read_input_token_cost:2e-7,cache_creation_input_token_cost:5e-6,cache_creation_input_token_cost_above_1hr:8e-6},
 'azure/gpt-6-astra':{input_cost_per_token:9e-6,output_cost_per_token:9e-5},
 'openai/gpt-6-astra':{input_cost_per_token:1e-5,output_cost_per_token:5e-5,cache_read_input_token_cost:1e-6},
 'sample_spec':{max_tokens:1},'dall-e':{output_cost_per_image:1},
});
test('价格表只保留按 token 计价的模型，缺缓存价时按输入价',()=>{
 assert.deepEqual(Object.keys(table).sort(),['azure/gpt-6-astra','claude-opus-5-5','openai/gpt-6-astra']);
 assert.deepEqual(table['openai/gpt-6-astra'],[1e-5,5e-5,1e-6,1e-5,1e-5]);assert.equal(table['claude-opus-5-5'][4],8e-6);
});
test('模型名优先匹配原厂价格，再去掉日期后缀，最后找任意转售价',()=>{
 assert.equal(priceOf(table,'gpt-6-astra'),table['openai/gpt-6-astra']);
 assert.equal(priceOf(table,'claude-opus-5-5-20261101'),table['claude-opus-5-5']);
 assert.equal(priceOf(table,'unknown-model'),null);
 assert.equal(priceOf({'vertex_ai/x-1':[1,1,1,1,1]},'x-1')?.[0],1);
});
test('只算今天的桶：四类 token 分别乘单价，无单价的模型单独计数',()=>{
 const today=(at:number)=>at>=100;
 const r=costOf([
  {at:100,model:'claude-opus-5-5',input:1e6,output:1e6,cacheRead:1e6,cacheWrite:1e6},
  {at:50,model:'claude-opus-5-5',input:1e9,output:0,cacheRead:0,cacheWrite:0},
  {at:120,model:'mystery',input:10,output:20,cacheRead:30,cacheWrite:40},
  {at:130,model:null,input:1,output:0,cacheRead:0,cacheWrite:0},
 ],table,today);
 assert.ok(Math.abs(r.usd-(4+20+0.2+5))<1e-9);assert.equal(r.unpricedTokens,101);
});
test('价格缓存一天；下载失败时沿用旧缓存',async()=>{
 const file=join(await mkdtemp(join(tmpdir(),'workbench-price-')),'prices.json');let now=1e12,downloads=0,fail=false;
 const p=new Prices(file,()=>now,async()=>{downloads++;if(fail)throw Error('offline');return {m:[1,2,3,4,5]};});
 assert.equal(p.table,null);await p.load();assert.deepEqual(p.get(),{m:[1,2,3,4,5]});assert.equal(downloads,1);
 assert.equal(JSON.parse(await readFile(file,'utf8')).table.m[1],2);
 const again=new Prices(file,()=>now,async()=>{throw Error('不应下载');});await again.load();assert.deepEqual(again.table,{m:[1,2,3,4,5]});
 await writeFile(file,JSON.stringify({at:now-2*86_400_000,table:{old:[1,1,1,1,1]}}));fail=true;
 const stale=new Prices(file,()=>now,async()=>{downloads++;throw Error('offline');});await stale.load();assert.deepEqual(stale.table,{old:[1,1,1,1,1]});
});
test('多设备花费合计：旧版设备标为未计入，无单价 token 单独说明',()=>{
 const live=(total:number,cost?:{usd:number;unpricedTokens:number})=>({today:{total,output:0,calls:0,...(cost?{cost}:{})}}) as never;
 const c=combineCost([{label:'A',live:live(10,{usd:1.5,unpricedTokens:0})},{label:'B',live:live(10,{usd:2,unpricedTokens:500})},{label:'Mini',live:live(10)},{label:'空闲',live:live(0)}]);
 assert.equal(c.usd,3.5);assert.deepEqual(c.missing,['Mini']);assert.equal(costNote(c,String),'Mini 未计入 · 500 tokens 无单价');
 assert.equal(combineCost([{label:'Mini',live:live(10)}]).usd,null);
 assert.equal(usd(3.5),'$3.50');assert.equal(usd(1234.5),'$1,235');
});

test('与 tokscale 一致：1 小时缓存写入按 1 小时单价，priority 请求按 2 倍',()=>{
 const r=costOf([{at:1,model:'claude-opus-5-5',input:0,output:0,cacheRead:0,cacheWrite:1e6,cacheWrite1h:1e6},
  {at:1,model:'gpt-6-astra',input:1e6,output:1e6,cacheRead:1e6,cacheWrite:0,priorityInput:1e6,priorityOutput:1e6,priorityCacheRead:1e6}],table,()=>true);
 assert.ok(Math.abs(r.usd-(8+2*(10+50+1)))<1e-9);
});
test('采集：Codex 同一响应的 record 与 token_count 只计一次；priority 线程与 Claude 1 小时缓存写入单独记录',async()=>{
 const root=await mkdtemp(join(tmpdir(),'workbench-price-ingest-')),codex=join(root,'codex'),claude=join(root,'claude','proj'),now=Date.parse('2026-12-03T05:00:00Z');
 await mkdir(codex,{recursive:true});await mkdir(claude,{recursive:true});
 const at=(s:number)=>new Date(now-s*1000).toISOString(),u=(n:number)=>({input_tokens:1000*n,cached_input_tokens:800*n,cache_write_input_tokens:0,output_tokens:50*n,reasoning_output_tokens:0,total_tokens:1050*n});
 const rows:unknown[]=[{type:'session_meta',timestamp:at(100),payload:{id:'01a2311c-cff9-7391-afa2-d64645c8bb83',cwd:'/demo'}},{type:'turn_context',timestamp:at(99),payload:{model:'gpt-6-astra'}},
  {type:'event_msg',timestamp:at(98),payload:{type:'thread_settings_applied',thread_settings:{service_tier:'priority'}}}];
 // Each response: record (thread totals) then token_count (event totals that differ), as current Codex writes them.
 for(const [i,tier] of [[1,'priority'],[2,'priority'],[3,'default']] as const){
  if(i===3)rows.push({type:'event_msg',timestamp:at(60),payload:{type:'thread_settings_applied',thread_settings:{service_tier:tier}}});
  rows.push({type:'token_usage_record',timestamp:at(50-i),payload:{thread_id:'01a2311c-cff9-7391-afa2-d64645c8bb83',response_id:`resp_${i}`,usage:u(1),thread_token_usage:u(i+10)}});
  rows.push({type:'event_msg',timestamp:at(50-i),payload:{type:'token_count',info:{last_token_usage:u(1),total_token_usage:u(i)}}});
 }
 await writeFile(join(codex,'rollout-2026-12-03T11-00-00-01a2311c-cff9-7391-afa2-d64645c8bb83.jsonl'),rows.map(x=>JSON.stringify(x)).join('\n')+'\n');
 await writeFile(join(claude,'s1.jsonl'),JSON.stringify({type:'assistant',sessionId:'s1',timestamp:at(10),requestId:'r1',message:{id:'m1',model:'claude-opus-5-5',usage:{input_tokens:2,cache_creation_input_tokens:300,cache_read_input_tokens:10,output_tokens:5,cache_creation:{ephemeral_1h_input_tokens:200,ephemeral_5m_input_tokens:100}}}})+'\n');
 const store=new TokenStore({directory:join(root,'ledger'),roots:[{source:'codex',path:codex},{source:'claude',path:join(root,'claude')}],now:()=>now,poll:false});
 try{
  await store.ready;const hours=[...(store.data as {hours:Map<string,Record<string,number|string>>}).hours.values()];
  const gpt=hours.find(h=>h.model==='gpt-6-astra')!,opus=hours.find(h=>h.model==='claude-opus-5-5')!;
  assert.equal(gpt.calls,3);assert.equal(gpt.cacheRead,2400);assert.equal(gpt.input,600);
  assert.equal(gpt.priorityCacheRead,1600);assert.equal(gpt.priorityInput,400);assert.equal(gpt.priorityOutput,100);
  assert.equal(opus.cacheWrite,300);assert.equal(opus.cacheWrite1h,200);
 }finally{await store.close();}
});
