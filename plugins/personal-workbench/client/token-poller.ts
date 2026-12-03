import type {TokenBridge,Clock} from './token-bridge';
import type {TokenRange,TokenLive,TokenSnapshot} from '../shared/tokens';
import {bounded} from './remote-reader';
/** One host, two independent lanes. A slow snapshot never locks live updates. */
export function startTokenPoller(options:{bridge:()=>TokenBridge|undefined;clock:Clock;range:TokenRange;windowMinutes:30|60;onLive:(value:TokenLive)=>void;onSnapshot:(value:TokenSnapshot)=>void;onError:(lane:'live'|'snapshot',error:string)=>void;intervalMs?:number;snapshots?:boolean}){
 let closed=false,liveBusy=false,snapshotBusy=false,lastSnapshot=0;
 async function readLive(){
  if(closed||liveBusy)return;const bridge=options.bridge();if(!bridge){options.onError('live','此设备未接入 Token 采集器；需要安装并启用个人工作台');return;}
  liveBusy=true;try{const value=await bounded(bridge.live({...options.clock,windowMinutes:options.windowMinutes}),25000);if(!closed)options.onLive(value);}catch{if(!closed)options.onError('live','实时读取失败，保留值不代表实时数据');}finally{liveBusy=false;}
 }
 async function readSnapshot(){
  if(closed||options.snapshots===false||snapshotBusy||Date.now()-lastSnapshot<30000)return;const bridge=options.bridge();if(!bridge)return;
  snapshotBusy=true;try{const value=await bounded(bridge.snapshot({...options.clock,range:options.range}),25000);if(!closed){lastSnapshot=value.coverage.backfill.done?Date.now():0;options.onSnapshot(value);}}catch{if(!closed)options.onError('snapshot','历史统计读取失败，稍后重试；实时速度独立更新');}finally{snapshotBusy=false;}
 }
 const tick=()=>{void readLive();void readSnapshot();};tick();const timer=setInterval(tick,options.intervalMs??5000);
 return ()=>{closed=true;clearInterval(timer);};
}
