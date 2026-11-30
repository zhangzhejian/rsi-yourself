import type {PluginServerContext} from '@getpaseo/plugin/server';
import {join} from 'node:path';
import {TokenStore,buildTokenLive} from './vendor/token-core.js';
import {tokenSnapshotRpc,tokenLiveRpc,snapshotSchema,liveSchema} from '../shared/tokens';
/** Start independent ingestion at plugin activation, before the Token page opens. */
export function registerTokens(server:PluginServerContext,home:string){
 const store=new TokenStore({directory:join(home,'plugin-data','personal-workbench','tokens')});
 const get=()=>store;
 server.handle(tokenSnapshotRpc,async(input,{paseo})=>{const s=get();void s.discover(paseo);return snapshotSchema.parse(await s.read(input,paseo));});
 server.handle(tokenLiveRpc,async(input)=>{const s=get();await s.initialized;return liveSchema.parse(buildTokenLive(s.data,{...input,detail:'full'},Date.now(),s.directory));});
 return ()=>{void store?.close();};
}
