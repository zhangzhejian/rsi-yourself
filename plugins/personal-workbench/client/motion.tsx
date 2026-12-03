import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,Platform,StyleSheet,Text,View,type ViewStyle} from 'react-native';
import type {Bucket} from '../shared/model';

// Shared foreground/accessibility subscriptions; loops do not install listeners per task.
const MotionContext=createContext(false);
const web=Platform.OS==='web';
/** True when loops may run: foreground, sync not paused, and the user has not asked for reduced motion. */
export const useMotionEnabled=()=>useContext(MotionContext);
export function MotionProvider({children,enabled=true}:{children:ReactNode;enabled?:boolean}){
  const [reduced,setReduced]=useState(true),[foreground,setForeground]=useState(AppState.currentState!=='background'&&AppState.currentState!=='inactive');
  useEffect(()=>{let alive=true;void AccessibilityInfo.isReduceMotionEnabled().then(value=>{if(alive)setReduced(value);}).catch(()=>{});const reduce=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);const app=AppState.addEventListener('change',value=>setForeground(value==='active'));return()=>{alive=false;reduce.remove();app.remove();};},[]);
  return <MotionContext.Provider value={enabled&&foreground&&!reduced}>{children}</MotionContext.Provider>;
}
const css=(web?StyleSheet.create({
  spin:{animationKeyframes:[{'0%':{transform:'rotate(0deg)'},'100%':{transform:'rotate(360deg)'}}],animationDuration:'1.1s',animationIterationCount:'infinite',animationTimingFunction:'linear'},
  ripple:{animationKeyframes:[{'0%':{transform:'scale(.65)',opacity:.55},'85%':{transform:'scale(2.2)',opacity:0},'100%':{transform:'scale(2.2)',opacity:0}}],animationDuration:'1.9s',animationIterationCount:'infinite',animationTimingFunction:'ease-out'},
  breathe:{animationKeyframes:[{'0%':{opacity:1},'50%':{opacity:.35},'100%':{opacity:1}}],animationDuration:'2s',animationIterationCount:'infinite',animationTimingFunction:'ease-in-out'},
  sweep:{animationKeyframes:[{'0%':{transform:'translateX(-110%)'},'100%':{transform:'translateX(390%)'}}],animationDuration:'1.8s',animationIterationCount:'infinite',animationTimingFunction:'ease-in-out'},
  flash:{animationKeyframes:[{'0%':{opacity:.2},'100%':{opacity:0}}],animationDuration:'1.3s',animationFillMode:'forwards',animationTimingFunction:'ease-out'},
  pop:{animationKeyframes:[{'0%':{transform:'scale(1.22)'},'55%':{transform:'scale(.97)'},'100%':{transform:'scale(1)'}}],animationDuration:'.4s',animationTimingFunction:'ease-out'},
} as never):{}) as Record<'spin'|'ripple'|'breathe'|'sweep'|'flash'|'pop',ViewStyle>;
function useCycle(duration:number,active:boolean){
  const value=useRef(new Animated.Value(0)).current;
  useEffect(()=>{if(web||!active){value.setValue(0);return;}const animation=Animated.loop(Animated.timing(value,{toValue:1,duration,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));animation.start();return()=>animation.stop();},[active,duration,value]);
  return value;
}
export function StatusMotion({bucket,color,size=16}:{bucket:Bucket;color:string;size?:number}){
  const active=useContext(MotionContext),running=bucket==='running',waiting=bucket==='decision'||bucket==='action',blocked=bucket==='blocked';
  const progress=useCycle(running?1100:waiting?1900:2000,active&&(running||waiting||blocked));
  const spin:ViewStyle={width:size-2,height:size-2,borderRadius:size,borderWidth:2,borderColor:color,borderTopColor:'transparent'};
  const icon=running?'▶':waiting?'!':blocked?'×':bucket==='accepted'?'✓':bucket==='review'?'◈':'?';
  return <View testID={`motion-${bucket}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:size,height:size,alignItems:'center',justifyContent:'center'}}>
    {waiting&&active&&(web?<View testID="attention-ripple" style={[{position:'absolute',width:size-3,height:size-3,borderRadius:size,backgroundColor:color},css.ripple]}/>:<Animated.View style={{position:'absolute',width:size-3,height:size-3,borderRadius:size,backgroundColor:color,opacity:progress.interpolate({inputRange:[0,1],outputRange:[.5,0]}),transform:[{scale:progress.interpolate({inputRange:[0,1],outputRange:[.65,2.2]})}]}}/>)}
    {running?(web?<View testID="running-spinner" style={[spin,active?css.spin:null]}/>:<Animated.View style={[spin,{transform:[{rotate:progress.interpolate({inputRange:[0,1],outputRange:['0deg','360deg']})}]}]}/>):web?<View style={blocked&&active?css.breathe:undefined}><Text style={{fontWeight:'800',fontSize:size-2,color}}>{icon}</Text></View>:<Animated.View style={{opacity:blocked&&active?progress.interpolate({inputRange:[0,.5,1],outputRange:[1,.35,1]}):1}}><Text style={{fontWeight:'800',fontSize:size-2,color}}>{icon}</Text></Animated.View>}
  </View>;
}
export function ActivityTrack({color,background}:{color:string;background:string}){
  const active=useContext(MotionContext),progress=useCycle(1800,active),[width,setWidth]=useState(0);
  const segment:ViewStyle={height:3,width:'28%',borderRadius:3,backgroundColor:color};
  return <View testID="activity-track" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{height:3,overflow:'hidden',borderRadius:3,backgroundColor:background}}>
    {web?<View style={[segment,active?css.sweep:null]}/>:<Animated.View style={[segment,{transform:[{translateX:active?progress.interpolate({inputRange:[0,1],outputRange:[-.28*width,width]}):0}]}]}/>}
  </View>;
}
/** Effects follow semantic values, never poll timestamps. Initial loads stay quiet. */
function useChange(signal:string){const previous=useRef(signal),[change,setChange]=useState(0);useEffect(()=>{if(signal!==previous.current){previous.current=signal;setChange(n=>n+1);}},[signal]);return change;}
export function ChangeFlash({signal,color}:{signal:string;color:string}){
  const change=useChange(signal),active=useContext(MotionContext),value=useRef(new Animated.Value(0)).current;
  useEffect(()=>{if(web||!active||!change)return;value.setValue(.2);const effect=Animated.timing(value,{toValue:0,duration:1300,useNativeDriver:true,isInteraction:false});effect.start();return()=>effect.stop();},[change,active,value]);
  if(!active||!change)return null;
  const style:ViewStyle={position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:color,pointerEvents:'none'};
  return web?<View key={change} testID="change-flash" style={[style,css.flash]}/>:<Animated.View style={[style,{opacity:value}]}/>;
}
export function CountMotion({value,children}:{value:number;children:ReactNode}){
  const change=useChange(String(value)),active=useContext(MotionContext),scale=useRef(new Animated.Value(1)).current;
  useEffect(()=>{if(web||!active||!change)return;scale.setValue(1.22);const effect=Animated.spring(scale,{toValue:1,tension:140,friction:8,useNativeDriver:true,isInteraction:false});effect.start();return()=>effect.stop();},[change,active,scale]);
  return web?<View key={change} testID="count-motion" style={active&&change?css.pop:undefined}>{children}</View>:<Animated.View style={{transform:[{scale:active?scale:1}]}}>{children}</Animated.View>;
}
