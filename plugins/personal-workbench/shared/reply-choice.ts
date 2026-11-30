import {footer,type Task} from './model';
import {plainLines} from './decision-context';
export type ReplyChoice={text:string;recommended:boolean};
export function replyChoices(task:Task):{choices:ReplyChoice[];hint:string}{
 const fallback=(hint:string)=>({choices:[],hint});
 if(task.stale||task.bucket!=='decision'||!task.source||task.warning||/权限/.test(task.reason))return fallback('请查看当前情况后填写回复。');
 const f=footer(task.reply);if(f?.tag!=='需要你决定')return fallback('未找到明确的当前决定，请填写回复。');
 const lines=plainLines(task.reply).map(l=>l.text);
 if(/请(?:提供|补充|填写)|待(?:提供|补充|确定)|费用另计/.test(task.reply))return fallback('还缺少必要信息，请补充后再决定。');
 if(/请(?:先|开声音)|先(?:听|看|检查|核查|验证).{0,30}(?:再|后).{0,15}(?:决定|选择|确认)/.test(task.reply))return fallback('决定前请先查看作品或核查结果；完成后在这里填写你的选择。');
 if(/另有|另[一二三四五\d]+项|逐项|分别确认|多项.{0,8}确认/.test(task.reply))return fallback('这里包含多项决定，请明确填写本次授权的事项，其他事项保持待确认。');
 const explicit=lines.filter(l=>/^[A-D][：:、.)）]/.test(l));
 const candidates=explicit.length?explicit:f.card.filter(l=>!/(?:不回复|沉默|不回应)/.test(l));
 if(!candidates.length||candidates.length>4||candidates.some(l=>l.length>=300||/待补充|待确认|待定|稍后提供/.test(l)))return fallback('方案或条件不完整，请填写具体回复。');
 const rec=lines.find(l=>/^推荐(?:及理由|与理由|方案|项)?[：:]/.test(l));
 const marked=candidates.map(text=>({text,recommended:/(?:^|[（(：:，,\s])推荐/.test(text)||!!(rec&&/^[A-D]/.test(text)&&new RegExp(`推荐\\s*${text[0]}(?:[，,。\\s]|$)`).test(rec))}));
 if(marked.filter(c=>c.recommended).length!==1)return fallback('尚未识别出唯一推荐，请填写你的选择。');
 return {choices:marked,hint:'选择只生成草稿；确认发送后，Agent 才会收到指令。'};
}
export function choiceDraft(choice:ReplyChoice){return `我选择以下方案，请按此范围执行：\n${choice.text}\n\n其他未明确选择的事项保持待确认。`;}
