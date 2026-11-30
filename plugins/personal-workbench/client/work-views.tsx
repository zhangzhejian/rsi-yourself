import {useEffect,useState,useRef} from 'react';
import {View,Text,TextInput,Pressable,ScrollView} from 'react-native';
import {defaultFilter,emptyPreferences,preferencesSchema,signal,deferred,type Preferences,type ViewFilter,type Arrangement,projectOf} from '../shared/views';
import {taskKey} from '../shared/fleet';
import type {Board,Task} from '../shared/model';
import type {Palette} from './board';
export type PreferenceApi={read:()=>Promise<Preferences>;write:(p:Preferences)=>Promise<Preferences>};
export function useWorkViews(api?:PreferenceApi){
 const writing=useRef(false);
 const [prefs,setPrefs]=useState(emptyPreferences),[filter,setFilter]=useState(defaultFilter),[ready,setReady]=useState(!api),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function reload(){if(!api)return;setReady(false);setError('');try{const p=preferencesSchema.parse(await api.read());setPrefs(p);setFilter(p.current);setReady(true);}catch(e){setError(String(e));}}
 useEffect(()=>{let active=true;if(!api){setReady(true);return;}setReady(false);void api.read().then(value=>{if(active){const p=preferencesSchema.parse(value);setPrefs(p);setFilter(p.current);setReady(true);}}).catch(e=>{if(active)setError(String(e));});return()=>{active=false;};},[api]);
 async function commit(next:Preferences){if(!ready||writing.current)return;writing.current=true;setBusy(true);setError('');try{const saved=api?await api.write(next):{...next,version:next.version+1};setPrefs(saved);return true;}catch(e){setError(String(e));return false;}finally{writing.current=false;setBusy(false);}}
 async function arrange(task:Task,patch:Partial<Arrangement>){const key=taskKey(task);return commit({...prefs,arrangements:{...prefs.arrangements,[key]:{...(prefs.arrangements[key]??{focus:false,until:null,signal:signal(task)}),...patch,...('until' in patch?{signal:signal(task)}:{})}}});}
 return {prefs,filter,setFilter,ready,busy,error,reload,commit,arrange};
}
export type WorkViews=ReturnType<typeof useWorkViews>;
export function Chip({text,active=false,disabled=false,onPress,p}:{text:string;active?:boolean;disabled?:boolean;onPress:()=>void;p:Palette}){return <Pressable accessibilityRole="button" accessibilityLabel={text} accessibilityState={{selected:active}} disabled={disabled} onPress={onPress} style={({pressed})=>({alignSelf:'flex-start',paddingHorizontal:11,paddingVertical:7,borderRadius:8,borderWidth:1,borderColor:active?p.accent:p.line,backgroundColor:active?p.tint:p.panel,opacity:disabled?.45:pressed?.7:1})}><Text style={{color:active?p.accent:p.ink,fontSize:12,fontWeight:active?'700':'500'}}>{text}</Text></Pressable>;}
export const viewModes=[['inbox','收件箱'],['needs','现在需要我'],['focus','本次专注'],['later','稍后处理'],['everything','全部记录']] as const;
/** One-tap saved views; the parent decides whether they wrap or scroll. */
export function SavedViews({work,p}:{work:WorkViews;p:Palette}){const {filter:f,setFilter,prefs,ready,busy,commit}=work;return <>{prefs.views.map(view=><Chip key={view.id} text={`视图：${view.name}`} p={p} active={JSON.stringify(f)===JSON.stringify(view.filter)} disabled={!ready||busy} onPress={()=>{setFilter(view.filter);void commit({...prefs,current:view.filter});}}/>)}</>;}
export function FilterPanel({work,board,p}:{work:WorkViews;board:Board|null;p:Palette}){
 const {filter:f,setFilter,prefs,ready,busy,commit}=work;const [name,setName]=useState('');
 const patch=(change:Partial<ViewFilter>)=>setFilter(v=>({...v,...change}));
 const projects=[...new Set((board?.tasks??[]).map(projectOf))].sort(),tags=[...new Set((board?.tasks??[]).flatMap(t=>t.workspaceLabels??[]))].sort();
 const row=(label:string,children:React.ReactNode)=><View style={{flexDirection:'row',alignItems:'center',gap:10}}><Text style={{color:p.muted,fontSize:12,width:36}}>{label}</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flex:1}} contentContainerStyle={{gap:7}}>{children}</ScrollView></View>;
 return <View style={{gap:12,padding:14,backgroundColor:p.panel,borderWidth:1,borderColor:p.line,borderRadius:10}}>
  {row('项目',<><Chip text="全部项目" p={p} active={!f.project} onPress={()=>patch({project:''})}/>{[...new Set([...projects,...(f.project?[f.project]:[])])].map(project=><Chip key={project} text={`项目：${project}`} p={p} active={f.project===project} onPress={()=>patch({project})}/>)}</>)}
  {row('标签',<><Chip text="全部标签" p={p} active={!f.label} onPress={()=>patch({label:''})}/>{[...new Set([...tags,...(f.label?[f.label]:[])])].map(label=><Chip key={label} text={`标签：${label}`} p={p} active={f.label===label} onPress={()=>patch({label})}/>)}</>)}
  {row('排序',([['priority','按处理优先级'],['recent','最近更新优先'],['oldest','最早更新优先']] as const).map(([sort,text])=><Chip key={sort} text={text} active={f.sort===sort} p={p} onPress={()=>patch({sort})}/>))}
  {row('分组',([['none','不分组'],['project','按项目分组'],['status','按状态分组']] as const).map(([group,text])=><Chip key={group} text={text} active={f.group===group} p={p} onPress={()=>patch({group})}/>))}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center',borderTopWidth:1,borderTopColor:p.line,paddingTop:12}}><TextInput accessibilityLabel="视图名称" value={name} onChangeText={setName} maxLength={50} placeholder="把当前范围存为视图，例如：课程项目待处理" placeholderTextColor={p.muted} style={{color:p.ink,borderWidth:1,borderColor:p.line,borderRadius:8,paddingVertical:8,paddingHorizontal:10,fontSize:13,flexGrow:1,flexBasis:150,minWidth:0}}/><Chip text="保存为视图" p={p} disabled={!ready||busy||!name.trim()} onPress={()=>{const existing=prefs.views.find(v=>v.name===name.trim());const view={id:existing?.id??`${Date.now()}-${Math.random().toString(36).slice(2)}`,name:name.trim(),filter:f};void commit({...prefs,current:f,views:existing?prefs.views.map(v=>v.id===view.id?view:v):[...prefs.views,view]}).then(ok=>{if(ok)setName('');});}}/><Chip text="重置全部筛选" p={p} onPress={()=>setFilter(defaultFilter())}/></View>
  {!!prefs.views.length&&row('移除',prefs.views.map(v=><Chip key={v.id} text={`移除视图：${v.name}`} p={p} disabled={!ready||busy} onPress={()=>void commit({...prefs,views:prefs.views.filter(x=>x.id!==v.id)})}/>))}
  <Text style={{color:p.muted,fontSize:11,lineHeight:18}}>范围同时影响列表、状态计数和优先事项，仅覆盖每台主机已加载的最近 60 个会话{board?.truncated?'（还有会话未加载）':''}。同名保存会更新视图；重开时恢复最近保存或选用的视图，未保存的临时筛选不保留。个人安排不修改 Agent 状态，也不发送消息。</Text>
 </View>;
}
/** Persistence state and data gaps stay visible even when the filter panel is closed. */
export function ViewNotices({work,board,p}:{work:WorkViews;board:Board|null;p:Palette}){
 const missing=!!board?.tasks.some(t=>t.workspaceMetadataMissing),{ready,busy}=work;
 if(ready&&!busy&&!work.error&&!missing)return null;
 return <View style={{gap:8}}>
  {(!ready||busy)&&!work.error&&<Text style={{color:p.muted,fontSize:12}}>{busy?'正在保存视图与安排…':'正在载入视图与安排…'}</Text>}
  {!!work.error&&<View style={{gap:8}}><Text accessibilityRole="alert" style={{color:p.ink,fontSize:13}}>{work.error}。本次更改未保存；请重新载入后重试。</Text><Chip text="重新载入视图与安排" p={p} disabled={busy} onPress={()=>void work.reload()}/></View>}
  {missing&&<Text style={{color:p.muted,fontSize:11}}>部分工作区信息未读取成功，项目与标签筛选可能不完整；恢复读取后自动补齐。</Text>}
 </View>;
}
export function ArrangementControls({task,work,p,now,compact=false}:{task:Task;work:WorkViews;p:Palette;now:number;compact?:boolean}){
 const [expanded,setExpanded]=useState(false);
 const a=work.prefs.arrangements[taskKey(task)],later=deferred(task,a,now),disabled=!work.ready||work.busy||!!task.stale;
 if(compact&&!expanded)return <Chip text="个人安排" p={p} onPress={()=>setExpanded(true)}/>;
 return <View style={{gap:6,flexShrink:1}}><View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}><Chip text={a?.focus?'移出本次专注':'加入本次专注'} p={p} active={!!a?.focus} disabled={disabled} onPress={()=>void work.arrange(task,{focus:!a?.focus})}/>{later?<Chip text="恢复处理" p={p} disabled={disabled} onPress={()=>void work.arrange(task,{until:null})}/>:!['decision','blocked'].includes(task.bucket)&&<><Chip text="稍后 1 小时" p={p} disabled={disabled} onPress={()=>void work.arrange(task,{until:new Date(Date.now()+3600000).toISOString()})}/><Chip text="稍后 1 天" p={p} disabled={disabled} onPress={()=>void work.arrange(task,{until:new Date(Date.now()+86400000).toISOString()})}/></>}{compact&&<Chip text="收起个人安排" p={p} onPress={()=>setExpanded(false)}/>}</View>
 {later&&<Text style={{color:p.muted,fontSize:11}}>稍后处理至 {new Date(a!.until!).toLocaleString()}；新结果或状态变化会重新出现。</Text>}
 {!later&&['decision','blocked'].includes(task.bucket)&&<Text style={{color:p.muted,fontSize:11}}>等你决定或受阻的事项不能稍后处理。</Text>}
 </View>;
}
