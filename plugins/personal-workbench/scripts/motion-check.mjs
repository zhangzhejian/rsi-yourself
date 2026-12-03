import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
if(!process.env.WORKBENCH_CDP)throw new Error('需要 browser-lease 的专属 websocket_url');
const output='artifacts/motion';await mkdir(output,{recursive:true});
const browser=await chromium.connectOverCDP(process.env.WORKBENCH_CDP);
const context=await browser.newContext({viewport:{width:1440,height:1000},recordVideo:{dir:output,size:{width:1440,height:1000}},reducedMotion:'no-preference'});
const page=await context.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
try{
 await page.goto((process.env.WORKBENCH_PREVIEW_URL||'http://127.0.0.1:5187'));await expect(page.getByText('交互预览 · 演示数据，与真实会话及验收记录隔离')).toBeVisible();
 const spinner=page.getByTestId('running-spinner').first(),ripple=page.getByTestId('attention-ripple').first();
 await expect(spinner).toHaveCSS('animation-duration','1.1s');await expect(ripple).toHaveCSS('animation-duration','1.9s');
 const before=await spinner.evaluate(el=>getComputedStyle(el).transform);await page.waitForTimeout(250);const after=await spinner.evaluate(el=>getComputedStyle(el).transform);if(before===after)throw new Error('旋转标记连续帧没有变化');
 const beforeRipple=await ripple.evaluate(el=>getComputedStyle(el).opacity);await page.waitForTimeout(250);const afterRipple=await ripple.evaluate(el=>getComputedStyle(el).opacity);if(beforeRipple===afterRipple)throw new Error('扩散光圈连续帧没有变化');
 await page.getByRole('button',{name:'正在推进 1',exact:true}).click();
 const segment=page.getByTestId('activity-track').locator(':scope > div');await expect(segment).toHaveCSS('animation-duration','1.8s');const sweepBefore=await segment.evaluate(el=>getComputedStyle(el).transform);await page.waitForTimeout(250);if(sweepBefore===await segment.evaluate(el=>getComputedStyle(el).transform))throw new Error('运行扫光没有移动');
 await page.waitForTimeout(2400);await page.screenshot({path:`${output}/running.png`});
 await page.getByRole('button',{name:'全部状态 6',exact:true}).click();
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('workbench:demo-update',{detail:{id:'demo-0',patch:{updatedAt:new Date().toISOString()}}})));
 await expect(page.getByTestId('change-flash')).toHaveCount(0);
 await page.evaluate(()=>window.dispatchEvent(new CustomEvent('workbench:demo-update',{detail:{id:'demo-0',patch:{bucket:'review',status:'idle',revision:'motion-new',summary:'需要决定的任务已经交付，等待核查。'}}})));
 await expect(page.getByTestId('change-flash')).toHaveCount(1);await expect(page.getByTestId('change-flash')).toHaveCSS('animation-duration','1.3s');
 await expect.poll(()=>page.getByTestId('count-motion').evaluateAll(els=>els.filter(el=>getComputedStyle(el).animationDuration==='0.4s').length)).toBeGreaterThan(0);
 await page.waitForTimeout(1600);await page.emulateMedia({reducedMotion:'reduce'});
 await expect(page.getByTestId('attention-ripple')).toHaveCount(0);await expect(page.getByTestId('running-spinner').first()).toHaveCSS('animation-name','none');
 await expect.poll(()=>page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
 if(errors.length)throw new Error(errors.join('\n'));
 await writeFile(`${output}/motion-check.json`,JSON.stringify({checkedAt:new Date().toISOString(),passed:true,checks:['运行标记连续帧旋转','待处理光圈连续帧扩散','运行条连续帧扫光','普通同步不触发高亮','语义状态变化触发高亮','数量变化触发弹跳','减少动态效果停止动画'],pageErrors:errors},null,2));
 console.log('Motion checks passed: 7 checks, including sampled frames and reduced motion');
}finally{await context.close();const video=page.video();if(video)await video.saveAs(`${output}/motion-demo.webm`);await browser.close();}
