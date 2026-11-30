import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildDecisionContext,readDecisionContext,type ContextRow} from '../shared/decision-context';
import {demoContext} from '../preview/fixtures';
const row=(seq:number,role:string,text:string):ContextRow=>({seqStart:seq,timestamp:new Date(Date.UTC(2026,10,30,0,seq)).toISOString(),item:{type:role,text}});
const original=row(1,'user_message','做个人工作台汇总两个设备的待办'),request=row(3,'user_message','先保留现有工作台，仅用预览验证'),ack=row(5,'user_message','好的，继续');
const reply='当前进展：本地测试通过；尚未上线。\n决策背景：接入真实会话需要安装插件。\n需要决定：现在是否安装？\nA：安装，可以查看真实会话；需要验证多设备体验。\nB：继续预览，不改变现有环境。\n推荐及理由：推荐 B，因为尚未验证使用体验。\n不回复时：不安装。\n【需要你决定】是否安装';
const latest=row(6,'assistant_message',reply);
function build(rows=[original,request,ack,latest]){return buildDecisionContext({rows,head:[original],headComplete:true,latestSeq:6,lastUserMessageAt:ack.timestamp,running:false});}
test('多轮上下文保留起始目标及后续范围，跳过继续；每个结论有消息原文来源',()=>{
 const c=build();assert.equal(c.original?.text,original.item.text);assert.equal(c.request?.text,request.item.text);assert.match(c.progress!.text,/尚未上线/);assert.equal(c.question?.text,'现在是否安装？');assert.equal(c.options.length,2);assert.match(c.recommendation!.text,/因为/);assert.equal(c.waiting?.text,'不安装。');
 for(const e of [c.progress,c.why,c.question,...c.options,c.recommendation,c.waiting]){assert.equal(e!.seq,6);assert.ok(reply.includes(e!.quote));}
});
test('不从代码示例、引用或备注中捏造决策；未提到的原因和影响保持缺失',()=>{
 const c=build([original,ack,row(6,'assistant_message','```\n决策背景：假的\nA：删除数据\n```\n> 推荐及理由：假的\n【需要你决定】是否继续？')]);assert.equal(c.why,null);assert.equal(c.options.length,0);assert.equal(c.recommendation,null);assert.equal(c.progress,null);
});
test('新用户请求、运行中和旧轮次回复不会继续展示旧决定',()=>{
 const newer=row(7,'user_message','先不要安装，请修改界面');const c=buildDecisionContext({rows:[original,latest,newer],head:[original],headComplete:true,latestSeq:6,lastUserMessageAt:newer.timestamp,running:false});assert.equal(c.question,null);assert.equal(c.options.length,0);
 const running=buildDecisionContext({rows:[original,latest],head:[original],headComplete:true,latestSeq:6,lastUserMessageAt:null,running:true});assert.equal(running.question,null);
});
test('读取失败或缺口不把近期请求伪装成原始目标',async()=>{
 const c=await readDecisionContext({rows:[request,ack,latest],latestSeq:6,lastUserMessageAt:ack.timestamp,running:false,epoch:'one',head:async()=>{throw Error('offline');}});assert.equal(c.original,null);assert.equal(c.request?.seq,3);assert.match(c.notes.join(' '),/失败/);
 const changed=await readDecisionContext({rows:[request,ack,latest],latestSeq:6,lastUserMessageAt:ack.timestamp,running:false,epoch:'one',head:async()=>({entries:[original],hasOlder:false,epoch:'two'})});assert.equal(changed.original,null);
});
test('明确的分节字段可提取，长原文截短且有提示',()=>{
 const c=build([original,ack,row(6,'assistant_message','## 当前进展\n本地检查通过。\n## 决策背景\n接下来会写入配置。\n需要决定：'+ '长'.repeat(900))]);assert.equal(c.progress?.text,'本地检查通过。');assert.equal(c.why?.text,'接下来会写入配置。');assert.equal(c.question?.clipped,true);
});
test('演示上下文通过正式解析生成；不依赖人工决策备注',()=>{const c=demoContext(0,reply);assert.match(c.original!.text,/Mac mini/);assert.equal(c.question?.text,'现在是否安装？');});

test('无 A/B 编号的收尾选项和操作步骤也可识别；后续事项不冒充当前进展',()=>{
 const c=build([original,ack,row(6,'assistant_message','## 后续事项\n- [以后] 已部署服务的备份 | 条件：有用户后\n【需要你决定】如何处理？\n- 合并后清理（推荐）：保留结论，释放空间。\n- 保留现状：不写入，继续占用空间。\n- 不回复：什么都不改。')]);assert.equal(c.progress,null);assert.equal(c.options.length,2);assert.match(c.options[1].text,/继续占用/);
 const action=build([original,ack,row(6,'assistant_message','【需要你操作】请登录测试\n- 打开测试页面，完成登录。\n- 不回复：测试暂停。')]);assert.equal(action.kind,'action');assert.equal(action.steps.length,1);assert.equal(action.options.length,0);
});

test('方案中的假设结果不能冒充当前进展',()=>{
 const c=build([original,ack,row(6,'assistant_message','A：如果测试通过再发布。\nB：保留已完成的草稿。\n【需要你决定】选择方案\n- 如果已上线，我会检查结果。')]);assert.equal(c.progress,null);
});
