import {replyReceiptReadRpc,replyReceiptClaimRpc,replyReceiptSentRpc} from '../shared/rpc';
import {createReplyApi} from './reply-api';
import {preferencesReadRpc,preferencesWriteRpc} from '../shared/rpc';
import {sessionCache} from './session-cache';
import {useEffect,useMemo,useRef,useState} from 'react';
import {AppState,View,Text,Pressable} from 'react-native';
import {TokenScreen} from './token-board';
import {useTokens} from './use-tokens';
import {getPaseoClient,useHosts,openExternalUrl,useRpc,useSubscription,type PluginScreenProps} from '@getpaseo/plugin/client';
import {boardRpc,saveRpc,detailRpc,changesRpc,remoteReadRpc,remoteSaveRpc} from '../shared/rpc';
import type {Board} from '../shared/model';
import {mergeBoards,taskKey,type HostView} from '../shared/fleet';
import {BoardView,dark,light} from './board';
import {refreshQueue} from './refresh-queue';
import {RemoteReader,bounded} from './remote-reader';
import type {Dispatch,SetStateAction,MutableRefObject} from 'react';
function TaskScreen(props:PluginScreenProps){
 const get=useRpc(boardRpc),write=useRpc(saveRpc),detail=useRpc(detailRpc),hydrate=useRpc(remoteReadRpc),writeRemote=useRpc(remoteSaveRpc);
 const readPreferences=useRpc(preferencesReadRpc),writePreferences=useRpc(preferencesWriteRpc);
 const preferences=useMemo(()=>({read:()=>readPreferences({}),write:writePreferences}),[readPreferences,writePreferences]);
 const receiptRead=useRpc(replyReceiptReadRpc),receiptClaim=useRpc(replyReceiptClaimRpc),receiptSent=useRpc(replyReceiptSentRpc);
 const listed=useHosts();
 const signature=JSON.stringify([...new Map([{serverId:props.host.id,label:props.host.label,status:'online'},...listed].map(h=>[h.serverId,h])).values()].sort((a,b)=>a.serverId.localeCompare(b.serverId)));
 const hosts=useMemo(()=>JSON.parse(signature) as Array<{serverId:string;label:string;status:string}>,[signature]);
 const hostsRef=useRef(hosts);hostsRef.current=hosts;
 const cache=useMemo(()=>sessionCache(props.host.id),[props.host.id]);
 const [boards,setBoards]=useState<Record<string,Board>>(()=>cache.read(hosts.map(h=>h.serverId))),[views,setViews]=useState<Record<string,HostView>>(()=>Object.fromEntries(Object.entries(cache.read(hosts.map(h=>h.serverId))).map(([id,b])=>[id,{id,label:hosts.find(h=>h.serverId===id)?.label??id,status:'cached',sync:'polling',error:'显示上次缓存，正在后台核对最新状态',updatedAt:b.fetchedAt}]))),[error,setError]=useState('');
 useEffect(()=>{cache.write(boards);},[cache,boards]);
 const [foreground,setForeground]=useState(AppState.currentState!=='background'&&AppState.currentState!=='inactive'),[retry,setRetry]=useState(0);
 const requests=useRef(new Map<string,()=>void>()),generations=useRef(new Map<string,number>());
 const reader=useMemo(()=>new RemoteReader(hydrate,cache.observations),[hydrate,cache]);
 const subscription=useSubscription(changesRpc,{enabled:foreground,retry,host:props.host.id},()=>requests.current.forEach(request=>request()));
 const live=subscription.status==='live';
 useEffect(()=>{const sub=AppState.addEventListener('change',state=>setForeground(state==='active'));return()=>sub.remove();},[]);

 useEffect(()=>{if(!foreground||!['closed','error'].includes(subscription.status))return;const timer=setTimeout(()=>setRetry(n=>n+1),3000);return()=>clearTimeout(timer);},[foreground,subscription.status,retry]);
 const activeViews=hosts.map(host=>views[host.serverId]??{id:host.serverId,label:host.label,status:'loading' as const,sync:'polling' as const,error:'',updatedAt:''});
 const board=mergeBoards(activeViews,boards);
 function requireHost(id:string){const host=hostsRef.current.find(h=>h.serverId===id);if(!host||host.status!=='online')throw new Error('来源主机已离线，恢复连接后再操作');return host;}
 const replyApi=createReplyApi(id=>{requireHost(id);return getPaseoClient(id);},async task=>{const hostId=task.hostId??props.host.id,host=requireHost(hostId);const next=hostId===props.host.id?await detail({id:task.id}):await reader.detail(getPaseoClient(hostId),{id:hostId,label:host.label},task.id);return {...next,hostId,hostLabel:host.label,stale:false};},()=>requests.current.forEach(request=>request()),{read:receiptRead,claim:(identity,text)=>receiptClaim({...identity,text}),sent:async(identity,messageId)=>{await receiptSent({...identity,messageId});}});
 // Live token flow for the command center; polling starts when it mounts and stops when it unmounts.
 const liveTokens=useMemo(()=>{const local={id:props.host.id,label:props.host.label};return function useLiveTokens(){return useTokens(local,'7d',30,true).devices;};},[props.host.id,props.host.label]);
 const palette=parseInt(props.theme.colors.surface0.replace('#','').slice(0,2),16)<128?dark:light;
 const syncState=!foreground?'paused':activeViews.some(h=>h.status==='error'||h.status==='offline')?'fallback':activeViews.some(h=>h.status==='loading'||h.status==='connecting')?'connecting':activeViews.every(h=>h.sync==='live')?'live':'fallback';
 return <>{hosts.map(host=><HostSync key={host.serverId} host={host} cached={!!boards[host.serverId]} local={host.serverId===props.host.id} live={host.serverId===props.host.id&&live} foreground={foreground} get={get} reader={reader} requests={requests} generations={generations} setBoards={setBoards} setViews={setViews}/>)}<BoardView liveTokens={liveTokens} replyApi={replyApi} preferences={preferences} board={board} loading={activeViews.some(h=>h.status==='loading')} error={error} palette={palette} syncState={syncState}
  refresh={()=>requests.current.forEach(request=>request())}
  detail={async(id,hostId=props.host.id)=>{const host=requireHost(hostId);const task=hostId===props.host.id?await detail({id}):await reader.detail(getPaseoClient(hostId),{id:hostId,label:host.label},id);return {...task,hostId,hostLabel:host.label,stale:false};}}
  save={async(task,annotation)=>{
   const hostId=task.hostId??props.host.id,host=requireHost(hostId);generations.current.set(hostId,(generations.current.get(hostId)??0)+1);
   let next;
   if(hostId===props.host.id)next=await write({id:task.id,revision:task.revision,version:task.version,annotation});
   else{
    const observation=await reader.observation(getPaseoClient(hostId),{id:hostId,label:host.label},task.id);requireHost(hostId);
    const input={observation:{...observation,decisionContext:undefined},revision:task.revision,version:task.version,annotation};
    if(JSON.stringify(input).length>32000)throw new Error('记录超过单次传输大小，请缩短证据或结果文本后保存');
    next={...await writeRemote(input),decisionContext:observation.decisionContext};
   }
   const scoped={...next,hostId,hostLabel:host.label,stale:false};
   setBoards(prev=>prev[hostId]?{...prev,[hostId]:{...prev[hostId],tasks:prev[hostId].tasks.map(t=>taskKey(t)===taskKey(scoped)?scoped:t)}}:prev);
   requests.current.get(hostId)?.();return scoped;
  }}
  openAgent={(id,hostId=props.host.id)=>{try{requireHost(hostId);props.navigation?.openAgent({agentId:id,serverId:hostId});}catch(e){setError(e instanceof Error?e.message:String(e));}}}
  openLink={url=>void openExternalUrl(url).catch(e=>setError(String(e)))}/></>;
}

