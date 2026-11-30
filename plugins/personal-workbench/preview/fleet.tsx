import {useEffect,useState} from 'react';
import {View,Text} from 'react-native';
import {Screen} from '../client/screen';
import type {PluginScreenProps} from '@getpaseo/plugin/client';
export function FleetPreview(){const [visible,setVisible]=useState(true);useEffect(()=>{const handler=(e:Event)=>setVisible((e as CustomEvent).detail);window.addEventListener('workbench:screen-visible',handler);return()=>window.removeEventListener('workbench:screen-visible',handler);},[]);return <View style={{flex:1}}><Text style={{padding:10,backgroundColor:'#FFF0D6'}}>多主机集成预览 · 三台模拟主机，复用正式 Screen 与 RemoteReader</Text>{visible&&<Screen host={{id:'local',label:'本机'}} theme={{colors:{surface0:new URLSearchParams(location.search).has('dark')?'#181824':'#FFFFFF'}} as PluginScreenProps['theme']} layout={{compact:false,platform:'web'}} params={{}} navigation={{openAgent:input=>{window.dispatchEvent(new CustomEvent('workbench:navigation',{detail:input}));},openWorkspace:()=>{}}}/>}</View>;}
