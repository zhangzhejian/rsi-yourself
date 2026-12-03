import {useState} from 'react';
import {Platform,Pressable,StyleSheet,Text,View,type TextStyle,type ViewStyle} from 'react-native';
import {taskKey} from '../shared/fleet';
import {labels,type Task} from '../shared/model';
import type {HostView} from '../shared/host';
import {age} from './board';
import {groupOf,type DashboardProps,type Group} from './dashboard';
import {useMotionEnabled} from './motion';
import {combineCost,combineLive,costNote,streamName,usd} from '../shared/tokens';
import type {DeviceTokens} from './use-tokens';

/** Supplied by the plugin screen; a hook, so polling lives exactly as long as the live panel is mounted. */
export type LiveTokenSource=()=>DeviceTokens[];
export const fmt=(n:number)=>n>=1e8?`${(n/1e8).toFixed(2)}亿`:n>=1e4?`${(n/1e4).toFixed(1)}万`:n.toLocaleString('zh-CN',{maximumFractionDigits:1});
const deviceState:Record<DeviceTokens['status'],string>={ready:'LIVE',loading:'连接中',offline:'离线',missing:'未接入',error:'读取失败'};

/** 30-minute oscilloscope of output tokens (10 s buckets) across every device that answered. */
function LiveFlow({source,motion}:{source:LiveTokenSource;motion:boolean}){
  const devices=source(),[hover,setHover]=useState('');
  const fresh=devices.filter(d=>d.status==='ready'&&d.live),live=combineLive(fresh.map(d=>d.live!),30);
  const peak=Math.max(1,...live.output),today=fresh.reduce((n,d)=>n+d.live!.today.total,0),cost=combineCost(fresh.map(d=>({label:d.label,live:d.live!}))),note=costNote(cost,fmt);
  const agents=fresh.flatMap(d=>d.live!.agents.map(a=>({...a,host:d.label}))).filter(a=>a.outputPerSec>0).sort((a,b)=>b.outputPerSec-a.outputPerSec).slice(0,3);
  const any=fresh.length>0,wave=c.chrome;
  return <Panel title="实时流速" code="STR-07">
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:20,alignItems:'flex-end'}}>
      <View style={{gap:2}}><Text style={{color:c.muted,fontSize:11,letterSpacing:1.5,fontFamily:mono}}>OUTPUT</Text><View style={{flexDirection:'row',alignItems:'baseline',gap:8}}><Text accessibilityLabel={`输出 ${any?fmt(live.rate):'无数据'} token 每秒`} style={{color:'#FFFFFF',fontSize:44,lineHeight:50,fontWeight:'800',fontVariant:['tabular-nums'],...glow(wave,18)}}>{any?fmt(live.rate):'—'}</Text><Text style={{color:c.muted,fontSize:12}}>tok/s · 近 60 秒平均</Text></View></View>
      {[['读入上下文',any?`${fmt(live.inputRate)} tok/s`:'—'],['调用',any?`${fmt(live.calls)} 次/分`:'—'],['今日合计',any?`${fmt(today)} tokens`:'—'],['今日花费',any&&cost.usd!==null?`≈ ${usd(cost.usd)}`:'—']].map(([k,v])=><View key={k} style={{gap:4}}><Text style={{color:c.dim,fontSize:11}}>{k}</Text><Text style={{color:c.ink,fontSize:16,fontWeight:'700',fontVariant:['tabular-nums']}}>{v}</Text></View>)}
    </View>
    {any&&!!note&&<Text style={{color:c.dim,fontSize:11}}>花费按 LiteLLM 公开价估算 · {note}</Text>}
    <View accessibilityLabel={any?`最近 30 分钟输出，每 10 秒峰值 ${fmt(peak)} tokens`:'没有已接入设备的实时数据'} style={{flexDirection:'row',alignItems:'flex-end',gap:1,height:96,borderBottomWidth:1,borderBottomColor:c.line}}>
      {live.output.map((v,i)=>{const at=new Date(live.start+i*10000);const text=`${at.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'})} · 10 秒输出 ${fmt(v)} tokens`;const last=i===live.output.length-1;
        return <Pressable key={i} accessibilityLabel={text} onHoverIn={()=>setHover(text)} onHoverOut={()=>setHover('')} onPress={()=>setHover(text)} style={{flex:1,height:'100%',justifyContent:'flex-end'}}>
          <View style={[{height:`${v?Math.max(v/peak*100,4):1}%` as `${number}%`,borderTopLeftRadius:2,borderTopRightRadius:2,backgroundColor:v?wave:c.line,opacity:v?.55+.45*(v/peak):1,...(v?halo(wave,6,.7):{})},motion&&last&&v?fx.breathe:null]}/>
        </Pressable>;})}
    </View>
    <View style={{flexDirection:'row',justifyContent:'space-between'}}>{['-30M','-20M','-10M','NOW'].map(x=><Text key={x} style={{color:c.dim,fontSize:10,fontFamily:mono}}>{x}</Text>)}</View>
    <Text accessibilityLiveRegion="polite" style={{color:hover?c.ink:c.dim,fontSize:11,minHeight:16}}>{hover||(any?'每 5 秒更新；悬停查看每 10 秒的输出量':'没有设备返回实时数据；请在 Token 用量页查看原因')}</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
      <View style={{flexGrow:1,flexBasis:260,gap:8}}>
        <Text style={{color:c.muted,fontSize:11,letterSpacing:1,fontFamily:mono}}>DEVICES</Text>
        {devices.map(d=>{const rate=d.status==='ready'&&d.live?d.live.now.outputPerSec:0,ready=d.status==='ready';return <View key={d.id} accessibilityLabel={`${d.label}：${deviceState[d.status]}${ready?`，输出 ${fmt(rate)} tok/s`:''}`} style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <View style={[{width:7,height:7,borderRadius:4,backgroundColor:ready?wave:c.dim,...(ready?halo(wave,6,1):{})},motion&&ready&&rate>0?fx.breathe:null]}/>
          <Text numberOfLines={1} style={{flex:1,color:ready?c.ink:c.muted,fontSize:12}}>{d.label}</Text>
          <Text style={{color:ready?c.ink:c.dim,fontSize:11,fontFamily:mono,fontVariant:['tabular-nums']}}>{ready?`${fmt(rate)} tok/s`:deviceState[d.status]}</Text>
        </View>;})}
      </View>
      <View style={{flexGrow:2,flexBasis:300,gap:8}}>
        <Text style={{color:c.muted,fontSize:11,letterSpacing:1,fontFamily:mono}}>TOP STREAMS</Text>
        {agents.length?agents.map(a=><View key={`${a.host}:${a.sessionId}`} style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <Text numberOfLines={1} style={{flex:1,color:c.ink,fontSize:12}}>{streamName(a)}<Text style={{color:c.dim}}> · {a.host}{a.model?` · ${a.model}`:''}</Text></Text>
          <Text style={{color:wave,fontSize:11,fontFamily:mono,fontVariant:['tabular-nums'],...glow(wave,6)}}>{fmt(a.outputPerSec)} tok/s</Text>
        </View>):<Text style={{color:c.dim,fontSize:12}}>当前没有正在输出的会话。</Text>}
      </View>
    </View>
  </Panel>;
}

