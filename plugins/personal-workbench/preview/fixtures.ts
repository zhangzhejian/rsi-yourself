import {buildDecisionContext,type ContextRow} from '../shared/decision-context';
import {namesFromMessages} from '../shared/names';
import {classify,closeout,emptyAnnotation,type Board,type Task} from '../shared/model';
const examples=[
 ['decision','个人工作台第一版','当前进展：本地开发完成，界面检查已通过；尚未在真实多设备环境验证。\n决策背景：下一步要把插件安装到日常使用的 Paseo，开始读取真实会话，因此需要你决定是否接入。\n需要决定：是否现在安装个人工作台？\nA：并行安装，保留原观测台；可以查看真实会话，但多设备表现仍需验证。\nB：继续用演示数据预览；不改变现有环境，暂时无法验证真实会话体验。\n推荐及理由：推荐 B，先确认信息足够清楚，再接入真实会话，避免把难用的流程带入日常工作。\n不回复时：保留预览，不安装插件。\n【需要你决定】个人工作台：本地开发完成，等待确认是否安装。'],
 ['action','测试环境登录验证','【需要你操作】课程测试：请在测试环境完成登录，随后继续验证。\n- 在测试环境用自己的账号登录一次，完成后回复“已登录”。\n- 你不回复的话，验证暂停，不影响其他任务。'],
 ['review','登录验证码倒计时修复','【已完成】登录验证码倒计时：本地修复完成，8 项测试通过；尚未上线。\n产物：[修复说明](https://example.com/report)'],
 ['running','Agent 工作流规范整理',''],
 ['blocked','部署验证','【受阻】部署验证：外部测试服务不可用，等待恢复。'],
 ['unknown','课程执行记录分析','已整理出关键差异，下一步核查原始记录。'],
] as const;
export function fixture():Board{return {tasks:examples.map(([bucket,title,reply],i)=>{const annotation=emptyAnnotation();return {decisionContext:demoContext(i,reply),id:`demo-${i}`,...namesFromMessages(title,[i===0?'开发个人工作台并准备安装':title,...(i===0?['好的 那你改一下']:[])]),reply,workspace:'/Projects/personal-work',workspaceId:`workspace-${i}`,project:i%2?'/Projects/course':'/Projects/personal-work',workspaceLabels:i%2?['课程']:['工具'],provider:i%2?'claude':'codex',status:bucket==='running'?'running':'idle',updatedAt:new Date(Date.now()-[2*3600e3,25*60e3,26*3600e3,3*60e3,50*60e3,4*86400e3][i]).toISOString(),revision:`round-${i}`,version:0,bucket,...(()=>{const state=classify({status:bucket==='running'?'running':'idle',permission:false,error:false,background:false,reply,accepted:false});return {reason:state.reason,...closeout(reply,state)};})(),source:`demo-${i} · 演示回复 · seq 12–12`,warning:'',annotation} satisfies Task;}),fetchedAt:new Date().toISOString(),truncated:false,warning:''};}

export function demoContext(i:number,reply:string){
 const row=(seq:number,role:string,text:string):ContextRow=>({seqStart:seq,timestamp:new Date(Date.UTC(2026,10,30,0,seq)).toISOString(),item:{type:role,text}});
 const initial=row(1,'user_message',i===0?'帮我做一个个人工作台，把本机和 Mac mini 上各个会话需要我处理的事集中起来，减少反复切换。':'验证课程测试环境登录流程。');
 const previous=row(3,'assistant_message','【已完成】已准备独立插件预览，接下来检查交互是否清楚。');
 const request=row(5,'user_message','先保留原观测台，用预览确认好用，再考虑接入真实会话。');
 const ack=row(7,'user_message','好的，继续');
 const latest=row(12,'assistant_message',reply);
 return buildDecisionContext({rows:[initial,previous,request,ack,latest],head:[initial],headComplete:true,latestSeq:12,lastUserMessageAt:ack.timestamp,running:i===3,notes:['演示：多轮对话经正式提取逻辑生成，没有预填决策备注。']});
}
/** Denser demo for the dashboard: 36 sessions over three hosts and seven projects, deterministic. */
export function busyFixture():Board{
 const base=fixture(),projects=['personal-work','course','selfmedia-workbench','wechat-personal-agent','duopet','mingli','botlearn-course'],hosts=[['host-a','MacBook-Pro-24.local'],['host-b','Ouraca的Mac Mini'],['host-c','Danny']] as const;
 const buckets=['decision','review','running','review','action','unknown','review','blocked','review','accepted','decision','running'] as const;
 const ages=[5,40,90,200,600,1500,2900,5000,9000,14000,30000];
 const tasks=Array.from({length:36},(_,i)=>{const bucket=buckets[i%buckets.length],t=base.tasks.find(x=>x.bucket===bucket)??base.tasks.find(x=>x.bucket==='review')!,[hostId,hostLabel]=hosts[i%7<4?0:i%7<6?1:2];
  return {...t,id:`busy-${i}`,bucket,status:bucket==='running'?'running':'idle',hostId,hostLabel,project:`/Projects/${projects[(i*5)%projects.length]}`,workspace:`/Projects/${projects[(i*5)%projects.length]}`,updatedAt:new Date(Date.now()-ages[(i*7)%ages.length]*60e3).toISOString(),revision:`busy-round-${i}`};});
 return {...base,tasks,hosts:[{id:'host-a',label:'MacBook-Pro-24.local',status:'online',sync:'live',error:'',updatedAt:new Date().toISOString()},{id:'host-b',label:'Ouraca的Mac Mini',status:'online',sync:'polling',error:'',updatedAt:new Date().toISOString()},{id:'host-c',label:'Danny',status:'offline',sync:'polling',error:'Paseo 尚未连接此主机',updatedAt:''}]};
}
