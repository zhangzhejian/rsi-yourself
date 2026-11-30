/** Conservative extracts, not semantic model-generated titles. Never replace a Paseo/user-set name. */
export type TaskNames={title:string;titleOrigin:'paseo'|'first-request'|'fallback';taskTitle:string;taskTitleOrigin:'user'|'inherited'|'session'};
function clean(text:string){
 return text.replace(/<(INSTRUCTIONS|environment_context|system-reminder|developer_instructions)>[\s\S]*?<\/\1>/gi,'\n').replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g,'\n').split('\n').map(s=>s.trim()).filter(s=>s&&!/^(#\s*AGENTS\.md instructions|<[^>]+>|>|\[Image\s|<image\s)/i.test(s)).join(' ').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/\s+/g,' ').trim();
}
export function substantive(text:string):string|null{
 const t=clean(text),plain=t.replace(/[\s，。！？、,.!?：:]/g,'').toLowerCase();
 if(!plain||/^(好|好的|好吧|行|可以|是的|嗯|收到|明白|同意|确认|继续|继续吧|继续执行|执行|开始|ok|okay|yes|goahead|continue|[abc123])+$/.test(plain))return null;
 if(/^(好的?|可以|行)?(那|那么)?(你|请|麻烦你)?(继续|改一下|修改一下|调整一下|优化一下|参考一下|参考下|优化下|调整下|做一下|处理一下|执行一下|照这个做|按这个做|按推荐来)(吧|呢|啊)?$/.test(plain))return null;
 if(/^(这个|这里|那个|那里|这块|那块|再)(改一下|优化下|优化一下|调整下|调整一下|参考下|参考一下)(吧|呢|啊)?$/.test(plain))return null;
 if(/^#?\s*AGENTS\.md/i.test(t)||t.length<2)return null;
 return t;
}
function excerpt(text:string,max=80){const t=text.replace(/^(?:请你|请|麻烦你|帮我|能否|能不能)\s*/,'').trim();if(t.length<=max)return t;let out='';for(const char of t){if(out.length+char.length>max-1)break;out+=char;}return out+'…';}
export function namesFromMessages(sessionTitle:string,users:readonly string[],initialUsers:readonly string[]=[]):TaskNames{
 const original=sessionTitle.trim(),first=initialUsers.map(substantive).find((s):s is string=>!!s);
 const title=original|| (first?excerpt(first,64):'未命名会话'),titleOrigin=original?'paseo':first?'first-request':'fallback';
 for(let i=users.length-1;i>=0;i--){const task=substantive(users[i]);if(task)return {title,titleOrigin,taskTitle:excerpt(task),taskTitleOrigin:i===users.length-1?'user':'inherited'};}
 return {title,titleOrigin,taskTitle:excerpt(title),taskTitleOrigin:'session'};
}