/**
 * "指挥中心": a deliberately dark, neon variant of the dashboard. Same data and scope as Dashboard.
 * Its own surface in both app themes. Data colours validated (validate_palette.js, dark, surface #0E1324): all pass.
 */
const c={bg:'#0E1324',panel:'#141B33',line:'#243055',ink:'#E8ECFF',muted:'#8C96C0',dim:'#56608A',chrome:'#38D9F5'};
const color:Record<Group,string>={needs:'#E07B1F',review:'#12A594',running:'#5A84F2',other:'#4A5373'};
const name:Record<Group,string>={needs:'需要你',review:'等你验收',running:'正在推进',other:'其他'};
const order:Group[]=['needs','review','running','other'];
const mono=Platform.select({web:'ui-monospace, SFMono-Regular, Menlo, monospace',ios:'Menlo',default:'monospace'});
const glow=(tint:string,radius=12):TextStyle=>({textShadowColor:tint,textShadowRadius:radius,textShadowOffset:{width:0,height:0}});
const halo=(tint:string,radius=16,opacity=.55):ViewStyle=>({shadowColor:tint,shadowRadius:radius,shadowOpacity:opacity,shadowOffset:{width:0,height:0}});
const projectName=(t:Task)=>{const path=t.project||t.workspace;return path.split('/').filter(Boolean).at(-1)||path||'未归属项目';};
const web=Platform.OS==='web';
const fx=(web?StyleSheet.create({
  radar:{animationKeyframes:[{'0%':{transform:'rotate(0deg)'},'100%':{transform:'rotate(360deg)'}}],animationDuration:'6s',animationIterationCount:'infinite',animationTimingFunction:'linear'},
  pulse:{animationKeyframes:[{'0%':{transform:'scale(1)',opacity:.6},'100%':{transform:'scale(1.55)',opacity:0}}],animationDuration:'2.4s',animationIterationCount:'infinite',animationTimingFunction:'ease-out'},
  breathe:{animationKeyframes:[{'0%':{opacity:1},'50%':{opacity:.45},'100%':{opacity:1}}],animationDuration:'1.8s',animationIterationCount:'infinite',animationTimingFunction:'ease-in-out'},
  ticker:{animationKeyframes:[{'0%':{transform:'translateX(0)'},'100%':{transform:'translateX(-50%)'}}],animationDuration:'60s',animationIterationCount:'infinite',animationTimingFunction:'linear'},
} as never):{}) as Record<'radar'|'pulse'|'breathe'|'ticker',ViewStyle>;

