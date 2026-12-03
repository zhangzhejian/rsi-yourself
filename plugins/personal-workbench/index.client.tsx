import {connectCollector} from './client/token-bridge';
import type {PluginClientContext,PluginSidebarItemProps} from '@getpaseo/plugin/client';
import {SidebarRow} from '@getpaseo/plugin/client/ui';
import {Screen} from './client/screen';
import {FlowFooter} from './client/flow-footer';
function Sidebar({currentScreen,openScreen}:PluginSidebarItemProps){return <SidebarRow label="个人工作台" icon="LayoutDashboard" active={currentScreen?.screenId==='workbench'} onPress={()=>openScreen({screenId:'workbench'})}/>;}
export default function contribute(client:PluginClientContext){
  const cleanups=[connectCollector(client),client.addScreen({id:'workbench',title:'个人工作台',Component:Screen}),client.addSidebarHeaderItem({id:'workbench',title:'个人工作台',Component:Sidebar}),client.addSidebarFooterItem({id:'live-flow',title:'实时流速',Component:FlowFooter}),client.addCommandCenterItem({id:'open-workbench',title:'打开个人工作台',icon:'LayoutDashboard',context:'global',onSelect:ctx=>ctx.openScreen({screenId:'workbench'})})];
  return ()=>cleanups.forEach(fn=>fn());
}
