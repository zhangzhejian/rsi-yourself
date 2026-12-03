import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
if(!process.env.WORKBENCH_CDP)throw Error('先申请 browser-lease');
const browser=await chromium.connectOverCDP(process.env.WORKBENCH_CDP),page=await browser.contexts()[0].newPage(),checks=[],errors=[];
page.on('pageerror',e=>errors.push(e.message));
const base=process.env.WORKBENCH_PREVIEW_URL||'http://127.0.0.1:5193',out='artifacts/dashboard';await mkdir(out,{recursive:true});
const b=name=>page.getByRole('button',{name,exact:true}),cards=()=>page.getByRole('button',{name:/^查看任务：/}),tab=name=>page.getByRole('tab',{name,exact:true});
try{
 await page.setViewportSize({width:1440,height:1100});await page.goto(base+'/?busy');await page.evaluate(()=>{localStorage.removeItem('workbench-layout');localStorage.removeItem('workbench-views-preview');});await page.reload();
 await expect(cards().first()).toBeVisible();await tab('仪表盘视图').click();await expect(page.getByRole('heading',{name:'仪表盘',exact:true})).toBeVisible();await expect(cards()).toHaveCount(0);
 await expect(b('需要你处理 12')).toBeVisible();await expect(b('等你验收 12')).toHaveCount(2);await expect(b('正在推进 6')).toHaveCount(2);checks.push('切换到仪表盘，指标与演示数据一致');
 await page.reload();await expect(page.getByRole('heading',{name:'仪表盘',exact:true})).toBeVisible();checks.push('重开后保持仪表盘');
 const bar=page.getByRole('button',{name:/^1–7 天：/});await bar.hover();await expect(page.getByText(/^1–7 天：需要你 \d+ 项，等你验收 \d+ 项$/)).toBeVisible();checks.push('悬停显示数值');
 await b('需要你处理 12').click();await expect(cards()).toHaveCount(12);await expect(b('现在需要我')).toBeVisible();checks.push('指标跳转到对应列表');
 await b('重置全部筛选').click();await tab('仪表盘视图').click();await page.getByRole('button',{name:/^打开任务：/}).first().click();await expect(cards().first()).toBeVisible();await expect(b('下一条')).toBeVisible();checks.push('待处理队列打开任务详情');
 await tab('仪表盘视图').click();await page.getByRole('button',{name:/^course：共 \d+ 项/}).click();await expect(cards().first()).toBeVisible();await expect(page.getByText(/当前范围：项目：course/)).toBeVisible();checks.push('项目条跳转到项目筛选');
 await b('重置全部筛选').click();await tab('仪表盘视图').click();await page.screenshot({path:`${out}/desktop.png`,fullPage:true});
 await page.goto(base+'/?busy&dark');await expect(page.getByRole('heading',{name:'仪表盘',exact:true})).toBeVisible();await page.screenshot({path:`${out}/dark.png`,fullPage:true});checks.push('深色布局');
 for(const width of [320,390,768,1100]){await page.setViewportSize({width,height:900});await expect(b('需要你处理 12')).toBeVisible();if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error(`${width}px 横向溢出`);if(width===390)await page.screenshot({path:`${out}/mobile-390.png`,fullPage:true});}checks.push('320/390/768/1100px 无横向溢出');
 // 指挥中心：同一数据与跳转，深色霓虹样式
 await page.setViewportSize({width:1440,height:1100});await tab('指挥中心视图').click();await expect(page.getByRole('heading',{name:'指挥中心',exact:true})).toBeVisible();await expect(page.getByLabel(/^进行中 33 项：需要你 12，等你验收 12，正在推进 6，其他 3$/)).toBeVisible();await expect(b('需要你处理 12')).toBeVisible();checks.push('指挥中心刻度环与指标一致');
 await page.reload();await expect(page.getByRole('heading',{name:'指挥中心',exact:true})).toBeVisible();checks.push('重开后保持指挥中心');
 await expect(page.getByLabel('输出 30 token 每秒',{exact:true})).toBeVisible();await expect(page.getByLabel('Danny：未接入',{exact:true})).toBeVisible();await expect(page.getByLabel('Ouraca的Mac Mini：LIVE，输出 20 tok/s',{exact:true})).toBeVisible();const wave=page.getByLabel(/· 10 秒输出 /).last();await wave.hover();await expect(page.getByText(/· 10 秒输出 .+ tokens$/)).toBeVisible();await expect(page.getByText('≈ $12.50',{exact:true})).toBeVisible();await expect(page.getByText(/^花费按 LiteLLM 公开价估算 · Ouraca的Mac Mini 未计入/)).toBeVisible();await tab('仪表盘视图').click();await expect(page.getByText('实时流速',{exact:true})).toHaveCount(0);await tab('指挥中心视图').click();checks.push('实时流速：多设备合计、今日花费、未接入设备、悬停数值，仅在指挥中心显示');
 await page.getByRole('button',{name:/^Danny，未在线，5 项进行中/}).click();await expect(cards()).toHaveCount(5);checks.push('设备星图跳转到主机筛选');
 await b('重置全部筛选').click();await tab('指挥中心视图').click();await page.getByRole('button',{name:/^打开任务：/}).first().click();await expect(b('下一条')).toBeVisible();checks.push('等待雷达打开任务详情');
 await tab('指挥中心视图').click();await page.screenshot({path:`${out}/command-center.png`,fullPage:true});
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload();await expect(page.getByRole('heading',{name:'指挥中心',exact:true})).toBeVisible();if(await page.evaluate(()=>[...document.querySelectorAll('*')].some(e=>getComputedStyle(e).animationName!=='none')))throw Error('减少动态效果时仍有动画');await page.emulateMedia({reducedMotion:'no-preference'});checks.push('减少动态效果时停止动画');
 for(const width of [320,390]){await page.setViewportSize({width,height:900});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error(`指挥中心 ${width}px 横向溢出`);}checks.push('指挥中心 320/390px 无横向溢出');
 // 侧栏底部：正式 FlowFooter + 多主机 SDK 模拟（两台有采集器，一台未接入）
 await page.setViewportSize({width:700,height:520});await page.goto(base+'/?footer');await expect(b('实时 30 tok/s')).toBeVisible();await b('实时 30 tok/s').click();await expect(page.getByLabel('输出 30 token 每秒',{exact:true})).toBeVisible();await expect(page.getByLabel('测试服务器：未接入',{exact:true})).toBeVisible();await expect(page.getByLabel('今日花费约 $12.50',{exact:true})).toBeVisible();await expect(page.getByText(/未计入 · 3,000 tokens 无单价$/)).toBeVisible();await b('打开个人工作台').click();await expect(page.getByText('已请求打开：workbench')).toBeVisible();await expect(page.getByTestId('footer-popover')).toHaveCount(0);checks.push('侧栏底部实时流速：合计、今日花费、未接入设备、浮层打开工作台');
 await page.evaluate(()=>localStorage.removeItem('workbench-layout'));
 if(errors.length)throw Error(errors.join('\n'));await writeFile(`${out}/checks.json`,JSON.stringify({passed:true,checks,pageErrors:errors},null,2));console.log(`${checks.length} dashboard checks passed`);
}finally{await page.close();await browser.close();}
