import {chromium,expect} from '@playwright/test';
import {writeFile} from 'node:fs/promises';
if(!process.env.WORKBENCH_CDP)throw new Error('需要本任务 browser-lease 的 WORKBENCH_CDP');
const browser=await chromium.connectOverCDP(process.env.WORKBENCH_CDP),page=await browser.contexts()[0].newPage();
try{
 await page.setViewportSize({width:1440,height:1000});await page.goto('http://127.0.0.1:5187');
 await expect(page.getByText('交互预览 · 演示数据，与真实会话及验收记录隔离')).toBeVisible();
 await page.getByLabel('搜索任务',{exact:true}).fill('准备安装');
 await expect(page.getByRole('button',{name:/查看任务：/})).toHaveCount(1);
 await expect(page.getByText('会话名称：个人工作台第一版',{exact:true})).toBeVisible();
 await expect(page.getByText('本轮任务：开发个人工作台并准备安装 （承接前一个明确请求）',{exact:true})).toBeVisible();
 await page.screenshot({path:'artifacts/names/titles-desktop.png',fullPage:true});
 await page.getByRole('button',{name:'查看任务：个人工作台第一版',exact:true}).click();
 await expect(page.getByText('最新结论 · AGENT 自述，尚非独立验证',{exact:true})).toBeVisible();
 await expect(page.getByText(/原始请求/)).toHaveCount(0);
 await page.screenshot({path:'artifacts/names/titles-detail.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw new Error('标题手机布局溢出');
 await page.screenshot({path:'artifacts/names/titles-mobile.png',fullPage:true});
 await writeFile('artifacts/names/names-ui.json',JSON.stringify({passed:true,checks:['稳定会话名称','确认语继承任务','任务名称搜索','详情结论及旧标签移除','390px 无横向溢出']},null,2));
 console.log('Names UI: 5 checks passed');
}finally{await page.close();await browser.close();}
