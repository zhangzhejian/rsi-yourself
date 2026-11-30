import {useRef,useState} from 'react';
import {View,Text,TextInput,Pressable} from 'react-native';
import type {Palette} from './board';
import type {Task} from '../shared/model';
import {artifactLinks} from '../shared/model';
import {taskKey} from '../shared/fleet';
import {replyChoices,choiceDraft} from '../shared/reply-choice';
import type {PreparedReply,ReplyApi,ReplyResult} from './reply-api';
type Draft={prepared?:PreparedReply;text:string;editing:boolean;result?:ReplyResult;error:string};
const drafts=new Map<string,Draft>();
export function ReplyComposer({task,api,p,openLink,openAgent,preview}:{task:Task;api:ReplyApi;p:Palette;openLink:(url:string)=>void;openAgent:()=>void;preview?:boolean}){
 const k=taskKey(task),[draft,setDraft]=useState<Draft>(()=>drafts.get(k)??{text:'',editing:false,error:''}),[busy,setBusy]=useState(false),[expanded,setExpanded]=useState(()=>!!drafts.get(k));const lock=useRef(false);const [showSource,setShowSource]=useState(false);
 const patch=(v:Partial<Draft>)=>setDraft(d=>{const next={...d,...v};drafts.set(k,next);return next;});
 const run=async(fn:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);try{await fn();}catch(e){patch({error:e instanceof Error?e.message:String(e)});}finally{lock.current=false;setBusy(false);}};
 const shortcut=replyChoices({...task,reply:task.reply||`【需要你决定】${task.summary}\n${(task.card??[]).map(l=>'- '+l).join('\n')}`}).choices.find(c=>c.recommended);
 const prepare=(useRecommendation=false)=>run(async()=>{const prepared=await api.prepare(task);patch({prepared,error:'',editing:!!draft.text||!!prepared.receipt,...(prepared.receipt?{text:prepared.receipt.text,result:prepared.receipt.state}:{})});if(useRecommendation&&!prepared.receipt&&prepared.task.revision===task.revision){const recommended=replyChoices(prepared.task).choices.find(c=>c.recommended);if(recommended)patch({text:choiceDraft(recommended),editing:true});}setExpanded(true);});
 const button=(label:string,onPress:()=>void,primary=false,disabled=false)=><Pressable accessibilityRole="button" accessibilityLabel={label} disabled={busy||disabled} onPress={onPress} style={{alignSelf:'flex-start',maxWidth:'100%',paddingHorizontal:12,paddingVertical:7,borderRadius:8,borderWidth:1,borderColor:primary?p.accent:p.line,backgroundColor:primary?p.accent:p.panel,opacity:busy||disabled?.5:1}}><Text style={{color:primary?p.onAccent:p.ink,fontSize:12,fontWeight:'600',lineHeight:18}}>{label}</Text></Pressable>;
 const old=!!draft.prepared&&(task.stale||task.revision!==draft.prepared.task.revision||task.bucket!==draft.prepared.task.bucket);
 const choices=draft.prepared?replyChoices(draft.prepared.task):null;
 if(/权限/.test(task.reason))return button('到原会话处理权限',openAgent);
 if(!draft.prepared&&!['decision','action','blocked','unknown','review'].includes(task.bucket))return null;
 const open=busy||!!draft.error||(expanded&&!!draft.prepared);
 return <View style={{gap:10,flexShrink:1,...(open?{width:'100%'}:{})}}>
  {!expanded&&button(shortcut?'选择推荐方案':'在此决定 / 回复',()=>draft.prepared?setExpanded(true):void prepare(!!shortcut),['decision','action','blocked'].includes(task.bucket),!!task.stale||/权限/.test(task.reason))}
  {busy&&<Text style={{color:p.muted,fontSize:12}}>正在核对会话或发送，请稍候…</Text>}
  {!!draft.error&&<View style={{gap:8}}><Text accessibilityRole="alert" style={{color:p.ink}}>{draft.error}</Text>{!draft.result&&button('重新核对会话',()=>void prepare())}{button('打开原会话',openAgent)}</View>}
  {expanded&&draft.prepared&&<View style={{gap:12,padding:14,backgroundColor:p.tint,borderRadius:10}}>
   <Text style={{color:p.ink,fontWeight:'700'}}>当前决定：{draft.prepared.task.decisionContext?.question?.text||draft.prepared.task.summary}</Text>
   {draft.prepared.task.card?.map((line,i)=><Text key={i} style={{color:p.ink,fontSize:13,lineHeight:21}}>{line}</Text>)}
   {button(showSource?'收起当前完整回复':'查看当前完整回复',()=>setShowSource(v=>!v))}
   {showSource&&<Text selectable style={{color:p.muted,fontSize:12,lineHeight:20}}>{draft.prepared.task.reply}</Text>}
   {choices?.hint.startsWith('决定前')&&!artifactLinks(draft.prepared.task.reply).length&&<Text style={{color:p.muted}}>作品入口未提供，请打开原会话查看。</Text>}
   {artifactLinks(draft.prepared.task.reply).map(link=><View key={link.url}>{button(`查看作品 / 结果：${link.label}`,()=>openLink(link.url))}</View>)}
   {draft.result==='sent'&&old&&!task.stale&&task.bucket!=='running'&&button('处理新一轮决定',()=>{drafts.delete(k);setDraft({text:'',editing:false,error:''});setExpanded(false);})}
   {!draft.result&&!old&&<><Text style={{color:p.muted,fontSize:12}}>{choices?.hint}</Text>{choices?.choices.map((choice,i)=><View key={i}>{button(`${choice.recommended?'选择推荐':'选择方案'}：${choice.text.slice(0,65)}${choice.text.length>65?'…':''}`,()=>patch({text:choiceDraft(choice),editing:true,error:''}),choice.recommended)}</View>)}{button('填写其他回复',()=>patch({editing:true,error:''}))}</>}
   {old&&!draft.result&&<><Text style={{color:p.ink}}>会话已有更新或来源离线。草稿已保留，请重新核对。</Text>{button('查看最新内容',()=>void prepare())}</>}
   {draft.editing&&<><Text style={{color:p.ink,fontWeight:'700'}}>你将回复</Text><TextInput accessibilityLabel="决定回复内容" multiline maxLength={12000} editable={!busy&&!draft.result} value={draft.text} onChangeText={text=>patch({text})} placeholder="明确写出本次选择、条件或需要补充的信息" placeholderTextColor={p.muted} style={{minHeight:110,borderWidth:1,borderColor:p.line,borderRadius:8,padding:12,color:p.ink,backgroundColor:p.panel,fontSize:14,lineHeight:22,textAlignVertical:'top'}}/><Text style={{color:p.muted,fontSize:12}}>发送到：{draft.prepared.task.hostLabel||'演示设备'} · {draft.prepared.task.title}</Text>{!draft.result&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{button(preview?'模拟发送此决定':'发送此决定',()=>void run(async()=>{const result=await api.send(draft.prepared!,draft.text);patch({result,error:''});}),true,!!old||!draft.text.trim())}{button('取消编辑',()=>patch({editing:false}))}</View>}</>}
   {draft.result==='sent'&&<Text accessibilityLiveRegion="polite" style={{color:p.ink}}>{preview?'演示回复已记录，未发送真实消息。':task.bucket==='running'?'决定已发送 · Agent 正在处理':'决定已发送 · 等待会话状态更新'}</Text>}
   {draft.result==='uncertain'&&<><Text accessibilityRole="alert" style={{color:p.ink}}>发送结果尚未确认，暂不重复发送。请核对原会话；未找到消息也不代表发送失败。</Text>{button('核对发送结果',()=>void run(async()=>patch({result:await api.check(draft.prepared!),error:''})))}</>}
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{button('打开原会话',openAgent)}{button('收起回复区域',()=>setExpanded(false))}</View>
  </View>}
 </View>;
}
