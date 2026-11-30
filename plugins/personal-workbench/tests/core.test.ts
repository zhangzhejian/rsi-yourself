import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {classify,closeout,footer,emptyAnnotation,validateAnnotation,artifactLinks} from '../shared/model';
import {Store} from '../server/store';
const input={status:'idle',permission:false,error:false,background:false,reply:'',accepted:false};
test('只有独立收尾标签生效；引用和代码不触发',()=>{
 assert.equal(footer('提到【已完成】不能算完成'),null);
 assert.equal(footer('```\n【已完成】例子\n```'),null);
 assert.equal(footer('> 【需要你决定】引述'),null);
 assert.deepEqual(footer('正文\n【已完成】登录修复：本地测试通过'),{tag:'已完成',summary:'登录修复：本地测试通过',card:[]});
});
test('完成自述进入待验收，停止和空回复不得自动完成',()=>{
 assert.equal(classify({...input,reply:'【已完成】修复'}).bucket,'review');
 assert.equal(classify({...input,status:'closed'}).bucket,'unknown');
 assert.equal(classify({...input,reply:'测试通过，完成了'}).bucket,'unknown');
});
test('宿主运行、权限、错误覆盖旧回复和旧验收',()=>{
 assert.equal(classify({...input,status:'running',reply:'【已完成】旧结果',accepted:true}).bucket,'running');
 assert.equal(classify({...input,permission:true,status:'running'}).bucket,'decision');
 assert.equal(classify({...input,error:true,accepted:true}).bucket,'blocked');
 assert.equal(classify({...input,background:true,accepted:true}).bucket,'running');
 assert.equal(classify({...input,reply:'【进行中】后台仍工作'}).bucket,'unknown');
});
test('阶段验收需要证据、不适用原因及至少一项验证',()=>{
 const a=emptyAnnotation();a.accepted=true;
 assert.throws(()=>validateAnnotation(a,'review'),/三个阶段/);
 for(const key of ['implementation','deployment','effect'] as const)a.stages[key]={status:'na',evidence:'文档任务'};
 assert.throws(()=>validateAnnotation(a,'review'),/三个阶段/);
 a.stages.implementation={status:'verified',evidence:'人工核查报告章节与引用'};
 validateAnnotation(a,'review');
 assert.throws(()=>validateAnnotation(a,'running'),/不能验收/);
 a.stages.implementation.evidence='';assert.throws(()=>validateAnnotation(a,'review'),/请填写/);
});
test('链接拒绝执行协议与含凭据 URL',()=>assert.deepEqual(artifactLinks('[x](javascript:alert) [秘密](https://u:p@example.com/x) [报告](https://example.com/report)'),[{label:'报告',url:'https://example.com/report'}]));
test('并发保存只有一个成功；重启可读；新轮次不继承',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'workbench-test-'));try{
 const file=join(dir,'reviews.json'),store=new Store(file),a=emptyAnnotation();a.goal='修复登录';
 const results=await Promise.allSettled([store.write('agent:round1',0,a),store.write('agent:round1',0,a)]);
 assert.equal(results.filter(x=>x.status==='fulfilled').length,1);
 assert.equal((await new Store(file).read('agent:round1')).annotation.goal,'修复登录');
 assert.equal((await store.read('agent:round2')).version,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('损坏数据拒绝写入，不静默覆盖',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'workbench-test-'));try{const file=join(dir,'reviews.json');await writeFile(file,'broken');const s=new Store(file);await assert.rejects(s.write('a',0,emptyAnnotation()),/已保留/);assert.equal(await readFile(file,'utf8'),'broken');}finally{await rm(dir,{recursive:true,force:true});}
});
test('收尾卡片：取状态行之后的连续行，去掉列表符号，遇空行停止',()=>{
 const reply='正文\n- 正文列表不算\n【需要你决定】源码未提交，归档后会丢失\n- A（推荐）：提交到分支\n- B：原样保留\n- 你不回复的话，我不改动\n\n其他说明';
 assert.deepEqual(footer(reply)?.card,['A（推荐）：提交到分支','B：原样保留','你不回复的话，我不改动']);
 assert.deepEqual(footer('【已完成】只有一句')?.card,[]);
 assert.deepEqual(footer('【需要你决定】x\n```\n- 代码\n```')?.card,[]);
});
test('宿主状态决定分区时，不展示旧回复里的卡片',()=>{
 const reply='【需要你决定】选方案\n- A（推荐）\n- B';
 assert.deepEqual(closeout(reply,classify({...input,reply})).card,['A（推荐）','B']);
 const permission=classify({...input,permission:true,reply});
 assert.deepEqual(closeout(reply,permission).card,[]);
 assert.equal(closeout('',classify({...input})).summary,'未取得当前轮回复；不能判定完成');
});
