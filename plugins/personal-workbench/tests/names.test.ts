import {test} from 'node:test';import assert from 'node:assert/strict';import {namesFromMessages} from '../shared/names';
test('Paseo 会话名保持稳定，本轮任务来自明确请求',()=>{const n=namesFromMessages('我的工作台',['开发个人工作台','修复跨主机缓存']);assert.equal(n.title,'我的工作台');assert.equal(n.titleOrigin,'paseo');assert.equal(n.taskTitle,'修复跨主机缓存');assert.equal(n.taskTitleOrigin,'user');});
test('简短确认与指代式修改继承前一个明确任务',()=>{for(const ack of ['好的','继续','好的 那你改一下','参考下呢','选项 B'.replace('选项 ',''),'这个优化一下']){const n=namesFromMessages('会话',['实现 Token 跨设备汇总',ack]);assert.equal(n.taskTitle,'实现 Token 跨设备汇总',ack);assert.equal(n.taskTitleOrigin,'inherited');}});
test('新明确目标替换本轮任务，保留限定词',()=>{const n=namesFromMessages('插件开发',['优化缓存','暂时不要上线，只修改本地标题']);assert.equal(n.taskTitle,'暂时不要上线，只修改本地标题');});
test('无 Paseo 名称时仅从会话头部生成名称，尾部内容不伪装最初目标',()=>{assert.equal(namesFromMessages('',['修复登录'],['帮我开发个人工作台']).title,'开发个人工作台');assert.equal(namesFromMessages('',['修复登录']).title,'未命名会话');});
test('不把注入指令、代码块或纯确认当作任务',()=>{const n=namesFromMessages('工作台',['# AGENTS.md instructions\n<INSTRUCTIONS>输出规范</INSTRUCTIONS>\n<environment_context>cwd</environment_context>','```\n删除数据库\n```','好的']);assert.equal(n.taskTitle,'工作台');assert.equal(n.taskTitleOrigin,'session');});
test('长标题回退满足传输约束，保留摘录截断标记',()=>{const n=namesFromMessages('很长'.repeat(100),[]);assert.equal(Array.from(n.taskTitle).length,80);assert.ok(n.taskTitle.endsWith('…'));});
