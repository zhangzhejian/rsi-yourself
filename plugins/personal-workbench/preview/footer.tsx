import {useState,type ComponentType} from 'react';
import {Text,View} from 'react-native';
import type {PluginPopoverProps,PluginSidebarItemProps} from '@getpaseo/plugin/client';
import {FlowFooter} from '../client/flow-footer';
/** Sidebar footer preview: production FlowFooter, fleet SDK mock (local + remote-a collectors, remote-b missing). */
const theme={colors:{surface0:'#1B1C21',surface1:'#202127',surface2:'#26272E',border:'#34353D',foreground:'#E6E7EC',foregroundMuted:'#9A9CA8',accent:'#3FB27F',accentForeground:'#0D1F16',statusSuccess:'#3FB27F',statusWarning:'#D9A43B',statusDanger:'#E5484D'}};
export function FooterPreview(){
 const [Popover,setPopover]=useState<ComponentType<PluginPopoverProps>|null>(null),[opened,setOpened]=useState('');
 const base={theme,host:{id:'local',label:'本机'},layout:{compact:false,platform:'web' as const}};
 return <View style={{flex:1,backgroundColor:'#141519',flexDirection:'row'}}>
  <View style={{width:280,backgroundColor:theme.colors.surface0,borderRightWidth:1,borderRightColor:theme.colors.border,padding:10,justifyContent:'flex-end',gap:6}}>
   {Popover&&<View testID="footer-popover" style={{backgroundColor:theme.colors.surface2,borderRadius:10,borderWidth:1,borderColor:theme.colors.border}}><Popover {...base} close={()=>setPopover(null)} openScreen={input=>setOpened(input.screenId)}/></View>}
   <Text style={{color:theme.colors.foregroundMuted,fontSize:11,paddingHorizontal:10}}>底部</Text>
   <FlowFooter {...(base as unknown as PluginSidebarItemProps)} currentScreen={null} openScreen={()=>{}} openPopover={C=>setPopover(()=>C)}/>
   {!!opened&&<Text style={{color:theme.colors.foregroundMuted,fontSize:11,paddingHorizontal:10}}>已请求打开：{opened}</Text>}
  </View>
 </View>;
}