export function Screen(props:PluginScreenProps){
 const [page,setPage]=useState<'tasks'|'tokens'>('tasks');const p=parseInt(props.theme.colors.surface0.replace('#','').slice(0,2),16)<128?dark:light;
 return <View style={{flex:1,backgroundColor:p.bg}}><View style={{flexDirection:'row',gap:4,paddingHorizontal:12,paddingVertical:6,borderBottomWidth:1,borderColor:p.line,backgroundColor:p.panel}}>{(['tasks','tokens'] as const).map((key,i)=><Pressable key={key} accessibilityRole="button" accessibilityLabel={['工作收件箱页面','Token 用量页面'][i]} accessibilityState={{selected:page===key}} onPress={()=>setPage(key)} style={{paddingVertical:6,paddingHorizontal:14,borderRadius:7,backgroundColor:page===key?p.tint:'transparent'}}><Text style={{color:page===key?p.accent:p.muted,fontSize:13,fontWeight:page===key?'700':'500'}}>{['工作收件箱','Token 用量'][i]}</Text></Pressable>)}</View><View style={{flex:1,display:page==='tasks'?'flex':'none'}}><TaskScreen key={props.host.id} {...props}/></View><View style={{flex:1,display:page==='tokens'?'flex':'none'}}><TokenScreen local={props.host} p={p} visible={page==='tokens'} openAgent={(id,hostId)=>props.navigation?.openAgent({agentId:id,serverId:hostId})}/></View></View>;
}

