import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
if(!process.env.WORKBENCH_CDP)throw Error('需要 browser-lease');
const browser=await chromium.connectOverCDP(process.env.WORKBENCH_CDP),page=await browser.contexts()[0].newPage(),errors=[],checks=[];
page.on('pageerror',e=>errors.push(e.message));
const base=process.env.WORKBENCH_PREVIEW_URL||'http://127.0.0.1:5193',output='artifacts/flexible-views';await mkdir(output,{recursive:true});
const button=name=>page.getByRole('button',{name,exact:true}),cards=()=>page.getByRole('button',{name:/^查看任务：/});
try{
 await page.setViewportSize({width:1440,height:1000});await page.goto(base);await expect(page.getByText('交互预览 · 演示数据，与真实会话及验收记录隔离')).toBeVisible();await page.evaluate(()=>{localStorage.removeItem('workbench-context-preview');localStorage.removeItem('workbench-views-preview');});await page.reload();
 await expect(cards()).toHaveCount(6);await expect(page.getByText('1 / 6',{exact:true})).toBeVisible();await button('下一条').click();await expect(page.getByText('2 / 6',{exact:true})).toBeVisible();checks.push('宽屏自动打开首条详情，可逐条处理');
 await expect(button('现在需要我')).toHaveCount(0);await button('需要你决定 1').click();await expect(cards()).toHaveCount(1);checks.push('状态导航替代重复的待介入视图');
 await button('重置全部筛选').click();await button('组合筛选与保存视图').click();await button('标签：课程').click();await expect(cards()).toHaveCount(3);await button('全部状态 3').click();await expect(cards()).toHaveCount(3);await expect(button('需要你决定 0')).toBeVisible();checks.push('标签与状态计数一致');
 await button('按状态分组').click();await button('最早更新优先').click();await page.getByLabel('视图名称',{exact:true}).fill('课程工作');await button('保存为视图').click();await expect(button('视图：课程工作')).toBeVisible();await page.reload();await expect(cards()).toHaveCount(3);await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('workbench-views-preview')).current.group)).toBe('status');checks.push('保存视图重开恢复');
 await button('重置全部筛选').click();const review=button('查看任务：登录验证码倒计时修复');await review.click();await button('个人安排').click();await button('加入本次专注').click();await expect(button('移出本次专注')).toBeVisible();await button('本次专注').click();await expect(cards()).toHaveCount(1);checks.push('详情内加入本次专注');
 await button('稍后 1 小时').click();await expect(button('恢复处理')).toBeVisible();await button('收件箱').click();await expect(review).toHaveCount(0);await button('稍后处理').click();await expect(review).toBeVisible();await page.reload();await button('重置全部筛选').click();await button('稍后处理').click();await expect(review).toBeVisible();checks.push('延后持久化');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('workbench:demo-update',{detail:{id:'demo-2',patch:{revision:'new-result',summary:'新结果已返回'}}})));await expect(cards()).toHaveCount(0);await button('收件箱').click();await expect(review).toBeVisible();checks.push('新结果打破旧延后');
 await button('查看任务：个人工作台第一版').click();await button('个人安排').click();await expect(button('加入本次专注')).toBeVisible();await expect(button('稍后 1 小时')).toHaveCount(0);checks.push('决定事项不可延后');
 await button('组合筛选与保存视图').click();await button('移除视图：课程工作').click();await expect(button('视图：课程工作')).toHaveCount(0);checks.push('移除保存视图');
 await button('重置全部筛选').click();await button('收起组合筛选').click();await page.screenshot({path:`${output}/desktop.png`,fullPage:true});
 for(const width of [320,390,768,1100]){await page.setViewportSize({width,height:900});if(width===320)await button('关闭详情').click();await expect(page.getByLabel('搜索任务',{exact:true})).toBeVisible();if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error(`${width}px 横向溢出`);if(width===390)await page.screenshot({path:`${output}/mobile.png`,fullPage:true});}checks.push('320/390/768/1100px 布局');
 await page.setViewportSize({width:1440,height:1000});await page.goto(`${base}/?dark`);await page.screenshot({path:`${output}/dark.png`,fullPage:true});checks.push('深色布局');
 if(errors.length)throw Error(errors.join('\n'));await writeFile(`${output}/checks.json`,JSON.stringify({passed:true,checkedAt:new Date().toISOString(),checks,pageErrors:errors},null,2));console.log(`${checks.length} flexible view checks passed`);
}finally{await page.close();await browser.close();}
