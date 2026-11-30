import {namesFromMessages} from '../shared/names';
import {classify,closeout,emptyAnnotation,type Board,type Task} from '../shared/model';
const examples=[
 ['decision','个人工作台第一版','【需要你决定】个人工作台：本地开发完成，等待确认是否安装。\n- A（推荐）：并行安装，保留原观测台，便于对照。\n- B：暂不安装，继续在预览中体验。\n- 你不回复的话，我不安装，保留源码与测试结果。'],
 ['action','测试环境登录验证','【需要你操作】课程测试：请在测试环境完成登录，随后继续验证。\n- 在测试环境用自己的账号登录一次，完成后回复“已登录”。\n- 你不回复的话，验证暂停，不影响其他任务。'],
 ['review','登录验证码倒计时修复','【已完成】登录验证码倒计时：本地修复完成，8 项测试通过；尚未上线。\n产物：[修复说明](https://example.com/report)'],
 ['running','Agent 工作流规范整理',''],
 ['blocked','部署验证','【受阻】部署验证：外部测试服务不可用，等待恢复。'],
 ['unknown','课程执行记录分析','已整理出关键差异，下一步核查原始记录。'],
] as const;
export function fixture():Board{return {tasks:examples.map(([bucket,title,reply],i)=>{const annotation=emptyAnnotation();if(i===0)annotation.decision={question:'是否并行安装个人工作台？',context:'本地验证已完成，安装后新增独立侧栏入口。',options:'A. 并行安装：保留原观测台，便于对照。\nB. 暂不安装：继续预览。',recommendation:'推荐 A，方便用真实任务验证。',waiting:'不回复时不安装，保留源码与测试结果。'};return {id:`demo-${i}`,...namesFromMessages(title,[i===0?'开发个人工作台并准备安装':title,...(i===0?['好的 那你改一下']:[])]),reply,workspace:'/Projects/personal-work',provider:i%2?'claude':'codex',status:bucket==='running'?'running':'idle',updatedAt:new Date(Date.now()-[2*3600e3,25*60e3,26*3600e3,3*60e3,50*60e3,4*86400e3][i]).toISOString(),revision:`round-${i}`,version:0,bucket,...(()=>{const state=classify({status:bucket==='running'?'running':'idle',permission:false,error:false,background:false,reply,accepted:false});return {reason:state.reason,...closeout(reply,state)};})(),source:`demo-${i} · 演示回复 · seq 12–12`,warning:'',annotation} satisfies Task;}),fetchedAt:new Date().toISOString(),truncated:false,warning:''};}
