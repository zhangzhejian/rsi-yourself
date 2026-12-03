import {ReplyComposer} from './reply-composer';
import type {ReplyApi} from './reply-api';
import {DecisionBrief} from './decision-context';
import {useWorkViews,ArrangementControls,Chip,FilterPanel,SavedViews,ViewNotices,viewModes,type PreferenceApi} from './work-views';
import {scopeTasks,visibleTasks,groupOf,defaultFilter,deferred,type ViewFilter} from '../shared/views';
import {useEffect,useRef,useState} from 'react';
import {Pressable,ScrollView,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {Dashboard} from './dashboard';
import {CommandCenter,type LiveTokenSource} from './command-center';
import {MotionProvider,StatusMotion,ActivityTrack,ChangeFlash,CountMotion} from './motion';
import {taskKey} from '../shared/fleet';
import {artifactLinks,buckets,labels,stageKeys,stageLabels,type Annotation,type Board,type Bucket,type Task} from '../shared/model';
export type Palette={bg:string;panel:string;ink:string;muted:string;line:string;accent:string;onAccent:string;tint:string};
export const light:Palette={bg:'#F6F7FB',panel:'#FFFFFF',ink:'#22253D',muted:'#73788D',line:'#E8EAF2',accent:'#6155D9',onAccent:'#FFFFFF',tint:'#F0EEFC'};
export const dark:Palette={bg:'#13151F',panel:'#1C1F2D',ink:'#ECECF5',muted:'#A1A5BD',line:'#303447',accent:'#B5AAFF',onAccent:'#211B37',tint:'#302B49'};
export type BoardProps={liveTokens?:LiveTokenSource;replyApi?:ReplyApi;preferences?:PreferenceApi;board:Board|null;loading:boolean;error:string;palette:Palette;refresh:()=>void;detail?:(id:string,hostId?:string)=>Promise<Task>;save:(task:Task,annotation:Annotation)=>Promise<Task>;openAgent:(id:string,hostId?:string)=>void;openLink:(url:string)=>void;preview?:boolean;syncState?:'live'|'connecting'|'fallback'|'paused'|'error'};
const tones:Record<Bucket,{color:string;light:string;dark:string;bright:string;icon:string}>={
 decision:{color:'#A65300',light:'#FFF0D6',dark:'#493318',bright:'#FFC76A',icon:'!'},
 action:{color:'#7637BF',light:'#F1E6FF',dark:'#39274D',bright:'#D4ADFF',icon:'↗'},
 blocked:{color:'#BB2839',light:'#FFE7EB',dark:'#4B242E',bright:'#FF9CAA',icon:'×'},
 review:{color:'#076E63',light:'#DDF5EF',dark:'#193F38',bright:'#80DECA',icon:'◈'},
 running:{color:'#185BC6',light:'#E5EEFF',dark:'#233958',bright:'#9EC6FF',icon:'▶'},
 unknown:{color:'#575D70',light:'#ECEEF3',dark:'#343847',bright:'#CACFE0',icon:'?'},
 accepted:{color:'#22733A',light:'#E2F4E5',dark:'#233D2B',bright:'#A4DDAF',icon:'✓'},
};
const tone=(bucket:Bucket,p:Palette)=>({color:p===dark?tones[bucket].bright:tones[bucket].color,bg:p===dark?tones[bucket].dark:tones[bucket].light});
function StatusBadge({bucket,p}:{bucket:Bucket;p:Palette}){const c=tone(bucket,p);return <View accessibilityLabel={labels[bucket]} style={{flexDirection:'row',alignItems:'center',gap:6,alignSelf:'flex-start',backgroundColor:c.bg,borderRadius:7,paddingHorizontal:10,paddingVertical:6}}><StatusMotion bucket={bucket} color={c.color}/><Text style={{color:c.color,fontWeight:'700',fontSize:12}}>{labels[bucket]}</Text></View>;}
function Button({label,text,onPress,p,primary=false,disabled=false,small=false,selected}:{label:string;text?:string;onPress:()=>void;p:Palette;primary?:boolean;disabled?:boolean;small?:boolean;selected?:boolean}){return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={selected===undefined?undefined:{selected}} disabled={disabled} onPress={onPress} style={({pressed})=>({alignSelf:'flex-start',paddingHorizontal:small?11:14,paddingVertical:small?7:10,borderRadius:8,borderWidth:1,borderColor:primary?p.accent:p.line,backgroundColor:primary?p.accent:p.panel,opacity:disabled?.45:pressed?.7:1})}><Text style={{color:primary?p.onAccent:p.ink,fontSize:small?12:13,fontWeight:'600'}}>{text??label}</Text></Pressable>;}
/** Markdown links read as their label in summaries; the full reply keeps the original text. */
const plain=(text:string)=>text.replace(/\[([^\]\n]{1,160})\]\((https?:\/\/[^\s)]+)\)/g,'$1');
function Notice({kind,p,alert=false,children}:{kind:Bucket;p:Palette;alert?:boolean;children:React.ReactNode}){const c=tone(kind,p);return <View style={{backgroundColor:c.bg,borderRadius:8,paddingHorizontal:12,paddingVertical:9}}><Text accessibilityRole={alert?'alert':undefined} style={{color:c.color,fontSize:13,lineHeight:20}}>{children}</Text></View>;}
function Panel({title,p,children}:{title:string;p:Palette;children:React.ReactNode}){return <View style={{backgroundColor:p.bg,borderRadius:10,padding:14,gap:8}}><Text style={{color:p.muted,fontSize:11,fontWeight:'700'}}>{title}</Text>{children}</View>;}
function Field({label,value,onChange,p,placeholder=''}:{label:string;value:string;onChange:(text:string)=>void;p:Palette;placeholder?:string}){return <View style={{gap:7}}><Text style={{color:p.muted,fontSize:12,fontWeight:'600'}}>{label}</Text><TextInput accessibilityLabel={label} multiline value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={p.muted} style={{color:p.ink,borderColor:p.line,borderWidth:1,backgroundColor:p.bg,borderRadius:10,padding:13,fontSize:14,lineHeight:22,minHeight:70,textAlignVertical:'top'}}/></View>;}
/** Waiting time since the session last changed, e.g. "等了 2 小时". */
export function age(iso:string,now=Date.now()){const m=Math.max(0,Math.floor((now-Date.parse(iso))/60000));if(!Number.isFinite(m))return '';if(m<1)return '刚刚';if(m<60)return `${m} 分钟前`;if(m<1440)return `${Math.floor(m/60)} 小时前`;return `${Math.floor(m/1440)} 天前`;}
/** Keep the latest conclusion prominent; session identity and current request stay distinct. */
const taskNameNote=(t:Task)=>t.taskTitleOrigin==='inherited'?'（承接前一个明确请求）':t.taskTitleOrigin==='session'||!t.taskTitle?'（暂用会话名称）':'（用户请求摘录）';
const headline=(t:Task)=>t.summary&&t.summary!==t.reason?t.summary:(t.taskTitle||t.title);
function CardLines({lines,p,compact=false}:{lines:string[];p:Palette;compact?:boolean}){
  return <View style={{gap:compact?4:7}}>{lines.map((line,i)=>{const recommended=/推荐/.test(line),silent=/不回复|沉默/.test(line);
    return <View key={i} style={{flexDirection:'row',gap:8,alignItems:'flex-start'}}><Text style={{width:14,color:recommended?p.accent:p.muted,fontSize:compact?12:13,lineHeight:compact?19:22,fontWeight:'700'}}>{recommended?'★':silent?'↳':'·'}</Text><Text selectable={!compact} style={{flex:1,color:recommended?p.ink:p.muted,fontWeight:recommended?'600':'400',fontStyle:silent?'italic':'normal',fontSize:compact?12:13,lineHeight:compact?19:22}}>{plain(line)}</Text></View>;})}</View>;
}
function Detail({task,latest,p,onSave,onClose,openAgent,openLink,onDirty,preview,arrangement,replyApi,onNext,position}:{task:Task;latest:Task|undefined;p:Palette;onSave:BoardProps['save'];onClose?:()=>void;openAgent:BoardProps['openAgent'];openLink:BoardProps['openLink'];onDirty:(dirty:boolean)=>void;preview?:boolean;arrangement?:React.ReactNode;replyApi?:ReplyApi;onNext?:()=>void;position?:string}){
  const [draft,setDraft]=useState<Annotation>(()=>structuredClone(task.annotation));
  const [current,setCurrent]=useState(task),[saving,setSaving]=useState(false),[message,setMessage]=useState(''),[original,setOriginal]=useState(false),[decisionOpen,setDecisionOpen]=useState(false),[recordsOpen,setRecordsOpen]=useState(false),[infoOpen,setInfoOpen]=useState(false),[arrangementOpen,setArrangementOpen]=useState(false);
  useEffect(()=>{onDirty(JSON.stringify(draft)!==JSON.stringify(current.annotation));},[draft,current.annotation,onDirty]);
  const stale=!!latest&&(latest.stale||latest.revision!==current.revision||latest.version!==current.version||latest.bucket!==current.bucket);
  const patch=(key:'goal'|'result'|'limitations',value:string)=>setDraft(d=>({...d,[key]:value}));
  async function commit(accepted:boolean){setSaving(true);setMessage('');try{const next=await onSave(current,{...draft,accepted});setCurrent(next);setDraft(structuredClone(next.annotation));setMessage(accepted?'本轮验收已保存':'记录已保存');}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setSaving(false);}}
  const heading=(text:string)=><Text style={{color:p.ink,fontSize:15,fontWeight:'700',paddingTop:4}}>{text}</Text>;
  const field=(label:string,key:'goal'|'result'|'limitations',placeholder:string)=><Field label={label} value={draft[key]} onChange={v=>patch(key,v)} p={p} placeholder={placeholder}/>;
  const links=artifactLinks(current.reply);
  const bucket=latest?.bucket??current.bucket;
  const nextStep:Record<Bucket,string>={decision:'到会话中回复 Agent，确认下一步。',action:'查看 Agent 提出的操作，完成后回到会话告知。',blocked:'到会话中查看阻塞原因，确认如何继续。',review:'查看交付结果，确认是否符合你的要求。',running:'Agent 正在处理，暂时无需操作。',unknown:'到会话中查看最新进展。',accepted:'你已核查这一版结果，暂时无需操作。'};
  const actionLabel=['decision','action'].includes(bucket)?'去会话回复':'去会话查看';
  const section=(label:string,open:boolean,toggle:()=>void,closed=label)=><Chip text={open?`收起${label}`:closed} active={open} p={p} onPress={toggle}/>;
  return <View style={{backgroundColor:p.panel,borderWidth:1,borderColor:p.line,borderRadius:14,padding:20,gap:16}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:10}}><StatusBadge bucket={bucket} p={p}/><Text numberOfLines={1} style={{color:p.muted,fontSize:12,flex:1,minWidth:0}}>{[preview?'演示会话 · 非真实待办':'',current.hostLabel,age(current.updatedAt)].filter(Boolean).join(' · ')}</Text>{!!position&&<Text style={{color:p.muted,fontSize:12,fontVariant:['tabular-nums']}}>{position}</Text>}{!!onNext&&<Button label="下一条" text="下一条 ›" onPress={onNext} p={p} small/>}{!!onClose&&<Button label="关闭详情" onPress={onClose} p={p} small/>}</View>
    <Text accessibilityRole="header" style={{fontSize:20,fontWeight:'700',color:p.ink,lineHeight:28}}>{current.title}</Text>
    {stale&&<Notice kind="blocked" p={p} alert>{latest?.stale?'来源数据尚未核实，暂不能保存；你的草稿保留在这里。':'会话已有更新；你的草稿保留在这里，请核对最新内容后再保存。'}</Notice>}
    {!!current.warning&&<Notice kind="decision" p={p}>{current.warning}</Notice>}
    <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'flex-start',gap:8}}>{!!replyApi&&<ReplyComposer task={latest??current} api={replyApi} p={p} openLink={openLink} openAgent={()=>openAgent(current.id,current.hostId)} preview={preview}/>}<Button label={actionLabel} onPress={()=>openAgent(current.id,current.hostId)} p={p} primary={!replyApi||!['decision','action'].includes(bucket)} disabled={!!latest?.stale}/>{links.map(x=><Button key={x.url} label={x.label} text={`↗ ${x.label}`} onPress={()=>openLink(x.url)} p={p}/>)}</View>
    {['decision','action'].includes(bucket)?<DecisionBrief context={current.decisionContext} p={p} stale={!!stale}/>:<>
    <View style={{gap:6}}><Text style={{color:p.muted,fontSize:12,fontWeight:'600'}}>{['running','accepted'].includes(bucket)?'现在的进展':'需要你做什么'}</Text><Text style={{color:p.ink,fontSize:14,lineHeight:23}}>{nextStep[bucket]}</Text></View>
    <View style={{backgroundColor:p.tint,padding:16,borderRadius:10,gap:10}}><Text style={{color:p.accent,fontSize:12,fontWeight:'700'}}>Agent 的最新回复</Text><Text selectable style={{color:p.ink,fontSize:14,lineHeight:23}}>{['running','initializing'].includes(current.status)?'正在处理，完成后会在这里显示回复。':plain(current.summary)}</Text>{!!current.card?.length&&<CardLines lines={current.card} p={p}/>}</View>
    </>}
    {preview&&<Text style={{color:p.muted,fontSize:11}}>这是演示内容，按钮只展示跳转提示，不会发送回复或安装插件。</Text>}
    <View style={{borderTopWidth:1,borderTopColor:p.line,paddingTop:14,flexDirection:'row',flexWrap:'wrap',gap:7}}>
     {section('完整回复',original,()=>setOriginal(v=>!v),'查看完整回复')}
     {section('会话信息',infoOpen,()=>setInfoOpen(v=>!v))}
     {!!arrangement&&section('个人安排',arrangementOpen,()=>setArrangementOpen(v=>!v))}
     {section('我的备注与核查记录',recordsOpen,()=>setRecordsOpen(v=>!v))}
    </View>
    {original&&<Panel title="完整回复" p={p}><Text selectable style={{color:p.ink,fontSize:13,lineHeight:22}}>{current.reply||'当前还没有可显示的回复。'}</Text></Panel>}
    {infoOpen&&<Panel title="会话信息" p={p}><Text selectable style={{color:p.muted,fontSize:12,lineHeight:20}}>本轮请求：{current.taskTitle||current.title} {taskNameNote(current)}</Text><Text selectable style={{color:p.muted,fontSize:12,lineHeight:20}}>{current.workspace}{'\n'}{current.provider} · {current.id}</Text><Text selectable style={{color:p.muted,fontSize:11}}>{current.source||'当前没有回复来源'}</Text></Panel>}
    {!!arrangement&&arrangementOpen&&<Panel title="个人安排" p={p}>{arrangement}</Panel>}
    {recordsOpen&&<View style={{gap:16}}><Text style={{color:p.muted,fontSize:12,lineHeight:20}}>可选记录，已有内容保留在这里。保存仅更新你的记录；回复 Agent 请使用上方会话入口。</Text>
    {heading('我的备注')}
    {field('任务目标','goal','补充这件事要做到什么范围')}
    {field('实际结果','result','记录你核查后的结果；Agent 原文保留在下方')}
    {field('限制与未完成事项','limitations','未上线、未验证、外部依赖或剩余风险')}
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}>{heading('我的决策备注')}<Chip text={decisionOpen?'收起决策内容':'展开决策内容'} active={decisionOpen} p={p} onPress={()=>setDecisionOpen(v=>!v)}/></View>
    {decisionOpen&&<><Text style={{color:p.muted,fontSize:12,lineHeight:20}}>整理决定所需的信息。保存仅记录到工作台，不授予权限，也不向 Agent 发送消息。需要回复时打开原会话。</Text>
    {([['question','需要决定 / 操作什么'],['context','背景与此时需要介入的原因'],['options','选项及各自影响'],['recommendation','推荐项与依据'],['waiting','不回复时如何处理']] as const).map(([key,label])=><Field key={key} label={label} value={draft.decision[key]} onChange={value=>setDraft(d=>({...d,decision:{...d.decision,[key]:value}}))} p={p} placeholder={key==='waiting'?'尚未说明；沉默不代表批准':''}/>)}
    </>}
    {heading('分阶段验收')}
    <Text style={{color:p.muted,fontSize:12,lineHeight:20}}>“已验证”由你核查后标记，并填写证据。无需上线等阶段可选“不适用”，说明原因。新一轮内容将重新验收。</Text>
    {stageKeys.map((key,index)=><View key={key} style={{borderColor:p.line,borderWidth:1,borderRadius:10,padding:14,gap:12}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'}}><Text style={{color:p.accent,fontSize:12,fontWeight:'700'}}>0{index+1}</Text><Text style={{color:p.ink,fontSize:14,fontWeight:'700',flex:1,minWidth:90}}>{stageLabels[key]}</Text><View style={{flexDirection:'row',gap:6}}>{([['unknown','未验证'],['verified','已验证'],['na','不适用']] as const).map(([status,label])=><Button key={status} small label={`${stageLabels[key]}：${label}`} text={label} p={p} primary={draft.stages[key].status===status} selected={draft.stages[key].status===status} onPress={()=>setDraft(d=>({...d,accepted:false,stages:{...d.stages,[key]:{...d.stages[key],status}}}))}/>)}</View></View>
      <Field label={`${stageLabels[key]}证据 / 不适用原因`} p={p} value={draft.stages[key].evidence} onChange={evidence=>setDraft(d=>({...d,accepted:false,stages:{...d.stages,[key]:{...d.stages[key],evidence}}}))} placeholder="例如：测试命令、结果和文件路径，或发布记录 / 验证链接"/>
    </View>)}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button label="保存记录" onPress={()=>void commit(draft.accepted)} p={p} disabled={saving||stale}/><Button label={current.annotation.accepted?'撤销本轮验收':'确认本轮验收'} onPress={()=>void commit(!current.annotation.accepted)} p={p} primary disabled={saving||stale||(!current.annotation.accepted&&!['review','unknown'].includes(current.bucket))}/></View>
    {!!message&&<Text accessibilityRole="alert" style={{color:p.accent,lineHeight:22}}>{message}</Text>}
    </View>}
  </View>;
}
type Layout='list'|'dashboard'|'command';
export function BoardView(props:BoardProps){return <MotionProvider enabled={props.syncState!=='paused'}><BoardContent {...props}/></MotionProvider>;}
function BoardContent(props:BoardProps){
  const {board,loading,error,palette:p,refresh,save,openAgent,openLink}=props;
  const [dirty,setDirty]=useState(false);
  const detailRequest=useRef(0),currentDetail=useRef<Task|null>(null),savingDetail=useRef(false);
  const [detailError,setDetailError]=useState(''),[opening,setOpening]=useState(false);
  const work=useWorkViews(props.preferences);
  const [now,setNow]=useState(Date.now);useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer);},[]);
  const {host:hostFilter,bucket:filter,query}=work.filter;
  const updateFilter=(change:Partial<ViewFilter>)=>work.setFilter(f=>({...f,...change}));
  const setHostFilter=(host:string)=>updateFilter({host}),setFilter=(bucket:Bucket|'all')=>updateFilter({bucket}),setQuery=(query:string)=>updateFilter({query});
  const [selected,setSelected]=useState<Task|null>(null),[filtersOpen,setFiltersOpen]=useState(false);
  const [layout,setLayoutState]=useState<Layout>(()=>{try{const saved=globalThis.localStorage?.getItem('workbench-layout');return saved==='dashboard'||saved==='command'?saved:'list';}catch{return 'list';}});
  const setLayout=(next:Layout)=>{setLayoutState(next);try{globalThis.localStorage?.setItem('workbench-layout',next);}catch{/* layout choice is optional */}};
  const {width}=useWindowDimensions(),wide=width>=1100;
  const openRequest=useRef(0),wideRef=useRef(wide);wideRef.current=wide;
  const hostOptions=board?.hosts??[];
  const viewTitle=({inbox:'收件箱',needs:'现在需要我',focus:'本次专注',later:'稍后处理',everything:'全部记录'})[work.filter.mode];
  const all=scopeTasks(board?.tasks??[],work.filter,work.prefs.arrangements,now),tasks=visibleTasks(all,work.filter);
  // The latest open request wins; an automatic pick is dropped if the window has narrowed meanwhile.
  async function select(t:Task,auto=false){if(t.stale){setDetailError('数据尚未核实（缓存更新、离线或读取失败），同步成功后再打开详情');return;}const request=++openRequest.current;autoSelected.current=auto;setOpening(true);setDetailError('');try{const next=props.detail?await props.detail(t.id,t.hostId):t;if(request!==openRequest.current||auto&&!wideRef.current)return;setDirty(false);currentDetail.current=next;setSelected(next);}catch(e){if(request===openRequest.current)setDetailError(String(e));}finally{if(request===openRequest.current)setOpening(false);}}
  async function saveDetail(task:Task,annotation:Annotation){savingDetail.current=true;try{const next=await save(task,annotation);currentDetail.current=next;return next;}finally{savingDetail.current=false;}}
  const latestSelected=board?.tasks.find(t=>taskKey(t)=== (selected?taskKey(selected):null))??(selected?.hostId&&!hostOptions.some(h=>h.id===selected.hostId)?{...selected,stale:true}:undefined);
  useEffect(()=>{
    if(!selected||!latestSelected||latestSelected.stale||dirty||savingDetail.current||!props.detail)return;
    const observed=currentDetail.current??selected;
    if(observed.revision===latestSelected.revision&&observed.version===latestSelected.version&&observed.bucket===latestSelected.bucket&&observed.summary===latestSelected.summary&&observed.title===latestSelected.title&&observed.taskTitle===latestSelected.taskTitle)return;
    let active=true;const request=++detailRequest.current;
    void props.detail(selected.id,selected.hostId).then(next=>{if(active&&request===detailRequest.current){currentDetail.current=next;setSelected(next);}}).catch(e=>{if(active)setDetailError(String(e));});
    return()=>{active=false;};
  },[latestSelected?.revision,latestSelected?.version,latestSelected?.bucket,latestSelected?.summary,latestSelected?.title,latestSelected?.taskTitle,latestSelected?.stale,selected?.id,selected?.hostId,selected?.revision,selected?.version,dirty]);
  const index=selected?tasks.findIndex(t=>taskKey(t)===taskKey(selected)):-1;
  const nextTask=tasks.slice(index+1).find(t=>!t.stale);
  // Wide screens always show a detail: open the first readable task once per list head, never retry a failed key.
  const tried=useRef(''),autoSelected=useRef(false);
  const [statusOpen,setStatusOpen]=useState(false);
  const head=tasks.find(t=>!t.stale);
  useEffect(()=>{if(!wide||layout!=='list'||selected||opening||!head||tried.current===taskKey(head))return;tried.current=taskKey(head);void select(head,true);},[wide,layout,selected,opening,head&&taskKey(head)]);
  // An automatic pick must not turn into a full-screen detail when the window narrows.
  useEffect(()=>{if(!wide&&autoSelected.current&&!dirty){autoSelected.current=false;tried.current='';setSelected(null);}},[wide,dirty]);
  const detailPane=selected?<Detail preview={props.preview} replyApi={props.replyApi} onNext={nextTask?()=>void select(nextTask):undefined} position={index>=0?`${index+1} / ${tasks.length}`:''} arrangement={<ArrangementControls task={latestSelected??selected} work={work} p={p} now={now}/>} key={`${taskKey(selected)}:${selected.revision}:${selected.version}:${selected.bucket}${wide?'':`:${selected.title}:${selected.taskTitle}`}`} task={selected} latest={latestSelected} p={p} onSave={saveDetail} onDirty={setDirty} onClose={wide?undefined:()=>setSelected(null)} openAgent={openAgent} openLink={openLink}/>:null;
  if(selected&&!wide)return <ScrollView style={{flex:1,backgroundColor:p.bg}} contentContainerStyle={{padding:12}} keyboardShouldPersistTaps="handled">{detailPane}</ScrollView>;
  const count=(bucket:Bucket)=>all.filter(t=>t.bucket===bucket).length;
  const nav=(bucket:Bucket|'all')=>{
    const c=bucket==='all'?{color:p.accent,bg:p.tint}:tone(bucket,p);
    const active=filter===bucket,number=bucket==='all'?visibleTasks(all,{...work.filter,bucket:'all'}).length:count(bucket),label=bucket==='all'?'全部状态':labels[bucket];
    return <Pressable key={bucket} accessibilityRole="button" accessibilityLabel={`${label} ${number}`} accessibilityState={{selected:active}} onPress={()=>{setFilter(bucket);setLayout('list');}} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:wide?8:7,borderRadius:8,backgroundColor:active?c.bg:pressed?p.bg:wide?'transparent':p.panel,borderWidth:wide?0:1,borderColor:active?c.color:p.line,opacity:number||active?1:.6})}>
      {bucket==='all'?<Text style={{color:c.color,fontSize:13,width:16,textAlign:'center'}}>▤</Text>:number>0?<StatusMotion bucket={bucket} color={c.color}/>:<Text style={{color:c.color,fontSize:13,width:16,textAlign:'center'}}>{tones[bucket].icon}</Text>}<Text style={{color:active?c.color:p.ink,fontSize:13,fontWeight:active?'700':'500',flexGrow:wide?1:0}}>{label}</Text><CountMotion value={number}><Text style={{color:number?c.color:p.muted,fontSize:12,fontWeight:'700',fontVariant:['tabular-nums']}}>{number}</Text></CountMotion>
    </Pressable>;
  };
  const modeItem=([mode,text]:readonly [ViewFilter['mode'],string])=>{const active=work.filter.mode===mode,onPress=()=>{updateFilter({mode,bucket:'all'});setLayout('list');};
    return wide?<Pressable key={mode} accessibilityRole="button" accessibilityLabel={text} accessibilityState={{selected:active}} onPress={onPress} style={({pressed})=>({paddingHorizontal:10,paddingVertical:8,borderRadius:8,backgroundColor:active?p.tint:pressed?p.bg:'transparent'})}><Text style={{color:active?p.accent:p.ink,fontSize:13,fontWeight:active?'700':'500'}}>{text}</Text></Pressable>:<Chip key={mode} text={text} p={p} active={active} onPress={onPress}/>;};
  const dashboard=layout!=='list',Overview=layout==='command'?CommandCenter:Dashboard;
  const modes=viewModes.filter(([mode])=>mode!=='needs'||work.filter.mode==='needs');
  const sectionLabel=(text:string)=><Text style={{fontSize:11,color:p.muted,fontWeight:'600',paddingHorizontal:10,paddingTop:14,paddingBottom:4}}>{text}</Text>;
  const sync=props.syncState??(props.preview?'live':'connecting');
  const syncLabels={live:'实时更新已连接',connecting:'正在连接实时更新',fallback:'连接中断 · 5 秒自动刷新',paused:'后台暂停同步',error:'同步失败 · 正在重试'};
  const syncTone=tone(sync==='live'?'accepted':sync==='error'?'blocked':'decision',p);
  const projectName=(path:string)=>path.split('/').filter(Boolean).at(-1)||path;
  const notices=[...(board?.warning?[{text:board.warning,tone:tone('decision',p).color}]:[]),...hostOptions.filter(h=>h.status!=='online').map(host=>({text:`${host.label}：${host.error||'正在读取此主机'}${host.updatedAt?` · 最后成功同步 ${new Date(host.updatedAt).toLocaleTimeString()}，列表中为旧数据`:''}`,tone:tone(['loading','cached'].includes(host.status)?'unknown':'blocked',p).color})),...(board?.tasks.some(t=>t.workspaceMetadataMissing)?[{text:'部分工作区信息未读取成功，项目与标签筛选可能不完整；恢复读取后自动补齐。',tone:p.muted}]:[])];
  const custom=JSON.stringify({...work.filter,query:''})!==JSON.stringify(defaultFilter());
  const scopeNote=[work.filter.project&&`项目：${projectName(work.filter.project)}`,work.filter.label&&`标签：${work.filter.label}`,work.filter.sort!=='priority'&&(work.filter.sort==='recent'?'最近更新优先':'最早更新优先'),work.filter.group!=='none'&&(work.filter.group==='project'?'按项目分组':'按状态分组')].filter(Boolean).join(' · ');
  const card=(t:Task,index:number)=>{const c=tone(t.bucket,p),a=work.prefs.arrangements[taskKey(t)],active=!!selected&&taskKey(selected)===taskKey(t),pick=['decision','action','blocked'].includes(t.bucket)?t.card?.find(line=>/推荐/.test(line)):undefined;
    return <View key={taskKey(t)} style={{gap:8}}>{work.filter.group!=='none'&&(index===0||groupOf(t,work.filter)!==groupOf(tasks[index-1],work.filter))&&<Text style={{color:p.muted,fontSize:12,fontWeight:'700',paddingTop:index?10:0,paddingHorizontal:2}}>{work.filter.group==='status'?labels[t.bucket]:projectName(groupOf(t,work.filter))}</Text>}
     <Pressable accessibilityRole="button" accessibilityLabel={`查看任务：${t.title}`} accessibilityState={{selected:active}} onPress={()=>void select(t)} style={({pressed})=>({backgroundColor:active?p.tint:pressed?p.bg:p.panel,borderWidth:1,borderColor:active?p.accent:p.line,borderLeftWidth:3,borderLeftColor:c.color,borderRadius:10,overflow:'hidden',paddingVertical:10,paddingHorizontal:13,gap:5,opacity:t.stale?.75:1})}>
      <ChangeFlash signal={`${t.bucket}:${t.revision}:${t.version}`} color={c.color}/>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}><StatusMotion bucket={t.bucket} color={c.color}/><Text style={{color:c.color,fontWeight:'700',fontSize:12}}>{labels[t.bucket]}</Text>{t.stale&&<Text style={{fontSize:11,color:tone('blocked',p).color,fontWeight:'700'}}>旧数据</Text>}{!!a?.focus&&<Text style={{fontSize:11,color:p.accent,fontWeight:'700'}}>★ 专注</Text>}{deferred(t,a,now)&&<Text style={{fontSize:11,color:p.muted,fontWeight:'600'}}>◷ 稍后</Text>}<Text style={{color:p.muted,fontSize:11,marginLeft:'auto'}}>{age(t.updatedAt,now)}</Text></View>
      <Text numberOfLines={2} style={{color:p.ink,fontSize:14,fontWeight:'600',lineHeight:21}}>{plain(headline(t))}</Text>
      {!!pick&&<Text numberOfLines={1} style={{color:p.ink,fontSize:12,lineHeight:18}}><Text style={{color:p.accent,fontWeight:'700'}}>★ </Text>{plain(pick)}</Text>}
      <Text numberOfLines={1} style={{color:p.muted,fontSize:11,lineHeight:17}}>{[headline(t)!==t.title?t.title:'',t.hostLabel,projectName(t.project||t.workspace)].filter(Boolean).join(' · ')}</Text>
      {t.bucket==='running'&&<ActivityTrack color={c.color} background={c.bg}/>}
     </Pressable></View>;};
  return <View style={{flex:1,backgroundColor:p.bg,flexDirection:'row'}}>
    {wide&&<ScrollView style={{width:208,flexGrow:0,backgroundColor:p.panel,borderRightWidth:1,borderRightColor:p.line}} contentContainerStyle={{padding:12,gap:2}}>
      {sectionLabel('视图')}{modes.map(modeItem)}
      {!!work.prefs.views.length&&<View style={{gap:6,paddingTop:8,paddingHorizontal:4,alignItems:'flex-start'}}><SavedViews work={work} p={p}/></View>}
      {sectionLabel('状态')}{nav('all')}{buckets.map(nav)}
    </ScrollView>}
    <ScrollView style={{flex:1,minWidth:0}} contentContainerStyle={{padding:wide?24:14,gap:14,width:'100%',maxWidth:wide?(dashboard?1280:760):undefined,alignSelf:'center'}} keyboardShouldPersistTaps="handled">
      <View style={{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'}}>
        <View style={{flexDirection:'row',alignItems:'baseline',gap:8,flexGrow:1}}><Text accessibilityRole="header" style={{color:p.ink,fontSize:22,fontWeight:'700'}}>{layout==='command'?'指挥中心':dashboard?'仪表盘':viewTitle}{dashboard||filter==='all'?'':` · ${labels[filter]}`}</Text>{!dashboard&&<Text style={{color:p.muted,fontSize:13,fontVariant:['tabular-nums']}}>{tasks.length}</Text>}</View>
        <View accessibilityRole="tablist" style={{flexDirection:'row',padding:2,borderRadius:8,borderWidth:1,borderColor:p.line,backgroundColor:p.panel}}>{([['list','列表'],['dashboard','仪表盘'],['command','指挥中心']] as const).map(([key,text])=><Pressable key={key} accessibilityRole="tab" accessibilityLabel={`${text}视图`} accessibilityState={{selected:layout===key}} onPress={()=>setLayout(key)} style={{paddingHorizontal:12,paddingVertical:5,borderRadius:6,backgroundColor:layout===key?p.tint:'transparent'}}><Text style={{color:layout===key?p.accent:p.muted,fontSize:12,fontWeight:layout===key?'700':'500'}}>{text}</Text></Pressable>)}</View>
        <Pressable accessibilityRole="button" accessibilityLabel="同步状态与提示" accessibilityState={{expanded:statusOpen}} disabled={!notices.length} onPress={()=>setStatusOpen(v=>!v)} style={{flexDirection:'row',gap:6,alignItems:'center',backgroundColor:syncTone.bg,paddingHorizontal:9,paddingVertical:6,borderRadius:7,flexShrink:1}}><StatusMotion bucket={loading?'running':sync==='live'?'accepted':sync==='error'?'blocked':'unknown'} color={syncTone.color} size={13}/><Text accessibilityLiveRegion="polite" numberOfLines={1} style={{color:syncTone.color,fontSize:11,fontWeight:'600',flexShrink:1}}>{props.preview?'演示预览':hostOptions.length>1&&hostOptions.some(h=>h.status!=='online')?`已同步 ${hostOptions.filter(h=>h.status==='online').length}/${hostOptions.length} 台`:syncLabels[sync]}{board?.fetchedAt?` · ${new Date(board.fetchedAt).toLocaleTimeString()}`:''}{notices.length?` · ${notices.length} 条提示 ${statusOpen?'▴':'▾'}`:''}</Text></Pressable>
        <Button label={loading?'正在同步…':'刷新任务'} text={loading?'同步中…':'↻ 刷新'} onPress={refresh} p={p} small/>
      </View>
      {props.preview&&<Text style={{color:p.muted,fontSize:11}}>交互预览 · 演示数据，与真实会话及验收记录隔离</Text>}
      {!!error&&<Notice kind="blocked" p={p} alert>同步失败：{error}。{board?'下方保留上次数据，请刷新后再操作。':'请重试。'}</Notice>}
      {!!detailError&&<Notice kind="blocked" p={p} alert>详情读取失败：{detailError}</Notice>}
      {statusOpen&&!!notices.length&&<View style={{gap:6,padding:12,borderRadius:8,backgroundColor:p.panel,borderWidth:1,borderColor:p.line}}>{notices.map((n,i)=><Text key={i} style={{fontSize:12,lineHeight:19,color:n.tone}}>{n.text}</Text>)}</View>}
      {(hostOptions.length>1||hostOptions.some(h=>h.status!=='online'))&&<View style={{gap:8}}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}><Chip text={`全部主机 ${hostOptions.length}`} p={p} active={hostFilter==='all'} onPress={()=>setHostFilter('all')}/>{hostOptions.map(host=><Chip key={host.id} text={`${host.label} · ${({online:'在线',offline:'离线',connecting:'连接中',loading:'读取中',cached:'缓存更新中',error:'读取失败'})[host.status]}`} p={p} active={hostFilter===host.id} onPress={()=>setHostFilter(host.id)}/>)}</ScrollView></View>}
      {!wide&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>{modes.map(modeItem)}<SavedViews work={work} p={p}/></ScrollView>}
      {!wide&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7}}>{nav('all')}{buckets.map(nav)}</ScrollView>}
      <View style={{flexDirection:'row',alignItems:'center',gap:8,flexWrap:'wrap'}}>
        <View style={{flexGrow:1,flexBasis:160,minWidth:0,flexDirection:'row',alignItems:'center',backgroundColor:p.panel,borderColor:p.line,borderWidth:1,borderRadius:8,paddingLeft:11}}><Text style={{color:p.muted,fontSize:16}}>⌕</Text><TextInput accessibilityLabel="搜索任务" value={query} onChangeText={setQuery} placeholder="搜索任务或项目" placeholderTextColor={p.muted} style={{flex:1,minWidth:0,color:p.ink,paddingVertical:9,paddingHorizontal:9,fontSize:13}}/></View>
        <Chip text={filtersOpen?'收起组合筛选':'组合筛选与保存视图'} active={filtersOpen||!!scopeNote} p={p} onPress={()=>setFiltersOpen(v=>!v)}/>
        {!filtersOpen&&(custom||!!query)&&<Chip text="重置全部筛选" p={p} onPress={()=>work.setFilter(defaultFilter())}/>}
      </View>
      {!filtersOpen&&!!scopeNote&&<Text style={{color:p.muted,fontSize:12}}>当前范围：{scopeNote}</Text>}
      {filtersOpen&&<FilterPanel work={work} board={board} p={p}/>}
      <ViewNotices work={work} p={p}/>
      {opening&&<Text style={{color:p.muted,fontSize:12}}>正在读取任务详情…</Text>}
      {dashboard?<Overview liveTokens={props.liveTokens} tasks={all} hosts={hostOptions} p={p} now={now} onOpen={t=>{setLayout('list');void select(t);}} onShow={scope=>{work.setFilter(f=>({...f,bucket:scope.bucket??'all',...(scope.needs?{mode:'needs' as const}:{}),...(scope.host?{host:scope.host}:{}),...(scope.project?{project:scope.project}:{})}));setLayout('list');}}/>:<View style={{gap:8}}>
        {!tasks.length&&<View style={{paddingVertical:40,paddingHorizontal:20,gap:8,alignItems:'center',borderWidth:1,borderColor:p.line,borderStyle:'dashed',borderRadius:10}}><Text style={{color:p.ink,fontSize:15,fontWeight:'600'}}>{loading?'正在读取会话…':query?'没有匹配的任务':'这里暂时没有任务'}</Text><Text style={{color:p.muted,fontSize:12}}>{query||custom?'调整搜索或重置筛选，查看其他工作。':'有新的会话进展时会自动出现在这里。'}</Text></View>}
        {tasks.map(card)}
      </View>}
      <Text style={{color:p.muted,fontSize:11,lineHeight:18}}>会话停下不等于任务完成。完成自述进入待验收，确认结果需核查证据。{'\n'}个人工作台 0.7.0 · 每主机最近 60 个未归档会话{board?.truncated?'（还有会话未加载）':''} · 状态变化自动更新 · 验收记录保存在本机</Text>
    </ScrollView>
    {wide&&!dashboard&&<ScrollView style={{flex:1.25,minWidth:0,borderLeftWidth:1,borderLeftColor:p.line}} contentContainerStyle={{padding:24,gap:14,width:'100%',maxWidth:860,alignSelf:'center'}} keyboardShouldPersistTaps="handled">
      {detailPane??<Text style={{color:p.muted,fontSize:13,lineHeight:20,paddingTop:40,textAlign:'center'}}>{opening?'正在读取任务详情…':tasks.length?'从左侧选择一项查看上下文。':'当前范围没有任务。'}</Text>}
    </ScrollView>}
  </View>;
}
