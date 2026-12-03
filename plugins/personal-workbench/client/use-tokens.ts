import {useEffect,useMemo,useRef,useState} from 'react';
import {AppState} from 'react-native';
import {useHosts,useRpc} from '@getpaseo/plugin/client';
import {tokenSnapshotRpc,tokenLiveRpc,type TokenSnapshot,type TokenLive,type TokenRange} from '../shared/tokens';
import {collectorFor} from './token-bridge';
import {startTokenPoller} from './token-poller';
export type DeviceTokens={id:string;label:string;status:'loading'|'ready'|'offline'|'missing'|'error';error?:string;snapshotError?:string;snapshot?:TokenSnapshot;live?:TokenLive;updatedAt?:string};
/** `snapshots:false` polls only the live lane (for compact readouts that never show history). */
export function useTokens(local:{id:string;label:string},range:TokenRange,windowMinutes:30|60,visible:boolean,{snapshots=true}:{snapshots?:boolean}={}){
 const listed=useHosts(),snapshot=useRpc(tokenSnapshotRpc),live=useRpc(tokenLiveRpc);
 const signature=JSON.stringify([...new Map([{serverId:local.id,label:local.label,status:'online'},...listed].map(h=>[h.serverId,h])).values()]);
 const hosts=useMemo(()=>JSON.parse(signature) as Array<{serverId:string;label:string;status:string}>,[signature]);
 const [data,setData]=useState<Record<string,DeviceTokens>>({}),[retry,setRetry]=useState(0),[foreground,setForeground]=useState(AppState.currentState!=='background'&&AppState.currentState!=='inactive');
 const runners=useRef(new Map<string,{key:string;stop:()=>void}>()),rpc=useRef({snapshot,live});rpc.current={snapshot,live};
 useEffect(()=>{const sub=AppState.addEventListener('change',s=>setForeground(s==='active'));return()=>sub.remove();},[]);
 useEffect(()=>()=>{for(const runner of runners.current.values())runner.stop();runners.current.clear();},[]);
 useEffect(()=>{
  const active=visible&&foreground,ids=new Set(hosts.map(h=>h.serverId));
  for(const [id,runner] of runners.current)if(!active||!ids.has(id)){runner.stop();runners.current.delete(id);}
  if(!active)return;
  const clock={utcOffsetMinutes:-new Date().getTimezoneOffset(),timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone};
  for(const host of hosts){
   const id=host.serverId,key=JSON.stringify([host,local.id,range,windowMinutes,retry,clock,snapshots]);
   if(runners.current.get(id)?.key===key)continue;
   runners.current.get(id)?.stop();
   const patch=(change:Partial<DeviceTokens>)=>setData(prev=>({...prev,[id]:{...prev[id],id,label:host.label,...change}}));
   if(host.status!=='online'){patch({status:'offline',error:'设备未连接，保留最后同步值'});runners.current.set(id,{key,stop:()=>{}});continue;}
   patch({status:'loading',error:undefined,snapshotError:undefined});
   const stop=startTokenPoller({snapshots,clock,range,windowMinutes,bridge:()=>id===local.id?rpc.current:collectorFor(id),
    onLive:value=>patch({live:value,status:'ready',error:undefined,updatedAt:new Date().toISOString()}),
    onSnapshot:value=>patch({snapshot:value,snapshotError:undefined}),
    onError:(lane,error)=>patch(lane==='snapshot'?{snapshotError:error}:{status:collectorFor(id)||id===local.id?'error':'missing',error})});
   runners.current.set(id,{key,stop});
  }
 },[signature,local.id,range,windowMinutes,visible,foreground,retry,snapshots]);
 return {devices:hosts.map(h=>data[h.serverId]??{id:h.serverId,label:h.label,status:'loading' as const}),refresh:()=>setRetry(n=>n+1),paused:!foreground};
}
