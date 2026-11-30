import {useState} from 'react';
import {View,Text,Pressable} from 'react-native';
import type {DecisionContext,Evidence} from '../shared/decision-context';
import type {Palette} from './board';
function Quote({value,p}:{value:Evidence;p:Palette}){
 const [open,setOpen]=useState(false);
 return <View style={{gap:6}}><Text selectable style={{color:p.ink,fontSize:14,lineHeight:23}}>{value.text}{value.clipped?'…（摘录已截短）':''}</Text><Pressable accessibilityRole="button" accessibilityLabel={`${open?'收起':'查看'}来源 ${value.seq}`} onPress={()=>setOpen(v=>!v)}><Text style={{color:p.accent,fontSize:11}}>{value.role==='user'?'你的请求':'Agent 回复（未独立核验）'} · {open?'收起来源':'查看来源'}</Text></Pressable>{open&&<View style={{padding:10,backgroundColor:p.bg,borderRadius:6,gap:6}}><Text style={{color:p.muted,fontSize:11}}>当前会话 · 消息 {value.seq} · {value.at?new Date(value.at).toLocaleString():'时间未知'}</Text><Text selectable style={{color:p.ink,fontSize:12,lineHeight:20}}>{value.quote}</Text></View>}</View>;
}
export function DecisionBrief({context,p,stale=false}:{context?:DecisionContext;p:Palette;stale?:boolean}){
 const [history,setHistory]=useState(false),[scope,setScope]=useState(false);
 if(stale)return <Text style={{color:p.muted,lineHeight:22}}>会话已有变化，旧决策摘要已隐藏。请保留备注后重新打开，读取最新上下文。</Text>;
 const item=(title:string,value:Evidence|null|undefined,missing:string)=><View style={{gap:7}}><Text style={{color:p.ink,fontSize:14,fontWeight:'700'}}>{title}</Text>{value?<Quote value={value} p={p}/>:<Text style={{color:p.muted,fontSize:13,lineHeight:21}}>{missing}</Text>}</View>;
 const gaps=[!context?.original&&!context?.request?'目标':null,!context?.progress?'当前进展':null,!context?.why?'此时需要决定的原因':null,!context?.question?'具体决定':null,context?.kind==='action'?!context.steps.length?'操作步骤':null:!context?.options.length?'选项及影响':null,context?.kind!=='action'&&!context?.recommendation?'推荐理由':null].filter(Boolean);
 return <View style={{gap:20}}>
  {item('你原本想做什么',context?.original,'未取得起始目标；不能用会话标题代替。')}
  {context?.request&&context.request.seq!==context.original?.seq&&item('你最近的要求',context.request,'')}
  {item('现在做到哪里了',context?.progress,'最新回复未明确说明当前进展。')}
  {item('为什么现在需要你',context?.why,'最新回复未明确说明原因。')}
  <View style={{backgroundColor:p.tint,borderRadius:12,padding:16,gap:18}}>
   {item('需要你做什么',context?.question,'未取得本轮具体问题。请先查看原会话中的权限请求或提问。')}
   <View style={{gap:9}}><Text style={{color:p.ink,fontSize:14,fontWeight:'700'}}>{context?.kind==='action'?'需要完成的操作':'选项与待确认事项'}</Text>{(context?.kind==='action'?context.steps:context?.options)?.length?(context?.kind==='action'?context.steps:context!.options).map((option,i)=><Quote key={i} value={option} p={p}/>):<Text style={{color:p.muted,fontSize:13,lineHeight:21}}>{context?.kind==='action'?'最新回复没有列出明确操作步骤。':'最新回复未列出可识别的选项及影响。不能默认“同意 / 拒绝”的后果。'}</Text>}</View>
   {context?.kind!=='action'&&item('Agent 的推荐及理由',context?.recommendation,'尚未明确说明推荐理由。')}
   {item('暂不回复会怎样',context?.waiting,'尚未说明；不会把沉默当作同意。')}
  </View>
  {!!gaps.length&&<Text style={{color:p.muted,fontSize:12,lineHeight:20}}>还缺少：{gaps.join('、')}。这些内容没有替你猜测；可先回会话请 Agent 补充，再作决定。</Text>}
  {!!context?.history.length&&<View style={{gap:10}}><Pressable accessibilityRole="button" accessibilityLabel={history?'收起此前讨论':'查看此前讨论'} onPress={()=>setHistory(v=>!v)}><Text style={{color:p.accent,fontSize:12}}>{history?'收起此前讨论':'查看此前讨论'} ›</Text></Pressable>{history&&<><Text style={{color:p.muted,fontSize:12}}>以下是之前的回复摘录，只作历史背景，不代表当前进度或仍有效的选项。</Text>{context.history.map((value,i)=><Quote key={i} value={value} p={p}/>)}</>}</View>}
  <Pressable accessibilityRole="button" accessibilityLabel="摘要来源与读取范围" onPress={()=>setScope(v=>!v)}><Text style={{color:p.muted,fontSize:11}}>从对话原文摘录 · 查看读取范围 {scope?'⌃':'⌄'}</Text></Pressable>
  {scope&&<Text style={{color:p.muted,fontSize:12,lineHeight:20}}>{context?.notes.join('\n')||'尚未取得来源记录。'}{'\n'}不调用额外模型，不根据关键词推断未说明的风险、授权或验证结果。每条内容可展开核对来源。</Text>}
 </View>;
}
