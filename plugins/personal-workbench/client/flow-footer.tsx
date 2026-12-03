import {Pressable,Text,View} from 'react-native';
import type {PluginPopoverProps,PluginSidebarItemProps} from '@getpaseo/plugin/client';
import {SidebarRow} from '@getpaseo/plugin/client/ui';
import {combineCost,combineLive,costNote,streamName,usd} from '../shared/tokens';
import {useTokens,type DeviceTokens} from './use-tokens';
import {fmt} from './command-center';

type Theme=PluginSidebarItemProps['theme'];
const state:Record<DeviceTokens['status'],string>={ready:'实时',loading:'连接中',offline:'离线',missing:'未接入',error:'读取失败'};

/** Live lane only: no 7-day snapshot reads from a sidebar row. Stops when the app is in the background. */
function useFlow(host:{id:string;label:string}){
  const devices=useTokens(host,'7d',30,true,{snapshots:false}).devices;
  const fresh=devices.filter(d=>d.status==='ready'&&d.live);
  return {devices,fresh,live:combineLive(fresh.map(d=>d.live!),30),today:fresh.reduce((n,d)=>n+d.live!.today.total,0),cost:combineCost(fresh.map(d=>({label:d.label,live:d.live!})))};
}

/** Last five minutes (30 × 10 s), scaled to its own peak. */
function Spark({values,theme}:{values:number[];theme:Theme}){
  const recent=values.slice(-30),peak=Math.max(1,...recent);
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{flexDirection:'row',alignItems:'flex-end',gap:1,height:14,width:89}}>
    {recent.map((v,i)=><View key={i} style={{width:2,height:v?Math.max(2,v/peak*14):1,borderRadius:1,backgroundColor:v?theme.colors.accent:theme.colors.border}}/>)}
  </View>;
}

export function FlowFooter({host,theme,openPopover}:PluginSidebarItemProps){
  const {devices,fresh,live}=useFlow(host);
  const loading=!fresh.length&&devices.some(d=>d.status==='loading');
  const label=fresh.length?`实时 ${fmt(live.rate)} tok/s`:loading?'实时流速 · 连接中':'实时流速 · 无数据';
  return <SidebarRow icon="Activity" label={label} onPress={()=>openPopover(FlowPopover)} trailing={fresh.length?<Spark values={live.output} theme={theme}/>:undefined}/>;
}

function FlowPopover({host,theme,close,openScreen}:PluginPopoverProps){
  const {devices,fresh,live,today,cost}=useFlow(host),c=theme.colors,any=fresh.length>0;
  const agents=fresh.flatMap(d=>d.live!.agents.map(a=>({...a,host:d.label}))).filter(a=>a.outputPerSec>0).sort((a,b)=>b.outputPerSec-a.outputPerSec).slice(0,3);
  const muted={color:c.foregroundMuted,fontSize:11};
  return <View style={{padding:14,gap:12,minWidth:260,maxWidth:340}}>
    <View style={{gap:2}}>
      <Text style={muted}>输出速度 · 近 60 秒平均</Text>
      <Text accessibilityLabel={`输出 ${any?fmt(live.rate):'无数据'} token 每秒`} style={{color:c.foreground,fontSize:28,fontWeight:'800',fontVariant:['tabular-nums']}}>{any?fmt(live.rate):'—'} <Text style={{fontSize:12,fontWeight:'500',color:c.foregroundMuted}}>tok/s</Text></Text>
      <Text style={muted}>读入 {any?fmt(live.inputRate):'—'} tok/s · 调用 {any?fmt(live.calls):'—'} 次/分 · 今日 {any?fmt(today):'—'} tokens</Text>
    </View>
    {any&&<View style={{gap:2,borderTopWidth:1,borderTopColor:c.border,paddingTop:10}}>
      <Text style={muted}>今日花费 · 按 LiteLLM 公开价估算</Text>
      <Text accessibilityLabel={`今日花费约 ${cost.usd===null?'暂无价格':usd(cost.usd)}`} style={{color:c.foreground,fontSize:20,fontWeight:'700',fontVariant:['tabular-nums']}}>{cost.usd===null?'—':`≈ ${usd(cost.usd)}`}</Text>
      {!!costNote(cost,fmt)&&<Text style={muted}>{costNote(cost,fmt)}</Text>}
    </View>}
    <View style={{gap:6}}>{devices.map(d=>{const ready=d.status==='ready'&&!!d.live;return <View key={d.id} accessibilityLabel={`${d.label}：${state[d.status]}${ready?`，${fmt(d.live!.now.outputPerSec)} tok/s`:''}`} style={{flexDirection:'row',alignItems:'center',gap:8}}>
      <View style={{width:7,height:7,borderRadius:4,backgroundColor:ready?c.statusSuccess:d.status==='loading'?c.statusWarning:c.border}}/>
      <Text numberOfLines={1} style={{flex:1,color:c.foreground,fontSize:12}}>{d.label}</Text>
      <Text style={{color:ready?c.foreground:c.foregroundMuted,fontSize:11,fontVariant:['tabular-nums']}}>{ready?`${fmt(d.live!.now.outputPerSec)} tok/s`:state[d.status]}</Text>
    </View>;})}</View>
    {!!agents.length&&<View style={{gap:4,borderTopWidth:1,borderTopColor:c.border,paddingTop:10}}><Text style={muted}>输出最快的会话</Text>{agents.map(a=><View key={`${a.host}:${a.sessionId}`} style={{flexDirection:'row',gap:8}}><Text numberOfLines={1} style={{flex:1,color:c.foreground,fontSize:12}}>{streamName(a)}</Text><Text style={{color:c.foregroundMuted,fontSize:11,fontVariant:['tabular-nums']}}>{fmt(a.outputPerSec)} tok/s</Text></View>)}</View>}
    <Pressable accessibilityRole="button" accessibilityLabel="打开个人工作台" onPress={()=>{close();openScreen({screenId:'workbench'});}} style={({pressed})=>({alignSelf:'flex-start',paddingHorizontal:12,paddingVertical:7,borderRadius:8,backgroundColor:c.accent,opacity:pressed?.75:1})}><Text style={{color:c.accentForeground,fontSize:12,fontWeight:'600'}}>打开个人工作台</Text></Pressable>
  </View>;
}
