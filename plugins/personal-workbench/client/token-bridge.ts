import type {PluginClientContext} from '@getpaseo/plugin/client';
import {tokenSnapshotRpc,tokenLiveRpc,type TokenSnapshot,type TokenLive,type TokenRange} from '../shared/tokens';
export type Clock={utcOffsetMinutes:number;timeZone?:string};
export interface TokenBridge{snapshot(input:Clock&{range:TokenRange}):Promise<TokenSnapshot>;live(input:Clock&{windowMinutes:30|60}):Promise<TokenLive>}
// All installed copies run in the app's JS realm. Each closure retains its own official host-scoped RPC.
// No credentials, transport internals, or new remote connections are shared.
const key=Symbol.for('personal-workbench.token-collectors.v1');
function registry():Map<string,TokenBridge>{const root=globalThis as typeof globalThis&{[key]?:Map<string,TokenBridge>};return root[key]??=new Map();}
export function collectorFor(hostId:string){return registry().get(hostId);}
export function registerCollector(hostId:string,bridge:TokenBridge){registry().set(hostId,bridge);return()=>{if(registry().get(hostId)===bridge)registry().delete(hostId);};}
export function connectCollector(client:PluginClientContext){let closed=false,remove=()=>{};const bridge:TokenBridge={snapshot:input=>client.rpc(tokenSnapshotRpc,input),live:input=>client.rpc(tokenLiveRpc,input)};void client.paseo.hosts.list().then(({self})=>{if(!closed)remove=registerCollector(self.serverId,bridge);}).catch(()=>{});return()=>{closed=true;remove();};}
