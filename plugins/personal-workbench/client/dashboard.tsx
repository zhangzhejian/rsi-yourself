import {useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {taskKey} from '../shared/fleet';
import {labels,type Bucket,type Task} from '../shared/model';
import type {HostView} from '../shared/host';
import {dark,age,type Palette} from './board';

/** Chart groups fold the seven states into four classes so colour stays distinguishable (validated palettes). */
export type Group='needs'|'review'|'running'|'other';
export const groupOf=(b:Bucket):Group=>['decision','action','blocked'].includes(b)?'needs':b==='review'?'review':b==='running'?'running':'other';
const groupLabels:Record<Group,string>={needs:'需要你',review:'等你验收',running:'正在推进',other:'其他'};
const groupIcons:Record<Group,string>={needs:'!',review:'◈',running:'▶',other:'·'};
// validate_palette.js: light vs #FFFFFF and dark vs #1C1F2D, all checks pass. Grey "other" is the recessive neutral.
const groupColor=(g:Group,p:Palette)=>(p===dark?{needs:'#D9861A',review:'#1E9E8C',running:'#5A8FE6',other:'#5A6076'}:{needs:'#C26200',review:'#00897A',running:'#185BC6',other:'#A3A8BA'})[g];
const order:Group[]=['needs','review','running','other'];
const projectName=(t:Task)=>{const path=t.project||t.workspace;return path.split('/').filter(Boolean).at(-1)||path||'未归属项目';};
const waitBins=[['1 小时内',3600e3],['1–24 小时',86400e3],['1–7 天',7*86400e3],['7 天以上',Infinity]] as const;

export type DashboardProps={liveTokens?:import('./command-center').LiveTokenSource;tasks:Task[];hosts:HostView[];p:Palette;now:number;onOpen:(t:Task)=>void;onShow:(scope:{bucket?:Bucket;needs?:boolean;host?:string;project?:string})=>void};

function Card({title,note,p,children,grow=1,basis}:{title:string;note?:string;p:Palette;children:React.ReactNode;grow?:number;basis?:number}){
  return <View style={{flexGrow:grow,flexShrink:1,flexBasis:basis??'auto',minWidth:0,backgroundColor:p.panel,borderWidth:1,borderColor:p.line,borderRadius:12,padding:18,gap:14}}>
    <View style={{gap:3}}><Text accessibilityRole="header" style={{color:p.ink,fontSize:14,fontWeight:'700'}}>{title}</Text>{!!note&&<Text style={{color:p.muted,fontSize:11,lineHeight:17}}>{note}</Text>}</View>
    {children}
  </View>;
}
function Legend({groups,p}:{groups:Group[];p:Palette}){
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{groups.map(g=><View key={g} style={{flexDirection:'row',alignItems:'center',gap:6}}><View style={{width:10,height:10,borderRadius:3,backgroundColor:groupColor(g,p)}}/><Text style={{color:p.muted,fontSize:11}}>{groupLabels[g]}</Text></View>)}</View>;
}
/** Hover/press readout shared by a chart; the chart title row stays stable. */
function Readout({text,p}:{text:string;p:Palette}){return <Text accessibilityLiveRegion="polite" numberOfLines={1} style={{color:text?p.ink:p.muted,fontSize:12,minHeight:18,fontVariant:['tabular-nums']}}>{text||'悬停或点按图形查看数值'}</Text>;}

/** Horizontal stacked bar: 2px surface gap between segments, rounded data end, value label after the bar. */
function StackRow({label,parts,max,p,onPress,hover,accessibility}:{label:string;parts:Array<{group:Group;value:number}>;max:number;p:Palette;onPress?:()=>void;hover:(text:string)=>void;accessibility:string}){
  const total=parts.reduce((s,x)=>s+x.value,0),shown=parts.filter(x=>x.value>0);
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibility} onPress={onPress} onHoverIn={()=>hover(accessibility)} onHoverOut={()=>hover('')} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:10,paddingVertical:4,borderRadius:6,opacity:pressed?.7:1})}>
    <Text numberOfLines={1} style={{width:96,color:p.ink,fontSize:12}}>{label}</Text>
    <View style={{flex:1,flexDirection:'row',alignItems:'center',gap:8,minWidth:0}}>
      <View style={{flexDirection:'row',gap:2,width:`${max?Math.max(total/max*100,total?3:0):0}%` as `${number}%`,height:12}}>
        {shown.map((x,i)=><View key={x.group} style={{flex:x.value,backgroundColor:groupColor(x.group,p),borderTopRightRadius:i===shown.length-1?4:0,borderBottomRightRadius:i===shown.length-1?4:0}}/>)}
      </View>
      <Text style={{color:p.ink,fontSize:12,fontWeight:'600',fontVariant:['tabular-nums']}}>{total}</Text>
    </View>
  </Pressable>;
}

