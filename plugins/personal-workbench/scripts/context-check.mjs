import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
if(!process.env.WORKBENCH_CDP)throw Error('先申请 browser-lease');
const browser=await chromium.connectOverCDP(process.env.WORKBENCH_CDP),page=await browser.contexts()[0].newPage(),errors=[],checks=[];
const out='artifacts/decision-context',base=process.env.WORKBENCH_PREVIEW_URL||'http://127.0.0.1:5193';await mkdir(out,{recursive:true});page.on('pageerror',e=>errors.push(e.message));const b=name=>page.getByRole('button',{name,exact:true});
try{
 await page.goto(base);await expect(page.getByText('交互预览 · 演示数据，与真实会话及验收记录隔离')).toBeVisible();await page.evaluate(()=>{localStorage.removeItem('workbench-context-preview');localStorage.removeItem('workbench-views-preview');});await page.reload();await page.setViewportSize({width:1000,height:1500});await b('查看任务：个人工作台第一版').click();
 for(const title of ['你原本想做什么','你最近的要求','现在做到哪里了','为什么现在需要你','需要你做什么','选项与待确认事项','Agent 的推荐及理由','暂不回复会怎样'])await expect(page.getByText(title,{exact:true})).toBeVisible();
 await expect(page.getByText(/帮我做一个个人工作台，把本机和 Mac mini/)).toBeVisible();await expect(page.getByText('先保留原观测台，用预览确认好用，再考虑接入真实会话。',{exact:true})).toBeVisible();await expect(page.getByText('好的，继续',{exact:true})).toHaveCount(0);await expect(page.getByLabel('需要决定 / 操作什么',{exact:true})).toHaveCount(0);checks.push('真实多轮提取，确认语不冒充目标，无预填表单');
 await b('查看来源 1').click();await expect(page.getByText(/当前会话 · 消息 1 ·/)).toBeVisible();await b('收起来源 1').click();await page.getByRole('button',{name:'查看来源 12',exact:true}).first().click();await expect(page.getByText(/当前会话 · 消息 12 ·/)).toBeVisible();await page.getByRole('button',{name:'收起来源 12',exact:true}).click();checks.push('字段来源追溯');
 await page.screenshot({path:`${out}/decision.png`,fullPage:true});
 await b('查看此前讨论').click();await expect(page.getByText(/只作历史背景/)).toBeVisible();await b('收起此前讨论').click();checks.push('历史进展不作为当前事实');
 await b('我的备注与核查记录').click();await b('展开决策内容').click();await expect(page.getByLabel('需要决定 / 操作什么',{exact:true})).toHaveValue('');await page.getByLabel('任务目标',{exact:true}).fill('未保存备注');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('workbench:demo-update',{detail:{id:'demo-0',patch:{revision:'new-turn',reply:'【需要你决定】新的问题'}}})));await expect(page.getByText(/旧决策摘要已隐藏/)).toBeVisible();await expect(page.getByText('是否现在安装个人工作台？',{exact:true})).toHaveCount(0);await expect(page.getByLabel('任务目标',{exact:true})).toHaveValue('未保存备注');checks.push('新轮次隐藏旧决策并保留草稿');
 await b('关闭详情').click();await b('查看任务：个人工作台第一版').click();await expect(page.getByText('最新回复未明确说明原因。',{exact:true})).toBeVisible();await expect(page.getByText(/最新回复未列出可识别的选项/)).toBeVisible();await page.screenshot({path:`${out}/missing.png`,fullPage:true});checks.push('历史信息缺失明确提示不捏造');
 await page.reload();await b('查看任务：个人工作台第一版').click();for(const width of [390,320]){await page.setViewportSize({width,height:1000});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('手机横向溢出');await page.screenshot({path:`${out}/mobile-${width}.png`,fullPage:true});}checks.push('手机布局');
 await page.goto(`${base}/?dark`);await page.setViewportSize({width:1000,height:1400});await b('查看任务：个人工作台第一版').click();await page.screenshot({path:`${out}/dark.png`,fullPage:true});checks.push('深色布局');
 if(errors.length)throw Error(errors.join('\n'));await writeFile(`${out}/checks.json`,JSON.stringify({passed:true,checks,pageErrors:errors},null,2));console.log(`${checks.length} context UI checks passed`);
}finally{await page.close();await browser.close();}
