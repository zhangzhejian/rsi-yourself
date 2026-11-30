import {useEffect,useRef,useState} from 'react';
import {Pressable,ScrollView,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {MotionProvider,StatusMotion,ActivityTrack,ChangeFlash,CountMotion} from './motion';
import {taskKey} from '../shared/fleet';
import {artifactLinks,buckets,labels,stageKeys,stageLabels,type Annotation,type Board,type Bucket,type Task} from '../shared/model';
export type Palette={bg:string;panel:string;ink:string;muted:string;line:string;accent:string;tint:string};
export const light:Palette={bg:'#F6F7FB',panel:'#FFFFFF',ink:'#22253D',muted:'#73788D',line:'#E8EAF2',accent:'#6155D9',tint:'#F0EEFC'};
export const dark:Palette={bg:'#13151F',panel:'#1C1F2D',ink:'#ECECF5',muted:'#A1A5BD',line:'#303447',accent:'#B5AAFF',tint:'#302B49'};
export type BoardProps={board:Board|null;loading:boolean;error:string;palette:Palette;refresh:()=>void;detail?:(id:string,hostId?:string)=>Promise<Task>;save:(task:Task,annotation:Annotation)=>Promise<Task>;openAgent:(id:string,hostId?:string)=>void;openLink:(url:string)=>void;preview?:boolean;syncState?:'live'|'connecting'|'fallback'|'paused'|'error'};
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
function Button({label,onPress,p,primary=false,disabled=false}:{label:string;onPress:()=>void;p:Palette;primary?:boolean;disabled?:boolean}){return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({pressed})=>({paddingHorizontal:14,paddingVertical:10,borderRadius:9,borderWidth:1,borderColor:primary?p.accent:p.line,backgroundColor:primary?p.accent:p.panel,opacity:disabled?.45:pressed?.7:1})}><Text style={{color:primary?(p===dark?'#211B37':'#FFFFFF'):p.ink,fontSize:13,fontWeight:'600'}}>{label}</Text></Pressable>;}
function Field({label,value,onChange,p,placeholder=''}:{label:string;value:string;onChange:(text:string)=>void;p:Palette;placeholder?:string}){return <View style={{gap:7}}><Text style={{color:p.muted,fontSize:12,fontWeight:'600'}}>{label}</Text><TextInput accessibilityLabel={label} multiline value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={p.muted} style={{color:p.ink,borderColor:p.line,borderWidth:1,backgroundColor:p.bg,borderRadius:10,padding:13,fontSize:14,lineHeight:22,minHeight:70,textAlignVertical:'top'}}/></View>;}
/** Waiting time since the session last changed, e.g. "等了 2 小时". */
export function age(iso:string,now=Date.now()){const m=Math.max(0,Math.floor((now-Date.parse(iso))/60000));if(!Number.isFinite(m))return '';if(m<1)return '刚刚';if(m<60)return `${m} 分钟前`;if(m<1440)return `${Math.floor(m/60)} 小时前`;return `${Math.floor(m/1440)} 天前`;}
/** Keep the latest conclusion prominent; session identity and current request stay distinct. */
const taskNameNote=(t:Task)=>t.taskTitleOrigin==='inherited'?'（承接前一个明确请求）':t.taskTitleOrigin==='session'||!t.taskTitle?'（暂用会话名称）':'（用户请求摘录）';
const headline=(t:Task)=>t.summary&&t.summary!==t.reason?t.summary:(t.taskTitle||t.title);
function CardLines({lines,p,compact=false}:{lines:string[];p:Palette;compact?:boolean}){
  return <View style={{gap:compact?4:7}}>{lines.map((line,i)=>{const recommended=/推荐/.test(line),silent=/不回复|沉默/.test(line);
    return <View key={i} style={{flexDirection:'row',gap:8,alignItems:'flex-start'}}><Text style={{width:14,color:recommended?p.accent:p.muted,fontSize:compact?12:13,lineHeight:compact?19:22,fontWeight:'700'}}>{recommended?'★':silent?'↳':'·'}</Text><Text selectable={!compact} style={{flex:1,color:recommended?p.ink:p.muted,fontWeight:recommended?'600':'400',fontStyle:silent?'italic':'normal',fontSize:compact?12:13,lineHeight:compact?19:22}}>{line}</Text></View>;})}</View>;
}
function Detail({task,latest,p,onSave,onClose,openAgent,openLink,onDirty}:{task:Task;latest:Task|undefined;p:Palette;onSave:BoardProps['save'];onClose:()=>void;openAgent:BoardProps['openAgent'];openLink:BoardProps['openLink'];onDirty:(dirty:boolean)=>void}){
  const [draft,setDraft]=useState<Annotation>(()=>structuredClone(task.annotation));
  const [current,setCurrent]=useState(task),[saving,setSaving]=useState(false),[message,setMessage]=useState(''),[original,setOriginal]=useState(false),[decisionOpen,setDecisionOpen]=useState(['decision','action'].includes(task.bucket)&&(!task.card?.length||Object.values(task.annotation.decision).some(v=>v.trim())));
  useEffect(()=>{onDirty(JSON.stringify(draft)!==JSON.stringify(current.annotation));},[draft,current.annotation,onDirty]);
  const stale=!!latest&&(latest.stale||latest.revision!==current.revision||latest.version!==current.version||latest.bucket!==current.bucket);
  const patch=(key:'goal'|'result'|'limitations',value:string)=>setDraft(d=>({...d,[key]:value}));
  async function commit(accepted:boolean){setSaving(true);setMessage('');try{const next=await onSave(current,{...draft,accepted});setCurrent(next);setDraft(structuredClone(next.annotation));setMessage(accepted?'本轮验收已保存':'记录已保存');}catch(e){setMessage(e instanceof Error?e.message:String(e));}finally{setSaving(false);}}
  const heading=(text:string)=><View style={{borderTopWidth:1,borderTopColor:p.line,paddingTop:22,marginTop:6,flexDirection:'row',alignItems:'center',gap:10}}><View style={{width:4,height:17,borderRadius:3,backgroundColor:p.accent}}/><Text style={{color:p.ink,fontSize:16,fontWeight:'700'}}>{text}</Text></View>;
  const field=(label:string,key:'goal'|'result'|'limitations',placeholder:string)=><Field label={label} value={draft[key]} onChange={v=>patch(key,v)} p={p} placeholder={placeholder}/>;
  const links=artifactLinks(current.reply);
  return <View style={{backgroundColor:p.panel,borderWidth:1,borderColor:p.line,borderRadius:18,padding:24,gap:18}}>
    <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12}}><Text style={{color:p.accent,fontSize:12,fontWeight:'700'}}>任务档案 · 当前轮次</Text><Button label="关闭详情" onPress={onClose} p={p}/></View>
    <Text accessibilityRole="header" style={{fontSize:22,fontWeight:'700',color:p.ink,lineHeight:31}}>{headline(current)}</Text><Text style={{color:p.muted,fontSize:12,lineHeight:19}}>会话名称：{current.title}</Text><Text style={{color:p.muted,fontSize:12,lineHeight:19}}>本轮任务：{current.taskTitle||current.title} {taskNameNote(current)}</Text>
    <Text selectable style={{color:p.muted,fontSize:12,lineHeight:19}}>{current.hostLabel?`${current.hostLabel} · `:''}{current.workspace}\n{current.provider} · {current.id.slice(0,8)}</Text>
    <StatusBadge bucket={latest?.bucket??current.bucket} p={p}/><Text style={{color:p.muted,fontSize:13,lineHeight:21}}>{latest?.reason??current.reason}</Text>
    {stale&&<Text accessibilityRole="alert" style={{color:'#BB5C52',lineHeight:22}}>{latest?.stale?'来源数据尚未核实（缓存更新、离线或读取失败）。暂不能保存；你的草稿保留在这里。':'任务或记录已更新。你的草稿保留在这里；请复制需要保留的内容，关闭后重新打开最新版本。'}</Text>}
    {!!current.warning&&<Text style={{color:'#B07829',lineHeight:22}}>{current.warning}</Text>}
    <View style={{backgroundColor:p.tint,padding:15,borderRadius:10,gap:8}}><Text style={{color:p.accent,fontSize:12,fontWeight:'700'}}>最新结论 · AGENT 自述，尚非独立验证</Text><Text selectable style={{color:p.ink,lineHeight:23}}>{current.summary}</Text>{!!current.card?.length&&<CardLines lines={current.card} p={p}/>}</View>
    <Button label="打开原会话" onPress={()=>openAgent(current.id,current.hostId)} p={p} primary disabled={!!latest?.stale}/>
    {heading('结果与边界')}
    {field('任务目标','goal','补充这件事要做到什么范围')}
    {field('实际结果','result','记录你核查后的结果；Agent 原文保留在下方')}
    {field('限制与未完成事项','limitations','未上线、未验证、外部依赖或剩余风险')}
    {heading('决策卡')}
    <Button label={decisionOpen?'收起决策内容':'展开决策内容'} onPress={()=>setDecisionOpen(v=>!v)} p={p}/>
    {!!current.card?.length&&<Text style={{color:p.muted,fontSize:12,lineHeight:20}}>Agent 给出的选项已显示在上方“AGENT 自述”中。下方表单用于补充你自己的记录。</Text>}
    {decisionOpen&&<><Text style={{color:p.muted,fontSize:12,lineHeight:20}}>整理决定所需的信息。保存仅记录到工作台，不授予权限，也不向 Agent 发送消息。需要回复时打开原会话。</Text>
    {([['question','需要决定 / 操作什么'],['context','背景与此时需要介入的原因'],['options','选项及各自影响'],['recommendation','推荐项与依据'],['waiting','不回复时如何处理']] as const).map(([key,label])=><Field key={key} label={label} value={draft.decision[key]} onChange={value=>setDraft(d=>({...d,decision:{...d.decision,[key]:value}}))} p={p} placeholder={key==='waiting'?'尚未说明；沉默不代表批准':''}/>)}
    </>}
    {heading('分阶段验收')}
    <Text style={{color:p.muted,fontSize:12,lineHeight:20}}>“已验证”由你核查后标记，并填写证据。无需上线等阶段可选“不适用”，说明原因。新一轮内容将重新验收。</Text>
    {stageKeys.map((key,index)=><View key={key} style={{borderColor:p.line,borderWidth:1,borderRadius:11,padding:14,gap:12}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:10}}><Text style={{color:p.accent,backgroundColor:p.tint,padding:7,borderRadius:7,fontSize:12,fontWeight:'700'}}>0{index+1}</Text><Text style={{color:p.ink,fontSize:15,fontWeight:'700'}}>{stageLabels[key]}</Text></View>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{([['unknown','未验证'],['verified','已验证'],['na','不适用']] as const).map(([status,label])=><Button key={status} label={`${stageLabels[key]}：${label}`} p={p} primary={draft.stages[key].status===status} onPress={()=>setDraft(d=>({...d,accepted:false,stages:{...d.stages,[key]:{...d.stages[key],status}}}))}/>)}</View>
      <Field label={`${stageLabels[key]}证据 / 不适用原因`} p={p} value={draft.stages[key].evidence} onChange={evidence=>setDraft(d=>({...d,accepted:false,stages:{...d.stages,[key]:{...d.stages[key],evidence}}}))} placeholder="例如：测试命令、结果和文件路径，或发布记录 / 验证链接"/>
    </View>)}
    {!!links.length&&<><Text style={{color:p.ink,fontSize:17,fontWeight:'700'}}>回复中的产物链接</Text>{links.map(x=><Button key={x.url} label={x.label} onPress={()=>openLink(x.url)} p={p}/>)}<Text style={{color:p.muted,fontSize:12}}>链接来自回复，尚未验证其内容；本地文件路径请在原会话打开。</Text></>}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Button label="保存记录" onPress={()=>void commit(false)} p={p} disabled={saving||stale}/><Button label={current.annotation.accepted?'撤销本轮验收':'确认本轮验收'} onPress={()=>void commit(!current.annotation.accepted)} p={p} primary disabled={saving||stale||(!current.annotation.accepted&&!['review','unknown'].includes(current.bucket))}/></View>
    {!!message&&<Text accessibilityRole="alert" style={{color:p.accent,lineHeight:22}}>{message}</Text>}
    <Button label={original?'收起来源原文':'查看来源原文'} onPress={()=>setOriginal(v=>!v)} p={p}/>
    {original&&<View style={{gap:10}}><Text selectable style={{color:p.muted,fontSize:11}}>{current.source||'当前没有回复来源'}</Text><Text selectable style={{color:p.ink,fontSize:13,lineHeight:23}}>{current.reply||'未取得当前轮回复，请打开原会话。'}</Text></View>}
  </View>;
}
export function BoardView(props:BoardProps){return <MotionProvider enabled={props.syncState!=='paused'}><BoardContent {...props}/></MotionProvider>;}
function BoardContent(props:BoardProps){
  const {board,loading,error,palette:p,refresh,save,openAgent,openLink}=props;
  const [dirty,setDirty]=useState(false);
  const detailRequest=useRef(0),currentDetail=useRef<Task|null>(null),savingDetail=useRef(false);
  const [detailError,setDetailError]=useState(''),[opening,setOpening]=useState(false);
  const [hostFilter,setHostFilter]=useState('all');
  const [filter,setFilter]=useState<Bucket|'all'>('all'),[query,setQuery]=useState(''),[selected,setSelected]=useState<Task|null>(null);
  const {width}=useWindowDimensions(),wide=width>=1100;
  const hostOptions=board?.hosts??[];
  useEffect(()=>{if(hostFilter!=='all'&&!hostOptions.some(h=>h.id===hostFilter))setHostFilter('all');},[hostFilter,hostOptions.map(h=>h.id).join('|')]);
  const all=(board?.tasks??[]).filter(t=>hostFilter==='all'||t.hostId===hostFilter),tasks=all.filter(t=>(filter==='all'?t.bucket!=='accepted':t.bucket===filter)&&`${t.title} ${t.taskTitle??''} ${t.workspace} ${t.summary} ${t.annotation.goal}`.toLowerCase().includes(query.toLowerCase()));
  async function select(t:Task){if(opening)return;if(t.stale){setDetailError('数据尚未核实（缓存更新、离线或读取失败），同步成功后再打开详情');return;}setOpening(true);setDetailError('');try{const next=props.detail?await props.detail(t.id,t.hostId):t;setDirty(false);currentDetail.current=next;setSelected(next);}catch(e){setDetailError(String(e));}finally{setOpening(false);}}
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
  const needs=all.filter(t=>['decision','action','blocked'].includes(t.bucket)).length;
  if(selected&&!wide)return <ScrollView style={{flex:1,backgroundColor:p.bg}} contentContainerStyle={{padding:16}} keyboardShouldPersistTaps="handled"><Detail key={`${taskKey(selected)}:${selected.revision}:${selected.version}:${selected.bucket}:${selected.title}:${selected.taskTitle}`} task={selected} latest={latestSelected} p={p} onSave={saveDetail} onDirty={setDirty} onClose={()=>setSelected(null)} openAgent={openAgent} openLink={openLink}/></ScrollView>;
  const count=(bucket:Bucket)=>all.filter(t=>t.bucket===bucket).length;
  const nav=(bucket:Bucket|'all')=>{
    const c=bucket==='all'?{color:p.accent,bg:p.tint}:tone(bucket,p);
    const active=filter===bucket,number=bucket==='all'?all.filter(t=>t.bucket!=='accepted').length:count(bucket),label=bucket==='all'?'工作收件箱':labels[bucket];
    return <Pressable key={bucket} accessibilityRole="button" accessibilityLabel={`${label} ${number}`} accessibilityState={{selected:active}} onPress={()=>setFilter(bucket)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:10,paddingVertical:12,borderRadius:9,backgroundColor:active?c.bg:pressed?p.bg:'transparent',minWidth:wide?undefined:140})}>
      {bucket==='all'?<Text style={{color:c.color,fontSize:16,width:18}}>▤</Text>:number>0?<StatusMotion bucket={bucket} color={c.color}/>:<Text style={{color:c.color,fontSize:16,width:18}}>{tones[bucket].icon}</Text>}<Text style={{color:active?c.color:p.ink,fontSize:13,fontWeight:active?'700':'600',flex:1}}>{label}</Text><CountMotion value={number}><Text style={{color:c.color,fontSize:12,fontWeight:'800',backgroundColor:active?p.panel:c.bg,paddingHorizontal:7,paddingVertical:3,borderRadius:6}}>{number}</Text></CountMotion>
    </Pressable>;
  };
  const priority=all.filter(t=>['decision','action','blocked'].includes(t.bucket));
  const sync=props.syncState??(props.preview?'live':'connecting');
  const syncLabels={live:'实时更新已连接',connecting:'正在连接实时更新',fallback:'连接中断 · 5 秒自动刷新',paused:'后台暂停同步',error:'同步失败 · 正在重试'};
  const syncTone=tone(sync==='live'?'accepted':sync==='error'?'blocked':'decision',p);
  const projectName=(path:string)=>path.split('/').filter(Boolean).at(-1)||path;
  return <View style={{flex:1,backgroundColor:p.bg,flexDirection:'row'}}>
    {wide&&<View style={{width:230,backgroundColor:p.panel,borderRightWidth:1,borderRightColor:p.line,padding:18,gap:26}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:10}}><View style={{width:34,height:34,backgroundColor:p.accent,borderRadius:10,alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:20,color:p===dark?'#211B37':'white'}}>▥</Text></View><View><Text style={{fontSize:15,fontWeight:'700',color:p.ink}}>个人工作台</Text><Text style={{fontSize:10,color:p.muted,marginTop:3,letterSpacing:1}}>WORKBENCH</Text></View></View>
      <View style={{gap:5}}><Text style={{fontSize:10,color:p.muted,letterSpacing:1,paddingLeft:13,marginBottom:8}}>我的工作</Text>{nav('all')}{buckets.filter(b=>b!=='accepted').map(nav)}<View style={{height:1,backgroundColor:p.line,marginVertical:12}}/>{nav('accepted')}</View>
      <View style={{marginTop:'auto',padding:13,backgroundColor:p.bg,borderRadius:11,gap:8}}><Text style={{fontSize:12,fontWeight:'600',color:p.ink}}>以证据确认完成</Text><Text style={{fontSize:11,lineHeight:18,color:p.muted}}>实施、交付、效果分别验收。每一轮都有自己的记录。</Text></View>
    </View>}
    <ScrollView style={{flex:1}} contentContainerStyle={{padding:wide?32:18,gap:24,maxWidth:1450,width:'100%',alignSelf:'center'}} keyboardShouldPersistTaps="handled">
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
        <View style={{gap:7}}><Text style={{color:p.muted,fontSize:11,letterSpacing:1}}>我的工作 / {filter==='all'?'概览':labels[filter]}</Text><Text accessibilityRole="header" style={{color:p.ink,fontSize:28,fontWeight:'700',letterSpacing:-.5}}>工作收件箱</Text><Text style={{color:p.muted,fontSize:13}}>从上次离开的地方，继续推进。</Text></View>
        <View style={{alignItems:'flex-end',gap:8}}><Button label={loading?'正在同步…':'刷新任务'} onPress={refresh} p={p} disabled={false}/><View style={{flexDirection:'row',gap:6,alignItems:'center',backgroundColor:syncTone.bg,paddingHorizontal:9,paddingVertical:5,borderRadius:7}}><StatusMotion bucket={loading?'running':sync==='live'?'accepted':sync==='error'?'blocked':'unknown'} color={syncTone.color} size={13}/><Text accessibilityLiveRegion="polite" style={{color:syncTone.color,fontSize:11,fontWeight:'600'}}>{props.preview?'演示预览':hostOptions.length>1&&hostOptions.some(h=>h.status!=='online')?`已同步 ${hostOptions.filter(h=>h.status==='online').length}/${hostOptions.length} 台 · 其余主机见下方状态`:syncLabels[sync]}</Text></View><Text style={{color:p.muted,fontSize:10}}>{board?.fetchedAt?`更新于 ${new Date(board.fetchedAt).toLocaleTimeString()}`:'等待首次同步'}</Text></View>
      </View>
      {props.preview&&<Text style={{color:p.muted,fontSize:10}}>交互预览 · 演示数据，与真实会话及验收记录隔离</Text>}
      {!!hostOptions.length&&<View style={{gap:10}}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}><Button label={`全部主机 ${hostOptions.length}`} p={p} primary={hostFilter==='all'} onPress={()=>setHostFilter('all')}/>{hostOptions.map(host=><Button key={host.id} label={`${host.label} · ${({online:'在线',offline:'离线',connecting:'连接中',loading:'读取中',cached:'缓存更新中',error:'读取失败'})[host.status]}`} p={p} primary={hostFilter===host.id} onPress={()=>setHostFilter(host.id)}/>)}</ScrollView>{hostOptions.filter(h=>(hostFilter==='all'||hostFilter===h.id)&&h.status!=='online').map(host=><Text key={host.id} style={{fontSize:12,lineHeight:20,color:tone(['loading','cached'].includes(host.status)?'unknown':'blocked',p).color}}>{host.label}：{host.error||'正在读取此主机'}{host.updatedAt?` · 最后成功同步 ${new Date(host.updatedAt).toLocaleTimeString()}，下方为旧数据`:''}</Text>)}</View>}
      <View style={{flexDirection:'row',gap:8,flexWrap:'wrap'}}>
        {([['decision','需要你介入',needs],['review','等待验收',count('review')],['running','正在推进',count('running')],['accepted','已验收',count('accepted')]] as const).map(([bucket,label,value])=>{const c=tone(bucket,p);return <View key={label} accessible accessibilityLabel={`${label} ${value}`} style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:c.bg,borderRadius:9,paddingHorizontal:12,paddingVertical:8}}>{value>0?<StatusMotion bucket={bucket} color={c.color} size={14}/>:<Text style={{color:c.color,fontSize:13}}>{tones[bucket].icon}</Text>}<Text style={{color:c.color,fontSize:12,fontWeight:'600'}}>{label}</Text><CountMotion value={value}><Text style={{color:c.color,fontSize:16,fontWeight:'700',fontVariant:['tabular-nums']}}>{value}</Text></CountMotion></View>;})}
      </View>
      {!!error&&<Text accessibilityRole="alert" style={{color:'#BB5C52',lineHeight:22}}>同步失败：{error}。{board?'下方保留上次数据，请刷新后再操作。':'请重试。'}</Text>}
      {!!detailError&&<Text accessibilityRole="alert" style={{color:'#BB5C52'}}>详情读取失败：{detailError}</Text>}
      {opening&&<Text style={{color:p.muted}}>正在读取任务详情…</Text>}
      {!!board?.warning&&<Text style={{color:'#B07829',lineHeight:22}}>{board.warning}</Text>}
      {!wide&&<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}}>{nav('all')}{buckets.map(nav)}</ScrollView>}
      <View style={{flexDirection:'row',alignItems:'flex-start',gap:22}}>
        <View style={{flex:1,minWidth:0,gap:16}}>
          <View style={{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'}}><Text style={{color:p.ink,fontWeight:'700',fontSize:16}}>{filter==='all'?'全部待办':labels[filter]}</Text><Text style={{color:p.muted,fontSize:12}}>{tasks.length}</Text><View style={{marginLeft:'auto',flexGrow:1,maxWidth:wide?280:undefined,minWidth:160,flexDirection:'row',alignItems:'center',backgroundColor:p.panel,borderColor:p.line,borderWidth:1,borderRadius:9,paddingHorizontal:12}}><Text style={{color:p.muted,fontSize:18}}>⌕</Text><TextInput accessibilityLabel="搜索任务" value={query} onChangeText={setQuery} placeholder="搜索任务或项目" placeholderTextColor={p.muted} style={{flex:1,minWidth:0,color:p.ink,padding:11,fontSize:12}}/></View></View>
          <View style={{backgroundColor:p.panel,borderRadius:14,borderWidth:1,borderColor:p.line,overflow:'hidden'}}>
            {wide&&<View style={{backgroundColor:p.bg,paddingHorizontal:20,paddingVertical:12,borderBottomWidth:1,borderBottomColor:p.line,flexDirection:'row'}}><Text style={{color:p.muted,fontSize:11,flex:1}}>结论与需要你做的事</Text><Text style={{color:p.muted,fontSize:11}}>最后更新</Text></View>}
            {!tasks.length&&<View style={{padding:36,gap:12}}><Text style={{color:p.accent,fontSize:28}}>◌</Text><Text style={{color:p.ink,fontSize:17}}>{loading?'正在读取会话…':query?'没有匹配的任务':'这里暂时没有任务'}</Text><Text style={{color:p.muted,fontSize:12}}>切换分区或刷新，查看最新工作。</Text></View>}
            {tasks.map((t,index)=><Pressable key={taskKey(t)} accessibilityRole="button" accessibilityLabel={`查看任务：${t.title}`} onPress={()=>void select(t)} style={({pressed})=>({backgroundColor:!!selected&&taskKey(selected)===taskKey(t)?p.tint:pressed?p.bg:p.panel,borderBottomWidth:index<tasks.length-1?1:0,borderBottomColor:p.line,padding:wide?20:16,gap:11,borderLeftWidth:4,borderLeftColor:tone(t.bucket,p).color})}>
              <ChangeFlash signal={`${t.bucket}:${t.revision}:${t.version}`} color={tone(t.bucket,p).color}/><View style={{flexDirection:'row',alignItems:'center',gap:8}}><StatusBadge bucket={t.bucket} p={p}/>{t.stale&&<Text style={{fontSize:11,color:tone('blocked',p).color,fontWeight:'700'}}>旧数据</Text>}<Text style={{color:p.muted,fontSize:11,marginLeft:'auto'}}>{age(t.updatedAt)}</Text><Text style={{color:p.muted,fontSize:10}}>· {t.provider}</Text><Text style={{color:p.muted,fontSize:14}}>↗</Text></View>
              <Text numberOfLines={3} style={{color:p.ink,fontSize:15,fontWeight:'600',lineHeight:22}}>{headline(t)}</Text>
              {!!t.card?.length&&['decision','action','blocked'].includes(t.bucket)&&<CardLines lines={t.card} p={p} compact/>}
              {!!t.annotation.result&&<Text numberOfLines={2} style={{color:p.muted,fontSize:12,lineHeight:20}}>你的记录：{t.annotation.result}</Text>}
              <Text numberOfLines={1} style={{color:p.muted,fontSize:11,lineHeight:18}}>会话名称：{t.title}</Text><Text numberOfLines={2} style={{color:p.muted,fontSize:11,lineHeight:18}}>本轮任务：{t.taskTitle||t.title} {taskNameNote(t)}</Text>
              <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:10,marginTop:2}}>{!!t.hostLabel&&<Text style={{color:p.accent,fontSize:11,fontWeight:'600'}}>▣ {t.hostLabel}</Text>}<Text numberOfLines={1} style={{color:p.muted,fontSize:10,maxWidth:140}}>▱ {projectName(t.workspace)}</Text>{['review','accepted'].includes(t.bucket)&&<View style={{flexDirection:'row',gap:10,flexWrap:'wrap',marginLeft:wide?'auto':0}}>{stageKeys.map(k=><View key={k} accessible accessibilityLabel={`${stageLabels[k]}：${({unknown:'未验证',verified:'已验证',na:'不适用'})[t.annotation.stages[k].status]}`} style={{flexDirection:'row',gap:4,alignItems:'center'}}><Text style={{fontSize:11,color:t.annotation.stages[k].status==='verified'?p.accent:p.muted}}>{t.annotation.stages[k].status==='verified'?'✓':t.annotation.stages[k].status==='na'?'—':'○'}</Text><Text style={{fontSize:10,color:p.muted}}>{stageLabels[k]} · {({unknown:'未验证',verified:'已验证',na:'不适用'})[t.annotation.stages[k].status]}</Text></View>)}</View>}</View>
              {t.bucket==='running'&&<ActivityTrack color={tone('running',p).color} background={tone('running',p).bg}/>}
            </Pressable>)}
          </View>
          <Text style={{color:p.muted,fontSize:10,lineHeight:18}}>会话停下不等于任务完成。完成自述进入待验收，确认结果需核查证据。</Text>
        </View>
        {wide&&(selected?<View style={{width:'52%'}}><Detail key={`${taskKey(selected)}:${selected.revision}:${selected.version}:${selected.bucket}`} task={selected} latest={latestSelected} p={p} onSave={saveDetail} onDirty={setDirty} onClose={()=>setSelected(null)} openAgent={openAgent} openLink={openLink}/></View>:<View style={{width:260,gap:18}}>
          <View style={{borderWidth:1,borderColor:p.line,borderRadius:14,backgroundColor:p.panel,padding:20,gap:16}}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{color:p.ink,fontSize:14,fontWeight:'700'}}>先处理这些</Text><Text style={{fontSize:12,color:p.accent}}>↗</Text></View><Text style={{color:p.muted,fontSize:12,lineHeight:20}}>这些工作正在等待你。查看上下文，再决定下一步。</Text>{priority.slice(0,3).map((t,i)=><Pressable key={taskKey(t)} accessibilityRole="button" accessibilityLabel={`优先处理：${t.title}`} onPress={()=>void select(t)} style={({pressed})=>({gap:7,paddingTop:14,borderTopWidth:1,borderTopColor:p.line,opacity:pressed?.65:1})}><View style={{flexDirection:'row',gap:9}}><Text style={{color:p.muted,fontSize:11}}>0{i+1}</Text><Text numberOfLines={3} style={{color:p.ink,fontSize:13,fontWeight:'600',flex:1,lineHeight:20}}>{headline(t)}</Text></View><Text style={{color:p.muted,fontSize:11,paddingLeft:23}}>{labels[t.bucket]} · {age(t.updatedAt)}</Text></Pressable>)}{!priority.length&&<Text style={{color:p.accent,fontSize:12,lineHeight:20}}>没有明确等待你介入的任务。</Text>}</View>
          <View style={{padding:20,gap:15,borderRadius:14,backgroundColor:p.tint}}><Text style={{color:p.accent,fontSize:13,fontWeight:'700'}}>完成，是有依据的</Text>{[['01','实施','改动与测试记录'],['02','交付','发布或交付证明'],['03','效果','实际场景验证']].map(([n,title,caption])=><View key={n} style={{flexDirection:'row',gap:12,alignItems:'center'}}><Text style={{color:p.accent,fontSize:11,fontWeight:'700'}}>{n}</Text><View style={{gap:4}}><Text style={{color:p.ink,fontSize:12,fontWeight:'600'}}>{title}</Text><Text style={{color:p.muted,fontSize:11}}>{caption}</Text></View></View>)}</View>
        </View>)}
      </View>
      <View style={{borderTopWidth:1,borderTopColor:p.line,paddingTop:16,flexDirection:'row',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><Text style={{color:p.muted,fontSize:10}}>个人工作台 · V0.4</Text><Text style={{color:p.muted,fontSize:10}}>每主机最近 60 个未归档会话 · 状态变化自动更新 · 验收记录保存在本机</Text></View>
    </ScrollView>
  </View>;
}