function Panel({title,code,children,grow=1,basis}:{title:string;code:string;children:React.ReactNode;grow?:number;basis?:number}){
  return <View style={{flexGrow:grow,flexShrink:1,flexBasis:basis??'auto',minWidth:0,backgroundColor:c.panel,borderWidth:1,borderColor:c.line,borderRadius:14,padding:18,gap:14,overflow:'hidden'}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:c.chrome,...halo(c.chrome,6,.9)}}/><Text accessibilityRole="header" style={{color:c.ink,fontSize:13,fontWeight:'700',letterSpacing:.5}}>{title}</Text><Text style={{marginLeft:'auto',color:c.dim,fontSize:10,fontFamily:mono,letterSpacing:1.5}}>{code}</Text></View>
    {children}
  </View>;
}
function Legend(){return <View style={{flexDirection:'row',flexWrap:'wrap',gap:12}}>{order.map(g=><View key={g} style={{flexDirection:'row',alignItems:'center',gap:6}}><View style={{width:8,height:8,borderRadius:2,backgroundColor:color[g]}}/><Text style={{color:c.muted,fontSize:11}}>{name[g]}</Text></View>)}</View>;}

/** 72-tick ring; each tick takes the colour of the group whose share covers its angle. Radar line sweeps over it. */
function Gauge({counts,total,needs,motion}:{counts:Record<Group,number>;total:number;needs:number;motion:boolean}){
  const size=244,r=size/2-12,ticks=72;let acc=0;const bounds=order.map(g=>{acc+=counts[g];return [g,acc/(total||1)] as const;});
  const tickGroup=(i:number):Group|null=>{if(!total)return null;const at=(i+.5)/ticks;return bounds.find(([,end])=>at<=end)?.[0]??'other';};
  return <View accessibilityLabel={`进行中 ${total} 项：${order.map(g=>`${name[g]} ${counts[g]}`).join('，')}`} style={{width:size,height:size,alignSelf:'center'}}>
    <View style={{position:'absolute',left:14,top:14,width:size-28,height:size-28,borderRadius:size,borderWidth:1,borderColor:c.line}}/>
    <View style={{position:'absolute',left:44,top:44,width:size-88,height:size-88,borderRadius:size,borderWidth:1,borderColor:c.line,opacity:.6}}/>
    {Array.from({length:ticks},(_,i)=>{const g=tickGroup(i);return <View key={i} style={{position:'absolute',left:size/2-1.5,top:size/2-8,width:3,height:16,borderRadius:2,backgroundColor:g?color[g]:c.line,opacity:g?1:.5,transform:[{rotate:`${i*360/ticks}deg`},{translateY:-r}],...(g?halo(color[g],6,.8):{})}}/>;})}
    {motion&&<View pointerEvents="none" style={[{position:'absolute',left:0,top:0,width:size,height:size},fx.radar]}><View style={{position:'absolute',left:size/2-1,top:22,width:2,height:size/2-22,backgroundColor:c.chrome,opacity:.55,...halo(c.chrome,10,.9)}}/></View>}
    <View style={{position:'absolute',left:0,right:0,top:0,bottom:0,alignItems:'center',justifyContent:'center'}}>
      <Text style={{color:c.muted,fontSize:11,letterSpacing:2,fontFamily:mono}}>NEEDS YOU</Text>
      <Text style={{color:'#FFFFFF',fontSize:56,fontWeight:'800',lineHeight:64,fontVariant:['tabular-nums'],...glow(color.needs,22)}}>{needs}</Text>
      <Text style={{color:c.muted,fontSize:11}}>共 {total} 项进行中</Text>
    </View>
  </View>;
}