type Host={serverId:string;label:string;status:string};
function HostSync({host,cached,local,live,foreground,get,reader,requests,generations,setBoards,setViews}:{host:Host;cached:boolean;local:boolean;live:boolean;foreground:boolean;get:(input:{})=>Promise<Board>;reader:RemoteReader;requests:MutableRefObject<Map<string,()=>void>>;generations:MutableRefObject<Map<string,number>>;setBoards:Dispatch<SetStateAction<Record<string,Board>>>;setViews:Dispatch<SetStateAction<Record<string,HostView>>>}){
 const hasBoard=useRef(cached);hasBoard.current=cached;
 useEffect(()=>{
  if(!foreground){setViews(previous=>previous[host.serverId]?{...previous,[host.serverId]:{...previous[host.serverId],sync:'paused'}}:previous);return;}
  let disposed=false;const cleanup:Array<()=>void>=[];
   const id=host.serverId,connected=host.status==='online';
   setViews(prev=>({...prev,[id]:{id,label:host.label,status:connected?(prev[id]?.status==='online'?'online':hasBoard.current?'cached':'loading'):host.status==='connecting'?'connecting':host.status==='error'?'error':'offline',sync:local&&live?'live':'polling',error:connected?(hasBoard.current?'显示上次缓存，正在后台核对最新状态':''):host.status==='connecting'?'Paseo 正在连接此主机；工作台等待连接建立':'Paseo 尚未连接此主机；请先在主机列表检查连接',updatedAt:prev[id]?.updatedAt??''}}));
   if(!connected)return;
   let source:ReturnType<typeof getPaseoClient>|undefined;
   let owned:Awaited<ReturnType<ReturnType<typeof getPaseoClient>['agents']['list']>>['subscription'];
   let attaching=false,lastSuccess=0,settled=hasBoard.current;const observed=new Map<string,string>();
   const setSync=(sync:'live'|'polling')=>{if(!disposed)setViews(prev=>prev[id]?{...prev,[id]:{...prev[id],sync}}:prev);};
   const queue=refreshQueue(async()=>{
    const generation=generations.current.get(id)??0;
    try{
     if(!local&&!source)source=getPaseoClient(id);
     const publish=(board:Board)=>{if(disposed||generation!==(generations.current.get(id)??0))return;setBoards(prev=>({...prev,[id]:{...board,tasks:board.tasks.map(t=>({...t,hostId:id,hostLabel:host.label,stale:false}))}}));setViews(prev=>({...prev,[id]:{...prev[id],id,label:host.label,status:'online',error:'',updatedAt:board.fetchedAt}}));};
     const board=local?await bounded(get({}),45000):await reader.board(source!,{id,label:host.label},()=>disposed,settled?undefined:publish);
     if(disposed||generation!==(generations.current.get(id)??0))return;publish(board);lastSuccess=Date.now();settled=true;
    }catch(e){lastSuccess=0;if(!disposed)setViews(prev=>({...prev,[id]:{...prev[id],status:'error',error:e instanceof Error?e.message:String(e)}}));}
   },350);
   requests.current.set(id,queue.request);queue.request();cleanup.push(()=>{queue.dispose();requests.current.delete(id);});
   // Remote directory events work without installing this plugin on the remote host.
   async function attach(){
    if(local||owned||attaching||disposed)return;attaching=true;
    try{
     source??=getPaseoClient(id);
     const result=await source.agents.list({filter:{includeArchived:false},sort:[{key:'updated_at',direction:'desc'}],page:{limit:60},subscribe:{},timeout:10000});
     if(disposed){await result.subscription.release();return;}
     owned=result.subscription;
     owned.subscribe({snapshot:()=>queue.request(),update:message=>{if(message.type==='agent_update'&&message.payload.kind==='upsert'){const a=message.payload.agent;const fingerprint=JSON.stringify([a.status,a.title,a.lastUserMessageAt,a.attentionTimestamp,a.attentionReason,a.pendingPermissions,a.backgroundWork,a.archivedAt,a.lastError]);if(observed.get(a.id)===fingerprint)return;observed.set(a.id,fingerprint);if(observed.size>300)observed.delete(observed.keys().next().value!);}queue.request();},error:()=>{setSync('polling');const old=owned;owned=undefined;void old?.release().catch(()=>{});}});
     setSync('live');queue.request();
    }catch{setSync('polling');}finally{attaching=false;}
   }
   void attach();
   const timer=setInterval(()=>{if(local||!owned||Date.now()-lastSuccess>=30000)queue.request();void attach();},local&&live?30000:5000);
   cleanup.push(()=>{clearInterval(timer);void owned?.release().catch(()=>{});});
  return()=>{disposed=true;cleanup.forEach(fn=>fn());};
 },[host.serverId,host.label,host.status,foreground,local,get,reader,live]);
 return null;
}