export function Dashboard({tasks,hosts,p,now,onOpen,onShow}:DashboardProps){
  const [ageHover,setAgeHover]=useState(''),[projectHover,setProjectHover]=useState(''),[activityHover,setActivityHover]=useState('');
  const open=tasks.filter(t=>t.bucket!=='accepted');
  const count=(g:Group)=>open.filter(t=>groupOf(t.bucket)===g).length;
  const waiting=(t:Task)=>now-Date.parse(t.updatedAt);
  const needs=open.filter(t=>groupOf(t.bucket)==='needs').sort((a,b)=>a.updatedAt.localeCompare(b.updatedAt));
  const reviews=open.filter(t=>t.bucket==='review').sort((a,b)=>a.updatedAt.localeCompare(b.updatedAt));
  const running=open.filter(t=>t.bucket==='running').sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  const blocked=open.filter(t=>t.bucket==='blocked').length;

  // KPI tiles: the number is the chart.
  const tile=(key:string,label:string,value:number,sub:string,group:Group,onPress:()=>void,icon=groupIcons[group])=>
    <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${label} ${value}`} onPress={onPress} style={({pressed})=>({flexGrow:1,flexShrink:1,flexBasis:150,minWidth:0,backgroundColor:p.panel,borderWidth:1,borderColor:p.line,borderTopWidth:3,borderTopColor:groupColor(group,p),borderRadius:12,paddingHorizontal:18,paddingVertical:16,gap:6,opacity:pressed?.75:1})}>
      <View style={{flexDirection:'row',alignItems:'center',gap:7}}><Text style={{color:groupColor(group,p),fontSize:12,fontWeight:'800',width:14,textAlign:'center'}}>{icon}</Text><Text style={{color:p.muted,fontSize:12,fontWeight:'600'}}>{label}</Text></View>
      <Text style={{color:p.ink,fontSize:34,fontWeight:'700',lineHeight:40,fontVariant:['tabular-nums']}}>{value}</Text>
      <Text numberOfLines={1} style={{color:p.muted,fontSize:12}}>{sub}</Text>
    </Pressable>;
  const oldest=(list:Task[])=>list[0]?`最久 ${age(list[0].updatedAt,now).replace('前','')}`:'没有等待中的任务';

  // Waiting time: ordered bins, two classes stacked.
  const binOf=(t:Task)=>waitBins.findIndex(([,limit])=>waiting(t)<limit);
  const ageRows=waitBins.map(([label],i)=>({label,parts:(['needs','review'] as Group[]).map(group=>({group,value:open.filter(t=>groupOf(t.bucket)===group&&binOf(t)===i).length}))}));
  const ageMax=Math.max(1,...ageRows.map(r=>r.parts.reduce((s,x)=>s+x.value,0)));

  // Projects: top six by open tasks, the tail folds into "其他项目".
  const byProject=new Map<string,Task[]>();for(const t of open){const k=projectName(t);byProject.set(k,[...(byProject.get(k)??[]),t]);}
  const ranked=[...byProject.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0]));
  const projectRows=[...ranked.slice(0,6),...(ranked.length>6?[['其他项目',ranked.slice(6).flatMap(([,v])=>v)] as [string,Task[]]]:[])];
  const projectMax=Math.max(1,...projectRows.map(([,v])=>v.length));

  // Hosts: every connected host, including ones with no tasks.
  const hostRows=(hosts.length?hosts:[...new Set(open.map(t=>t.hostId??''))].map(id=>({id,label:open.find(t=>(t.hostId??'')===id)?.hostLabel||'本机',status:'online'} as HostView))).map(h=>({host:h,tasks:open.filter(t=>(t.hostId??'')===h.id||(!t.hostId&&hosts.length<=1))}));
  const hostStatus:Record<HostView['status'],string>={online:'在线',offline:'离线',connecting:'连接中',loading:'读取中',cached:'缓存更新中',error:'读取失败'};

  // Activity: sessions by hour of last update over the past 24 hours (one series).
  const hours=Array.from({length:24},(_,i)=>{const end=now-(23-i)*3600e3,start=end-3600e3;return {start,n:tasks.filter(t=>{const at=Date.parse(t.updatedAt);return at>start&&at<=end;}).length};});
  const hourMax=Math.max(1,...hours.map(h=>h.n)),recent=hours.reduce((s,h)=>s+h.n,0);
  const clock=(ms:number)=>new Date(ms).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});

  const queueRow=(t:Task)=>{const g=groupOf(t.bucket);return <Pressable key={taskKey(t)} accessibilityRole="button" accessibilityLabel={`打开任务：${t.title}`} onPress={()=>onOpen(t)} style={({pressed,hovered}:{pressed:boolean;hovered?:boolean})=>({flexDirection:'row',alignItems:'center',gap:10,paddingVertical:9,paddingHorizontal:10,borderRadius:8,backgroundColor:pressed||hovered?p.bg:'transparent'})}>
    <Text style={{color:groupColor(g,p),fontSize:12,fontWeight:'800',width:14,textAlign:'center'}}>{t.bucket==='blocked'?'×':t.bucket==='action'?'↗':groupIcons[g]}</Text>
    <View style={{flex:1,minWidth:0,gap:2}}><Text numberOfLines={1} style={{color:p.ink,fontSize:13,fontWeight:'600'}}>{t.summary&&t.summary!==t.reason?t.summary.replace(/\[([^\]\n]{1,160})\]\((https?:\/\/[^\s)]+)\)/g,'$1'):t.title}</Text><Text numberOfLines={1} style={{color:p.muted,fontSize:11}}>{[labels[t.bucket],t.hostLabel,projectName(t)].filter(Boolean).join(' · ')}</Text></View>
    <Text style={{color:p.muted,fontSize:12,fontVariant:['tabular-nums']}}>{age(t.updatedAt,now)}</Text>
  </Pressable>;};

  return <View style={{gap:16}}>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>
      {tile('needs','需要你处理',needs.length,blocked?`其中 ${blocked} 项执行受阻 · ${oldest(needs)}`:oldest(needs),'needs',()=>onShow({needs:true}))}
      {tile('review','等你验收',reviews.length,oldest(reviews),'review',()=>onShow({bucket:'review'}))}
      {tile('running','正在推进',running.length,running[0]?`最近活动 ${age(running[0].updatedAt,now)}`:'没有运行中的会话','running',()=>onShow({bucket:'running'}))}
      {tile('other','待梳理',count('other'),'状态不明确，需要你看一眼','other',()=>onShow({bucket:'unknown'}),'?')}
    </View>

    <View style={{flexDirection:'row',flexWrap:'wrap',gap:16,alignItems:'stretch'}}>
      <Card p={p} title="先处理这些" note="需要你决定、操作或受阻的任务，等得最久的排在前面" grow={3} basis={420}>
        {needs.length?<View style={{gap:2,marginHorizontal:-10}}>{needs.slice(0,6).map(queueRow)}</View>:<Text style={{color:p.muted,fontSize:13}}>没有等你介入的任务。</Text>}
        {needs.length>6&&<Pressable accessibilityRole="button" accessibilityLabel={`查看全部 ${needs.length} 项`} onPress={()=>onShow({needs:true})}><Text style={{color:p.accent,fontSize:12,fontWeight:'600'}}>查看全部 {needs.length} 项 ›</Text></Pressable>}
      </Card>
      <View style={{flexGrow:2,flexShrink:1,flexBasis:320,minWidth:0,gap:16}}>
        <Card p={p} title="已经等了多久" note="按最后更新时间计算；会话停下后没人处理，等待就会变长" grow={0}>
          <Legend groups={['needs','review']} p={p}/>
          <View style={{gap:4}}>{ageRows.map(r=>{const [n,rv]=r.parts.map(x=>x.value);return <StackRow key={r.label} label={r.label} parts={r.parts} max={ageMax} p={p} hover={setAgeHover} accessibility={`${r.label}：需要你 ${n} 项，等你验收 ${rv} 项`}/>;})}</View>
          <Readout text={ageHover} p={p}/>
        </Card>
        <Card p={p} grow={0} title="最近 24 小时" note={`按会话最后一次更新的时间统计，共 ${recent} 个会话有更新；同一会话只计最后一次`}>
          <View accessibilityLabel={`最近 24 小时每小时更新的会话数，最高 ${hourMax}`} style={{flexDirection:'row',alignItems:'flex-end',gap:3,height:96,borderBottomWidth:1,borderBottomColor:p.line}}>
            {hours.map(h=>{const text=`${clock(h.start)}–${clock(h.start+3600e3)} · ${h.n} 个会话`;return <Pressable key={h.start} accessibilityLabel={text} onHoverIn={()=>setActivityHover(text)} onHoverOut={()=>setActivityHover('')} onPress={()=>setActivityHover(text)} style={{flex:1,height:'100%',justifyContent:'flex-end'}}>
              <View style={{height:`${h.n?Math.max(h.n/hourMax*100,6):0}%` as `${number}%`,backgroundColor:p.accent,borderTopLeftRadius:4,borderTopRightRadius:4}}/>
            </Pressable>;})}
          </View>
          <View style={{flexDirection:'row',justifyContent:'space-between'}}>{['24 小时前','18 小时前','12 小时前','6 小时前','现在'].map(x=><Text key={x} style={{color:p.muted,fontSize:10}}>{x}</Text>)}</View>
          <Readout text={activityHover} p={p}/>
        </Card>
      </View>
    </View>

    <View style={{flexDirection:'row',flexWrap:'wrap',gap:16,alignItems:'stretch'}}>
      <Card p={p} title="按项目" note="未验收的任务，点击项目查看列表" grow={3} basis={420}>
        <Legend groups={order.filter(g=>open.some(t=>groupOf(t.bucket)===g))} p={p}/>
        {projectRows.length?<View style={{gap:4}}>{projectRows.map(([name,list])=>{const parts=order.map(group=>({group,value:list.filter(t=>groupOf(t.bucket)===group).length}));const text=`${name}：共 ${list.length} 项，${parts.filter(x=>x.value).map(x=>`${groupLabels[x.group]} ${x.value}`).join('，')}`;const first=list[0];return <StackRow key={name} label={name} parts={parts} max={projectMax} p={p} hover={setProjectHover} accessibility={text} onPress={name==='其他项目'||!first?undefined:()=>onShow({project:first.project||first.workspace})}/>;})}</View>:<Text style={{color:p.muted,fontSize:13}}>当前范围没有任务。</Text>}
        <Readout text={projectHover} p={p}/>
      </Card>
      <Card p={p} title="设备" note="每台主机最近 60 个会话" grow={2} basis={320}>
        <View style={{gap:8}}>{hostRows.map(({host,tasks:list})=>{const online=host.status==='online';const n=(g:Group)=>list.filter(t=>groupOf(t.bucket)===g).length;
          return <Pressable key={host.id} accessibilityRole="button" accessibilityLabel={`${host.label}，${hostStatus[host.status]}，需要你 ${n('needs')} 项`} onPress={host.id?()=>onShow({host:host.id}):undefined} style={({pressed})=>({borderWidth:1,borderColor:p.line,borderRadius:10,padding:12,gap:8,opacity:pressed?.7:1})}>
            <View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:8,height:8,borderRadius:4,backgroundColor:online?groupColor('review',p):host.status==='connecting'||host.status==='loading'||host.status==='cached'?groupColor('needs',p):p.muted}}/><Text numberOfLines={1} style={{flex:1,color:p.ink,fontSize:13,fontWeight:'600'}}>{host.label}</Text><Text style={{color:p.muted,fontSize:11}}>{hostStatus[host.status]}</Text></View>
            <View style={{flexDirection:'row',gap:14}}>{(['needs','review','running'] as Group[]).map(g=><Text key={g} style={{color:p.muted,fontSize:11}}><Text style={{color:p.ink,fontSize:15,fontWeight:'700',fontVariant:['tabular-nums']}}>{n(g)}</Text> {groupLabels[g]}</Text>)}</View>
          </Pressable>;})}</View>
      </Card>
    </View>

  </View>;
}
