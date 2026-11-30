import {chromium,expect} from '@playwright/test';import {writeFile,mkdir} from 'node:fs/promises';
if(!process.env.WORKBENCH_CDP)throw Error('需要 browser-lease 专属 websocket_url');
const browser=await chromium.connectOverCDP(process.env.WORKBENCH_CDP),page=await browser.contexts()[0].newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const output=process.env.WORKBENCH_ARTIFACTS||'artifacts/tokens',base=process.env.WORKBENCH_PREVIEW_URL||'http://127.0.0.1:5187';await mkdir(output,{recursive:true});const checks=[];
try{
 await page.setViewportSize({width:1440,height:1000});await page.goto(base+'/?fleet');await expect(page.getByText('多主机集成预览 · 三台模拟主机，复用正式 Screen 与 RemoteReader')).toBeVisible();await page.getByRole('button',{name:'Token 用量页面',exact:true}).click();
 await expect(page.getByLabel('今日 Token 合计')).toContainText('30.0万');await expect(page.getByRole('button',{name:'测试服务器 · 未接入',exact:true})).toBeVisible();await expect(page.getByRole('alert')).toContainText('已读取 2/3 台设备');checks.push('双设备汇总且未接入设备不算零');
 await page.screenshot({path:output+'/desktop.png',fullPage:true});
 await page.getByRole('button',{name:'开发服务器 · 已连接',exact:true}).click();await expect(page.getByLabel('今日 Token 合计')).toContainText('20.0万');checks.push('设备筛选');
 await page.getByRole('button',{name:'7 天',exact:true}).click();await expect(page.getByText(/近 7 天 140.0万/)).toBeVisible();await page.getByRole('button',{name:'90 天',exact:true}).click();await expect(page.getByText(/近 90 天 1800.0万/)).toBeVisible();checks.push('日期切换不混入旧范围数据');
 await page.getByRole('button',{name:'60 分钟',exact:true}).click();await expect(page.getByText('−60 分钟',{exact:true})).toBeVisible();checks.push('实时窗口切换');
 await page.getByRole('button',{name:'按项目',exact:true}).click();await expect(page.getByText('1. 演示项目',{exact:true})).toBeVisible();checks.push('项目排行');
 await page.evaluate(()=>window.addEventListener('workbench:navigation',e=>window.__navigation=e.detail));await page.getByRole('button',{name:'打开用量会话：远程高用量任务',exact:true}).click();expect(await page.evaluate(()=>window.__navigation)).toEqual({agentId:'same-id',serverId:'remote-a'});checks.push('会话跳转携带设备');
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('workbench:host-status',{detail:{hostId:'remote-a',status:'offline'}})));await expect(page.getByRole('button',{name:'开发服务器 · 离线',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'打开用量会话：远程高用量任务',exact:true})).toBeDisabled();await expect(page.getByText('暂无可用实时数据',{exact:true})).toBeVisible();await expect(page.getByLabel('今日 Token 合计')).toContainText('20.0万');checks.push('离线保留历史且不伪装实时速度');
 await page.screenshot({path:output+'/offline.png',fullPage:true});
 await page.getByRole('button',{name:'全部设备 3',exact:true}).click();await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);await page.screenshot({path:output+'/mobile.png',fullPage:true});checks.push('手机布局');
 await page.goto(base+'/?fleet&dark');await page.getByRole('button',{name:'Token 用量页面',exact:true}).click();await expect(page.getByLabel('今日 Token 合计')).toContainText('30.0万');await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:output+'/dark.png',fullPage:true});checks.push('深色布局');
 expect(errors).toEqual([]);await writeFile(output+'/ui-check.json',JSON.stringify({passed:true,checkedAt:new Date().toISOString(),checks,pageErrors:errors,scope:'Simulated connected hosts with production token UI, hooks and collector registry'},null,2));console.log(`Token UI checks passed: ${checks.length}`);
}finally{await page.close();await browser.close();}