export function CommandCenter({tasks,hosts,now,onOpen,onShow,liveTokens}:DashboardProps){
  const motion=useMotionEnabled();const [hover,setHover]=useState('');
  const open=tasks.filter(t=>t.bucket!=='accepted');
  const counts=Object.fromEntries(order.map(g=>[g,open.filter(t=>groupOf(t.bucket)===g).length])) as Record<Group,number>;
  const needs=open.filter(t=>groupOf(t.bucket)==='needs').sort((a,b)=>a.updatedAt.localeCompare(b.updatedAt));
  const blocked=open.filter(t=>t.bucket==='blocked').length;
  const recent=[...tasks].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,12);
  const hours=Array.from({length:24},(_,i)=>{const end=now-(23-i)*3600e3,start=end-3600e3;return {start,n:tasks.filter(t=>{const at=Date.parse(t.updatedAt);return at>start&&at<=end;}).length};});
  const hourMax=Math.max(1,...hours.map(h=>h.n));
  const byProject=new Map<string,Task[]>();for(const t of open){const k=projectName(t);byProject.set(k,[...(byProject.get(k)??[]),t]);}
  const projects=[...byProject.entries()].sort((a,b)=>b[1].length-a[1].length||a[0].localeCompare(b[0])).slice(0,12);
  const projectMax=Math.max(1,...projects.map(([,v])=>v.length));
  const hostList:HostView[]=hosts.length?hosts:[{id:'',label:'本机',status:'online',sync:'live',error:'',updatedAt:''}];
  const hostTasks=(h:HostView)=>open.filter(t=>hosts.length?(t.hostId===h.id):true);
  const clock=new Date(now).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
  const week=7*86400e3;

  const stat=(g:Group,label:string,onPress:()=>void,sub:string)=><Pressable key={g} accessibilityRole="button" accessibilityLabel={`${label} ${counts[g]}`} onPress={onPress} style={({pressed})=>({flexGrow:1,flexShrink:1,flexBasis:'40%',minWidth:130,borderWidth:1,borderColor:c.line,borderRadius:12,padding:16,gap:8,backgroundColor:c.bg,opacity:pressed?.75:1})}>
    <Text style={{color:c.muted,fontSize:11,letterSpacing:.5}}>{label}</Text>
    <Text style={{color:c.ink,fontSize:40,lineHeight:46,fontWeight:'800',fontVariant:['tabular-nums'],...glow(color[g],16)}}>{counts[g]}</Text>
    <View style={{height:4,borderRadius:2,backgroundColor:c.line,overflow:'hidden'}}><View style={{width:`${open.length?counts[g]/open.length*100:0}%` as `${number}%`,height:4,borderRadius:2,backgroundColor:color[g],...halo(color[g],8,.9)}}/></View>
    <Text numberOfLines={1} style={{color:c.dim,fontSize:11}}>{sub}</Text>
  </Pressable>;

  return <View style={{backgroundColor:c.bg,borderRadius:18,borderWidth:1,borderColor:c.line,padding:18,gap:16,overflow:'hidden'}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'}}>
      <View style={[{width:8,height:8,borderRadius:4,backgroundColor:color.review,...halo(color.review,8,1)},motion?fx.breathe:null]}/>
      <Text style={{color:c.chrome,fontFamily:mono,fontSize:11,letterSpacing:3,...glow(c.chrome,8)}}>COMMAND CENTER</Text>
      <Text style={{color:c.dim,fontFamily:mono,fontSize:11,letterSpacing:1}}>· {hostList.filter(h=>h.status==='online').length}/{hostList.length} HOSTS ONLINE</Text>
      <Text style={{marginLeft:'auto',color:c.ink,fontFamily:mono,fontSize:13,letterSpacing:2,fontVariant:['tabular-nums']}}>{clock}</Text>
    </View>

    <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
      <Panel title="全局态势" code="SYS-01" grow={2} basis={300}>
        <Gauge counts={counts} total={open.length} needs={counts.needs} motion={motion}/>
        <Legend/>
      </Panel>
      <Panel title="关键指标" code="KPI-02" grow={3} basis={360}>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:10,flexGrow:1}}>
          {stat('needs','需要你处理',()=>onShow({needs:true}),blocked?`其中 ${blocked} 项受阻`:needs[0]?`最久 ${age(needs[0].updatedAt,now)}`:'没有等待')}
          {stat('review','等你验收',()=>onShow({bucket:'review'}),'核查后标记验收')}
          {stat('running','正在推进',()=>onShow({bucket:'running'}),'Agent 正在工作')}
          {stat('other','待梳理',()=>onShow({bucket:'unknown'}),'状态不明确')}
        </View>
        <Text style={{color:c.muted,fontSize:11,lineHeight:17}}>条形表示占全部进行中任务的比例。点击指标查看对应列表。</Text>
      </Panel>
    </View>

    {!!liveTokens&&<LiveFlow source={liveTokens} motion={motion}/>}

    <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
      <Panel title="等待雷达" code="QUE-03" grow={3} basis={380}>
        {needs.length?needs.slice(0,6).map(t=>{const wait=Math.min(1,(now-Date.parse(t.updatedAt))/week);const g=groupOf(t.bucket);return <Pressable key={taskKey(t)} accessibilityRole="button" accessibilityLabel={`打开任务：${t.title}，${labels[t.bucket]}，${age(t.updatedAt,now)}`} onPress={()=>onOpen(t)} style={({pressed})=>({gap:6,opacity:pressed?.7:1})}>
          <View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={[{width:7,height:7,borderRadius:4,backgroundColor:color[g],...halo(color[g],6,1)},motion&&t.bucket==='decision'?fx.breathe:null]}/><Text numberOfLines={1} style={{flex:1,color:c.ink,fontSize:13,fontWeight:'600'}}>{t.summary&&t.summary!==t.reason?t.summary.replace(/\[([^\]\n]{1,160})\]\((https?:\/\/[^\s)]+)\)/g,'$1'):t.title}</Text><Text style={{color:wait>.4?color.needs:c.muted,fontFamily:mono,fontSize:11}}>{age(t.updatedAt,now)}</Text></View>
          <View style={{height:3,borderRadius:2,backgroundColor:c.line}}><View style={{width:`${Math.max(wait*100,2)}%` as `${number}%`,height:3,borderRadius:2,backgroundColor:color[g],opacity:.35+wait*.65}}/></View>
          <Text numberOfLines={1} style={{color:c.dim,fontSize:11}}>{[labels[t.bucket],t.hostLabel,projectName(t)].filter(Boolean).join(' · ')}</Text>
        </Pressable>;}):<Text style={{color:c.muted,fontSize:13}}>没有等你介入的任务。</Text>}
        <Text style={{color:c.dim,fontSize:11}}>进度条为已等待时长，满格 = 7 天。</Text>
      </Panel>
      <Panel title="设备星图" code="NET-04" grow={2} basis={300}>
        <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-around',gap:18}}>
          {hostList.map(h=>{const list=hostTasks(h),online=h.status==='online',orbit=64,dots=list.slice(0,24);const n=list.filter(t=>groupOf(t.bucket)==='needs').length;
            return <Pressable key={h.id||'self'} accessibilityRole="button" accessibilityLabel={`${h.label}，${online?'在线':'未在线'}，${list.length} 项进行中，需要你 ${n} 项`} onPress={h.id?()=>onShow({host:h.id}):undefined} style={({pressed})=>({alignItems:'center',gap:8,width:150,opacity:pressed?.7:online?1:.55})}>
              <View style={{width:orbit*2+12,height:orbit*2+12}}>
                <View style={{position:'absolute',left:6,top:6,width:orbit*2,height:orbit*2,borderRadius:orbit,borderWidth:1,borderColor:c.line}}/>
                {online&&motion&&<View style={[{position:'absolute',left:orbit-22+6,top:orbit-22+6,width:44,height:44,borderRadius:22,borderWidth:2,borderColor:color.review},fx.pulse]}/>}
                {dots.map((t,i)=><View key={taskKey(t)} style={{position:'absolute',left:orbit+6-4,top:orbit+6-4,width:8,height:8,borderRadius:4,backgroundColor:color[groupOf(t.bucket)],transform:[{rotate:`${i*360/dots.length}deg`},{translateY:-orbit}],...halo(color[groupOf(t.bucket)],5,.9)}}/>)}
                <View style={{position:'absolute',left:orbit-22+6,top:orbit-22+6,width:44,height:44,borderRadius:22,backgroundColor:c.bg,borderWidth:2,borderColor:online?color.review:c.dim,alignItems:'center',justifyContent:'center',...(online?halo(color.review,12,.7):{})}}><Text style={{color:c.ink,fontSize:16,fontWeight:'800',fontVariant:['tabular-nums']}}>{n}</Text></View>
              </View>
              <Text numberOfLines={1} style={{color:c.ink,fontSize:12,fontWeight:'600',maxWidth:150}}>{h.label}</Text>
              <Text style={{color:online?color.review:c.muted,fontSize:10,fontFamily:mono,letterSpacing:1}}>{online?'ONLINE':h.status.toUpperCase()} · {list.length} 项</Text>
            </Pressable>;})}
        </View>
        <Text style={{color:c.dim,fontSize:11}}>中心数字为需要你处理的任务；轨道上每个点是一项进行中的任务（最多 24 个）。</Text>
      </Panel>
    </View>

    <View style={{flexDirection:'row',flexWrap:'wrap',gap:16}}>
      <Panel title="24 小时脉冲" code="PLS-05" grow={3} basis={380}>
        <View accessibilityLabel={`最近 24 小时每小时更新的会话数，最高 ${hourMax}`} style={{flexDirection:'row',alignItems:'flex-end',gap:3,height:110,borderBottomWidth:1,borderBottomColor:c.line}}>
          {hours.map((h,i)=>{const text=`${new Date(h.start).getHours()}:00 起 1 小时 · ${h.n} 个会话`;const last=i===hours.length-1;return <Pressable key={h.start} accessibilityLabel={text} onHoverIn={()=>setHover(text)} onHoverOut={()=>setHover('')} onPress={()=>setHover(text)} style={{flex:1,height:'100%',justifyContent:'flex-end'}}>
            <View style={[{height:`${h.n?Math.max(h.n/hourMax*100,6):2}%` as `${number}%`,borderTopLeftRadius:3,borderTopRightRadius:3,backgroundColor:h.n?color.running:c.line,...(h.n?halo(color.running,8,.8):{})},motion&&last&&h.n?fx.breathe:null]}/>
          </Pressable>;})}
        </View>
        <View style={{flexDirection:'row',justifyContent:'space-between'}}>{['-24H','-18H','-12H','-6H','NOW'].map(x=><Text key={x} style={{color:c.dim,fontSize:10,fontFamily:mono}}>{x}</Text>)}</View>
        <Text accessibilityLiveRegion="polite" style={{color:hover?c.ink:c.dim,fontSize:11,minHeight:16}}>{hover||'按会话最后一次更新时间统计；悬停查看每小时数值'}</Text>
      </Panel>
      <Panel title="项目热力" code="HMP-06" grow={2} basis={300}>
        <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
          {projects.length?projects.map(([p,list])=>{const share=list.length/projectMax,n=list.filter(t=>groupOf(t.bucket)==='needs').length,first=list[0];return <Pressable key={p} accessibilityRole="button" accessibilityLabel={`${p}：${list.length} 项进行中，需要你 ${n} 项`} onPress={()=>onShow({project:first.project||first.workspace})} style={({pressed})=>({flexGrow:1,flexBasis:96,minWidth:0,borderRadius:10,padding:10,gap:4,borderWidth:1,borderColor:n?color.needs:c.line,backgroundColor:`rgba(90,132,242,${(.08+share*.42).toFixed(2)})`,opacity:pressed?.7:1})}>
            <Text numberOfLines={1} style={{color:c.ink,fontSize:12,fontWeight:'600'}}>{p}</Text>
            <View style={{flexDirection:'row',alignItems:'baseline',gap:6}}><Text style={{color:c.ink,fontSize:20,fontWeight:'800',fontVariant:['tabular-nums']}}>{list.length}</Text>{!!n&&<Text style={{color:color.needs,fontSize:11,fontWeight:'700'}}>! {n}</Text>}</View>
          </Pressable>;}):<Text style={{color:c.muted,fontSize:13}}>当前范围没有任务。</Text>}
        </View>
        <Text style={{color:c.dim,fontSize:11}}>底色越亮任务越多；橙色边框与「! n」表示有需要你处理的任务。</Text>
      </Panel>
    </View>

    <View accessibilityLabel="最近更新" style={{borderTopWidth:1,borderTopColor:c.line,paddingTop:12,overflow:'hidden'}}>
      <View style={[{flexDirection:'row',gap:32,width:web&&motion?'200%':'100%',flexWrap:web&&motion?'nowrap':'wrap'},motion?fx.ticker:null]}>
        {(motion?[...recent,...recent]:recent.slice(0,4)).map((t,i)=><Text key={`${taskKey(t)}-${i}`} numberOfLines={1} style={{flexShrink:0,color:c.muted,fontSize:11,fontFamily:mono}}><Text style={{color:color[groupOf(t.bucket)]}}>● </Text>{age(t.updatedAt,now)} · {projectName(t)} · {labels[t.bucket]}</Text>)}
      </View>
    </View>
  </View>;
}
