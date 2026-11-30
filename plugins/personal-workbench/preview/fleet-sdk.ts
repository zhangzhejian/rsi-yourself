import {emptyPreferences} from '../shared/views';
let preferences=emptyPreferences();
import {tokenSnapshot,tokenLive} from './token-fixtures';
import {registerCollector} from '../client/token-bridge';
// Browser-only host fixtures. Production plugin builds never alias the real SDK.
import {useEffect,useState} from 'react';
import {emptyAnnotation,classify,footer,type Task} from '../shared/model';
import {taskKey,type Observation} from '../shared/fleet';
const hosts=[{serverId:'local',label:'本机',status:'online'},{serverId:'remote-a',label:'开发服务器',status:'online'},{serverId:'remote-b',label:'测试服务器',status:'online'}];
const titles:Record<string,string>={local:'本机任务','remote-a':'开发机任务','remote-b':'测试机任务'};
const records=new Map<string,{version:number;annotation:ReturnType<typeof emptyAnnotation>}>();
const raw=(hostId:string)=>({id:'same-id',title:titles[hostId],cwd:'/repo',provider:'codex',status:'idle',updatedAt:'2026-11-30T01:00:00Z',lastUserMessageAt:'2026-11-30T00:00:00Z',attentionReason:'finished'});
function task(o:Observation):Task{const revision=o.hostId+'-round-1',record=records.get(JSON.stringify([o.hostId,o.id]))??{version:0,annotation:emptyAnnotation()};return {...o,revision,...record,...classify({...o,accepted:record.annotation.accepted}),summary:footer(o.reply)?.summary||''};}
function observation(hostId:string):Observation{const a=raw(hostId);return {hostId,hostLabel:hosts.find(h=>h.serverId===hostId)!.label,id:a.id,title:a.title,workspace:a.cwd,provider:a.provider,status:a.status,updatedAt:a.updatedAt,lastUserMessageAt:a.lastUserMessageAt,permission:false,error:false,background:false,reply:'【已完成】测试交付：尚未上线',source:'same-id · seq 2',warning:''};}
const rpc:Record<string,(input:any)=>Promise<any>>={
 'workbench.preferences.read':async()=>preferences,
 'workbench.preferences.write':async input=>{if(input.version!==preferences.version)throw Error('视图冲突');preferences={...input,version:input.version+1};return preferences;},
 'workbench.tokens.snapshot':async input=>{const ms=Number(new URLSearchParams(location.search).get('tokenDelay')??0);if(ms)await new Promise(r=>setTimeout(r,ms));return tokenSnapshot('local',input.range);},
 'workbench.tokens.live':async input=>{(window as any).__tokenLiveReads=((window as any).__tokenLiveReads??0)+1;return tokenLive('local',input.windowMinutes);},
 'workbench.board':async()=>({tasks:[task(observation('local'))],fetchedAt:new Date().toISOString(),truncated:false,warning:''}),
 'workbench.detail':async()=>task(observation('local')),
 'workbench.remote.read':async(o:Observation)=>task(o),
 'workbench.remote.save':async(input:any)=>{const key=JSON.stringify([input.observation.hostId,input.observation.id]);const current=records.get(key)?.version??0;if(current!==input.version)throw Error('记录冲突');records.set(key,{version:current+1,annotation:input.annotation});return task(input.observation);},
 'workbench.save':async(input:any)=>{records.set(taskKey({hostId:'local',id:input.id}),{version:input.version+1,annotation:input.annotation});return task(observation('local'));},
};
export function useRpc(contract:{name:string}){return rpc[contract.name];}
export function useHosts(){const [list,setList]=useState(hosts);useEffect(()=>{const update=(e:Event)=>{const {hostId,status}=(e as CustomEvent).detail;const h=hosts.find(h=>h.serverId===hostId);if(h)h.status=status;setList(hosts.map(h=>({...h})));};window.addEventListener('workbench:host-status',update);return()=>window.removeEventListener('workbench:host-status',update);},[]);return list;}
export function useSubscription(){return {status:'live' as const};}
export function getPaseoClient(hostId:string){if(hosts.find(h=>h.serverId===hostId)?.status!=='online')throw Error('主机离线');const a=raw(hostId);return {agents:{list:async(input:any)=>{if(hostId==='remote-a')await new Promise(r=>setTimeout(r,900));return {entries:[{agent:a}],pageInfo:{hasMore:false},...(input.subscribe?{subscription:{subscribe:()=>()=>{},release:async()=>{}}}:{})};},ref:()=>({refresh:async()=>({agent:a}),timeline:{refetch:async()=>{const counters=((window as any).__timelineReads??={});counters[hostId]=(counters[hostId]??0)+1;return {entries:[{seqStart:2,seqEnd:2,timestamp:a.updatedAt,item:{type:'assistant_message',text:observation(hostId).reply}}]};}}})}};}
export async function openExternalUrl(){}

const removeRemoteToken=registerCollector('remote-a',{snapshot:async input=>tokenSnapshot('remote-a',input.range),live:async input=>tokenLive('remote-a',input.windowMinutes)});
window.addEventListener('workbench:collector-remove',()=>removeRemoteToken());
