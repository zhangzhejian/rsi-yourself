import type {ReactNode} from 'react';
import {Pressable,Text,View} from 'react-native';
/** Preview stand-in for @getpaseo/plugin/client/ui: a plain row, enough to check layout and wiring. */
export function SidebarRow({label,onPress,trailing,active}:{label?:string;onPress():void;trailing?:ReactNode;active?:boolean;icon?:unknown;id?:string}){
 return <View style={{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:10,paddingVertical:8,borderRadius:8,backgroundColor:active?'#2A2D3A':'transparent'}}><Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{flex:1}}><Text style={{color:'#D8DAE5',fontSize:13}}>◔  {label}</Text></Pressable>{trailing}</View>;
}
export const SidebarSeparator=()=><View style={{height:1,backgroundColor:'#2A2D3A'}}/>;
