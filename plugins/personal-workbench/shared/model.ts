import {decisionContextSchema} from './decision-context';
import { z } from 'zod';
import {hostSchema} from './host';
export const buckets = ['decision','action','blocked','review','running','unknown','accepted'] as const;
export type Bucket = typeof buckets[number];
export const labels: Record<Bucket,string> = { decision:'需要你决定', action:'需要你操作', blocked:'执行异常 / 受阻', review:'等你验收', running:'正在推进', unknown:'待梳理', accepted:'已验收' };
export const stageKeys = ['implementation','deployment','effect'] as const;
export const stageLabels = { implementation:'实施', deployment:'上线 / 交付', effect:'效果' };
export const stageSchema = z.object({status:z.enum(['unknown','verified','na']), evidence:z.string().max(4000)});
export const annotationSchema = z.object({
  goal:z.string().max(2000), result:z.string().max(4000), limitations:z.string().max(4000),
  decision:z.object({question:z.string().max(2000),context:z.string().max(3000),options:z.string().max(4000),recommendation:z.string().max(2000),waiting:z.string().max(2000)}),
  stages:z.object({implementation:stageSchema,deployment:stageSchema,effect:stageSchema}), accepted:z.boolean(),
});
export type Annotation = z.infer<typeof annotationSchema>;
export function emptyAnnotation(): Annotation { return {goal:'',result:'',limitations:'',decision:{question:'',context:'',options:'',recommendation:'',waiting:''},stages:{implementation:{status:'unknown',evidence:''},deployment:{status:'unknown',evidence:''},effect:{status:'unknown',evidence:''}},accepted:false}; }
export const taskSchema = z.object({decisionContext:decisionContextSchema.optional(), id:z.string(), hostId:z.string().optional(),hostLabel:z.string().optional(),stale:z.boolean().optional(),title:z.string(),titleOrigin:z.enum(['paseo','first-request','fallback']).optional(),taskTitle:z.string().max(80).optional(),taskTitleOrigin:z.enum(['user','inherited','session']).optional(), workspace:z.string(),workspaceMetadataMissing:z.boolean().optional(),workspaceId:z.string().max(256).optional(),project:z.string().max(3000).optional(),workspaceLabels:z.array(z.string().max(200)).max(100).optional(), provider:z.string(), status:z.string(), updatedAt:z.string(), revision:z.string(), version:z.number(), bucket:z.enum(buckets), reason:z.string(), summary:z.string(), card:z.array(z.string()).optional(), reply:z.string(), source:z.string(), warning:z.string(), annotation:annotationSchema });
export type Task = z.infer<typeof taskSchema>;
export const boardSchema = z.object({tasks:z.array(taskSchema),hosts:z.array(hostSchema).optional(),fetchedAt:z.string(),truncated:z.boolean(),warning:z.string()});
export type Board = z.infer<typeof boardSchema>;
/** Only a standalone status line outside code/quotes is treated as a footer. Never infer completion from keywords.
 * `card` holds the lines right after the status line (options, impact, recommendation, default when silent). */
export function footer(text:string): {tag:string;summary:string;card:string[]} | null {
  let fenced=false, result:null|{tag:string;summary:string;card:string[]}=null, collecting=false;
  for (const line of text.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) {fenced=!fenced;collecting=false;continue;}
    if(fenced) continue;
    const clean=line.trim().replace(/^\*\*|\*\*$/g,'');
    const match=clean.match(/^【(需要你决定|需要你操作|进行中|受阻|调研报告|已完成)】\s*(.*)$/);
    if(match){result={tag:match[1],summary:match[2],card:[]};collecting=true;continue;}
    if(!collecting||!result) continue;
    if(!clean||/^(#|>|---)/.test(clean)||result.card.length>=6){collecting=false;continue;}
    result.card.push(clean.replace(/^([-*+]|\d+[.)])\s+/,'').slice(0,300));
  }
  return result;
}
export function classify(input:{status:string;permission:boolean;error:boolean;background:boolean;reply:string;accepted:boolean}):{bucket:Bucket;reason:string} {
  if(input.permission) return {bucket:'decision',reason:'Paseo 正在等待权限处理，请在原会话决定'};
  if(input.error || input.status==='error') return {bucket:'blocked',reason:'Paseo 报告执行错误'};
  if(input.status==='running'||input.status==='initializing'||input.background) return {bucket:'running',reason:'宿主报告仍在执行'};
  const f=footer(input.reply);
  if(f?.tag==='需要你决定') return {bucket:'decision',reason:'最新回复明确请求你决定'};
  if(f?.tag==='需要你操作') return {bucket:'action',reason:'最新回复明确请求你操作'};
  if(f?.tag==='受阻') return {bucket:'blocked',reason:'最新回复报告受阻'};
  if(input.accepted) return {bucket:'accepted',reason:'你已验收这一版本；不代表其他轮次已完成'};
  if(f?.tag==='已完成'||f?.tag==='调研报告') return {bucket:'review',reason:'Agent 自述已交付，等待你核查证据'};
  if(f?.tag==='进行中') return {bucket:'unknown',reason:'回复称仍在进行，但宿主未报告运行；需要核对'};
  return {bucket:'unknown',reason:input.reply?'未识别明确收尾状态，请查看原文':'未取得当前轮回复；不能判定完成'};
}
/** Summary and card shown on the task. When the host state (permission, error, running) decides the bucket, the reply's card is not the current ask, so it is hidden. */
export function closeout(reply:string,state:{bucket:Bucket;reason:string}):{summary:string;card:string[]} {
  const f=footer(reply),hostDriven=/^(Paseo|宿主)/.test(state.reason);
  return {summary:f?.summary||state.reason,card:f&&!hostDriven?f.card:[]};
}
export function validateAnnotation(value:Annotation,bucket:Bucket) {
  annotationSchema.parse(value);
  for(const key of stageKeys) if(value.stages[key].status!=='unknown'&&!value.stages[key].evidence.trim()) throw new Error(`${stageLabels[key]}：请填写验证证据或不适用原因`);
  if(value.accepted) {
    if(!['review','unknown','accepted'].includes(bucket)) throw new Error('运行、受阻或等待你处理的任务不能验收');
    if(stageKeys.some(k=>value.stages[k].status==='unknown')||!stageKeys.some(k=>value.stages[k].status==='verified')) throw new Error('请核查三个阶段：至少一项已验证，其余填写不适用原因');
  }
}
export function artifactLinks(text:string):Array<{label:string;url:string}> {
  const links=[...text.matchAll(/\[([^\]\n]{1,160})\]\((https?:\/\/[^\s)]+)\)/g)].map(m=>({label:m[1],url:m[2]}));
  return [...new Map(links.filter(x=>{try{const u=new URL(x.url);return !u.username&&!u.password;}catch{return false;}}).map(x=>[x.url,x])).values()].slice(0,12);
}
