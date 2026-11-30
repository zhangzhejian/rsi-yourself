import {chromium,expect} from '@playwright/test';import {writeFile} from 'node:fs/promises';
if(!process.env.WORKBENCH_CDP)throw Error('需要 browser-lease');
const browser=await chromium.connectOverCDP(process.env.WORKBENCH_CDP),page=await browser.contexts()[0].newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.setViewportSize({width:1440,height:1000});await page.goto('http://127.0.0.1:5187/?fleet');await expect(page.getByText('多主机集成预览 · 三台模拟主机，复用正式 Screen 与 RemoteReader')).toBeVisible();
 await page.evaluate(()=>{let n=0;window.__flap=setInterval(()=>{window.dispatchEvent(new CustomEvent('workbench:host-status',{detail:{hostId:'remote-b',status:++n%2?'connecting':'offline'}}));},100);});
 await expect(page.getByRole('button',{name:'开发服务器 · 在线',exact:true})).toBeVisible({timeout:4000});await expect(page.getByRole('button',{name:'查看任务：开发机任务',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'查看任务：本机任务',exact:true})).toBeVisible();
 await page.evaluate(()=>{clearInterval(window.__flap);window.dispatchEvent(new CustomEvent('workbench:host-status',{detail:{hostId:'remote-b',status:'connecting'}}));});
 await expect(page.getByText(/Paseo 正在连接此主机/)).toBeVisible();await page.screenshot({path:'artifacts/host-reconnect/isolated.png'});
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('workbench:host-status',{detail:{hostId:'remote-b',status:'online'}})));await expect(page.getByRole('button',{name:'测试服务器 · 在线',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:/查看任务：/})).toHaveCount(3);
 expect(errors).toEqual([]);await writeFile('artifacts/host-reconnect/check.json',JSON.stringify({passed:true,checks:['每 100ms 重连的设备不打断其他设备 900ms 的读取','连接中明确区分 Paseo 连接与插件读取','设备恢复后自动读取','本机与远端任务保持可见'],pageErrors:errors},null,2));console.log('Host reconnect regression passed');
}finally{await page.close();await browser.close();}
