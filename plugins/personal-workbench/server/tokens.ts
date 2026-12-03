import type {PluginServerContext} from '@getpaseo/plugin/server';
import {join} from 'node:path';
import {TokenStore,buildTokenLive} from './vendor/token-core.js';
import {Prices,costOf} from './pricing';
import {tokenSnapshotRpc,tokenLiveRpc,snapshotSchema,liveSchema} from '../shared/tokens';
/** Start independent ingestion at plugin activation, before the Token page opens. */
export function registerTokens(server:PluginServerContext,home:string){
 // tokens-v2 (2026-12-03): Codex record/token_count pairs were counted twice and priority/1-hour cache data was not kept,
 // so the ledger is rebuilt from the source logs. The old `tokens` directory is left untouched.
 const store=new TokenStore({directory:join(home,'plugin-data','personal-workbench','tokens-v2')});
 const get=()=>store,prices=new Prices(join(home,'plugin-data','personal-workbench','prices-v2.json'));
 server.handle(tokenSnapshotRpc,async(input,{paseo})=>{const s=get();void s.discover(paseo);return snapshotSchema.parse(await s.read(input,paseo));});
 // Live readers (the sidebar footer) never request snapshots, so they also refresh the agent directory that
 // names sessions. Non-blocking and cached 60 s inside StatsDirectory; the first response may still lack titles.
 server.handle(tokenLiveRpc,async(input,{paseo})=>{const s=get();void s.directory.refresh(paseo);await s.initialized;const now=Date.now(),live=buildTokenLive(s.data,{...input,detail:'full'},now,s.directory) as {today:Record<string,unknown>};
  const table=prices.get();if(table){const dayOf=localDay(input),day=dayOf(now);live.today.cost=costOf((s.data as {hours:Map<string,never>}).hours.values(),table,at=>at<=now&&at>now-2*86_400_000&&dayOf(at)===day);}
  return liveSchema.parse(live);});
 return ()=>{void store?.close();};
}
/** The device's calendar day of a moment, by IANA zone when known, else by the client's UTC offset. */
function localDay(input:{utcOffsetMinutes:number;timeZone?:string}):(at:number)=>string{
 if(input.timeZone)try{const f=new Intl.DateTimeFormat('en-CA',{timeZone:input.timeZone});return at=>f.format(at);}catch{}
 return at=>new Date(at+input.utcOffsetMinutes*60_000).toISOString().slice(0,10);
}
