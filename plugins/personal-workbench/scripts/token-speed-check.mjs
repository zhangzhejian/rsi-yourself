import {chromium,expect} from '@playwright/test';import {writeFile} from 'node:fs/promises';
if(!process.env.WORKBENCH_CDP)throw Error('需要 browser-lease');
const browser=await chromium.connectOverCDP(process.env.WORKBENCH_CDP),page=await browser.contexts()[0].newPage();
const output='artifacts/token-latency/optimized';const errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto('http://127.0.0.1:5187/?fleet&tokenDelay=1800');await expect(page.getByText('多主机集成预览 · 三台模拟主机，复用正式 Screen 与 RemoteReader')).toBeVisible();
 const began=Date.now();await page.getByRole('button',{name:'Token 用量页面',exact:true}).click();await expect(page.getByRole('button',{name:'本机 · 已连接',exact:true})).toBeVisible();const liveMs=Date.now()-began;
 await page.getByRole('button',{name:'本机 · 已连接',exact:true}).click();await expect(page.getByLabel('今日 Token 合计')).toContainText('10.0万');
 // Historical fixture is still pending, but live usage is visible.
 await expect(page.getByRole('button',{name:'打开用量会话：本机高用量任务',exact:true})).toHaveCount(0);
 const reads=await page.evaluate(()=>window.__tokenLiveReads);
 for(let i=0;i<6;i++){await page.evaluate(i=>window.dispatchEvent(new CustomEvent('workbench:host-status',{detail:{hostId:'remote-b',status:i%2?'online':'offline'}})),i);await expect(page.getByRole('button',{name:'本机 · 已连接',exact:true})).toBeVisible();}
 expect(await page.evaluate(()=>window.__tokenLiveReads)).toBe(reads);
 await expect(page.getByRole('button',{name:'打开用量会话：本机高用量任务',exact:true})).toBeVisible();
 await expect(page.getByText('整轮用量到达 · tok/s（独立刻度）',{exact:true})).toBeVisible();
 await expect(page.getByText('tok/s · 近 60 秒平均',{exact:true})).toBeVisible();
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)).toBe(false);
 await page.screenshot({path:output+'/speed-mobile.png',fullPage:true});expect(errors).toEqual([]);
 const report={passed:true,liveVisibleMs:liveMs,simulatedSnapshotMs:1800,checks:['实时用量先于历史统计显示','其他主机六次切换不重启本机实时请求','历史最终可用','到达量独立曲线','平均窗口明确标注','390px 无溢出'],pageErrors:errors};await writeFile(output+'/speed-ui.json',JSON.stringify(report,null,2));console.log(report);
}finally{await page.close();await browser.close();}
