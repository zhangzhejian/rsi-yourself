import {z} from 'zod';
import {substantive} from './names';
const evidenceSchema=z.object({text:z.string().max(700),quote:z.string().max(1400),role:z.enum(['user','assistant']),seq:z.number(),at:z.string().max(80),clipped:z.boolean()});
export type Evidence=z.infer<typeof evidenceSchema>;
export const decisionContextSchema=z.object({
 kind:z.enum(['decision','action']),steps:z.array(evidenceSchema).max(4),original:evidenceSchema.nullable(),request:evidenceSchema.nullable(),progress:evidenceSchema.nullable(),why:evidenceSchema.nullable(),question:evidenceSchema.nullable(),options:z.array(evidenceSchema).max(4),recommendation:evidenceSchema.nullable(),waiting:evidenceSchema.nullable(),history:z.array(evidenceSchema).max(2),notes:z.array(z.string().max(300)).max(8),
});
export type DecisionContext=z.infer<typeof decisionContextSchema>;
export type ContextRow={seqStart:number;timestamp:string;item:{type:string;text?:string}};
export function plainLines(text:string){let fenced=false;return text.replace(/<(INSTRUCTIONS|environment_context|system-reminder|developer_instructions)>[\s\S]*?<\/\1>/gi,'').split('\n').filter(line=>{if(/^\s*(```|~~~)/.test(line)){fenced=!fenced;return false;}return !fenced&&!/^\s*>/.test(line);}).map(raw=>({raw,text:raw.trim().replace(/^#{1,6}\s+|^[-*+]\s+/,'').replace(/\*\*/g,'')})).filter(x=>x.text);}
function evidence(row:ContextRow,text:string,quote=text):Evidence{return {text:text.slice(0,700),quote:quote.slice(0,1400),role:row.item.type==='user_message'?'user':'assistant',seq:row.seqStart,at:row.timestamp,clipped:text.length>700||quote.length>1400};}
function userEvidence(row:ContextRow|undefined){if(!row)return null;const cleaned=substantive(row.item.text??'');const source=(row.item.text??'').replace(/<(INSTRUCTIONS|environment_context|system-reminder|developer_instructions)>[\s\S]*?<\/\1>/gi,'').trim();return cleaned?evidence(row,cleaned,source):null;}
/** Extract quotations, never synthesize missing reasons, option impacts or test results. */
export function buildDecisionContext(input:{rows:ContextRow[];head?:ContextRow[];headComplete:boolean;latestSeq?:number;lastUserMessageAt:string|null;running:boolean;notes?:string[]}):DecisionContext{
 const rows=[...input.rows].sort((a,b)=>a.seqStart-b.seqStart),head=[...(input.head??[])].sort((a,b)=>a.seqStart-b.seqStart);
 const users=rows.filter(r=>r.item.type==='user_message'&&substantive(r.item.text??''));
 const original=input.headComplete?userEvidence(head.find(r=>r.item.type==='user_message'&&substantive(r.item.text??''))):null;
 const request=userEvidence(users.at(-1));
 const context:DecisionContext={kind:'decision',steps:[],original,request,progress:null,why:null,question:null,options:[],recommendation:null,waiting:null,history:[],notes:[...(input.notes??[])]};
 if(!original)context.notes.push('尚未定位会话起始目标；当前仅展示已读取的明确请求。');
 if(original&&request&&original.seq!==request.seq)context.notes.push('起始请求仅作背景；当前范围以后续用户请求为准。');
 const start=rows.findLastIndex(r=>r.item.type==='user_message');
 const latest=rows.slice(start+1).findLast(r=>r.item.type==='assistant_message'&&r.seqStart===input.latestSeq&&(!input.lastUserMessageAt||Date.parse(r.timestamp)>=Date.parse(input.lastUserMessageAt)));
 if(input.running||!latest){context.notes.push('当前没有可用的本轮最终回复；不沿用上一轮决定。');return decisionContextSchema.parse(context);}
 let followups=false;
 const lines=plainLines(latest.item.text??'').filter(line=>{if(/^#{1,6}\s*后续事项/.test(line.raw.trim())){followups=true;return false;}if(/^#{1,6}\s/.test(line.raw.trim())||/^【/.test(line.text))followups=false;return !followups;});
 const footerIndex=lines.findLastIndex(x=>/^【(?:需要你决定|需要你操作)】/.test(x.text));
 context.kind=footerIndex>=0&&lines[footerIndex].text.startsWith('【需要你操作】')?'action':'decision';
 const footerLines=footerIndex>=0?lines.slice(footerIndex+1).filter(x=>!/^#{1,6}\s/.test(x.raw.trim())):[];

 const isChoice=(text:string)=>/^(?:[A-DＡ-Ｄ](?:[.、：:）)]|[（(]|\s)|选项|方案|推荐|建议|如果|假如|不回复)/.test(text);
 const get=(pattern:RegExp)=>{const line=lines.findLast(x=>pattern.test(x.text));return line?evidence(latest,line.text,line.raw):null;};
 const field=(pattern:RegExp)=>{const index=lines.findLastIndex(x=>pattern.test(x.text));if(index<0)return null;const line=lines[index],text=line.text.replace(pattern,'').trim();if(text)return evidence(latest,text,line.raw);const next=lines[index+1];if(!next||/^#{1,6}\s/.test(next.raw)||/^[^：:]{1,18}[：:]/.test(next.text))return null;return evidence(latest,next.text,`${line.raw}\n${next.raw}`);};
 context.progress=field(/^(?:当前进展|现在做到哪里|已完成的工作|实际进展|进展)[：:]?\s*/)||(()=>{const line=lines.findLast((x,i)=>(footerIndex<0||i<=footerIndex)&&!isChoice(x.text)&&!/(?:如果|假如|若|将会|之后会)/.test(x.text)&&/(?:已(?:完成|实现|验证|交付|上线|部署|更新|提交|修复|入库|删|替换|补)|检查.*通过|测试通过|尚未上线|本地开发完成|本地验证)/.test(x.text));return line?evidence(latest,line.text,line.raw):null;})();
 context.why=field(/^(?:为何现在需要决定|为什么现在需要决定|需要决定的原因|决策背景|为什么需要你|背景与原因)[：:]?\s*/)||get(/^(?!【).*(?:下一步涉及|接下来需要|需要你的?授权|(?:因此|所以).*?(?:决定|确认|授权))/);
 context.question=field(/^(?:需要你决定|需要决定|当前决定|决策问题|需要你操作|需要操作)[：:]\s*/)||get(/^【(?:需要你决定|需要你操作)】/);
 const explicit=lines.filter(x=>/^(?:[A-DＡ-Ｄ](?:[.、：:）)]|[（(]|\s)|选项\s*[A-D一二三四1-4]|方案[一二三四1-4])/.test(x.text));
 const footerChoices=footerLines.filter(x=>/^\s*(?:[-*+]\s|\d+[.)、]\s)/.test(x.raw)&&!/不回复|不回应|沉默/.test(x.text));
 if(context.kind==='action')context.steps=footerChoices.slice(0,4).map(x=>evidence(latest,x.text,x.raw));
 else context.options=(explicit.length?explicit:footerChoices).slice(0,4).map(x=>evidence(latest,x.text,x.raw));
 context.recommendation=field(/^(?:推荐及理由|推荐与理由|推荐方案|推荐项|建议选择)[：:]\s*/)||get(/^推荐[：:]|^建议[：:]|^我的建议|推荐.*(?:因为|理由|便于|可以)/);
 context.waiting=field(/^(?:不回复时|不回复的处理|等待期间)[：:]\s*/)||get(/不回复|不回应|沉默/);
 context.history=rows.filter(r=>r.item.type==='assistant_message'&&r.seqStart<latest.seqStart&&r.seqStart<(rows[start]?.seqStart??Infinity)).slice(-2).map(r=>{const lines=plainLines(r.item.text??'');const line=lines.findLast(l=>/^【/.test(l.text))??lines[0];return line?evidence(r,line.text,line.raw):null;}).filter((e):e is Evidence=>!!e);
 return decisionContextSchema.parse(context);
}
/** On-demand head read; the existing tail snapshot anchors the decision to the current reply. */
export async function readDecisionContext(input:Omit<Parameters<typeof buildDecisionContext>[0],'head'|'headComplete'> & {epoch?:string|number;head:()=>Promise<{entries:ContextRow[];gap?:unknown;staleCursor?:unknown;hasOlder?:boolean;epoch?:unknown}>}):Promise<DecisionContext>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{const head=await Promise.race([input.head(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),6000);})]);
 const complete=!head.gap&&!head.staleCursor&&head.hasOlder===false&&(input.epoch===undefined||head.epoch===input.epoch);
 return buildDecisionContext({...input,head:head.entries,headComplete:complete,notes:[...(input.notes??[]),'按需读取开头最多 40 条、末尾最多 60 条记录；中间历史未完整扫描。']});
 }catch{return buildDecisionContext({...input,head:[],headComplete:false,notes:[...(input.notes??[]),'会话开头读取失败或超时，未补写原始目标。']});}finally{clearTimeout(timer);}
}
