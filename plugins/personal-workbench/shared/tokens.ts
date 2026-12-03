import {z} from 'zod';
import {defineRpc} from '@getpaseo/plugin';
const n=z.number().nonnegative().finite();
export const countsSchema=z.object({calls:n,input:n,cacheWrite:n,cacheRead:n,output:n,reasoning:n,genMs:n,genOutput:n});
export type Counts=z.infer<typeof countsSchema>;
const rowSchema=countsSchema.extend({key:z.string(),label:z.string(),sessions:n});
export const snapshotSchema=z.object({generatedAt:z.string(),range:z.enum(['7d','30d','90d']),from:z.string(),to:z.string(),totals:countsSchema,previous:countsSchema,allTime:countsSchema,daily:z.array(countsSchema.extend({day:z.string()})),hours:z.array(n),models:z.array(rowSchema),sources:z.array(rowSchema),projects:z.array(rowSchema),sessions:z.array(countsSchema.extend({sessionId:z.string(),source:z.string(),model:z.string().nullable(),project:z.string(),agentId:z.string().nullable(),title:z.string().nullable(),lastAt:z.string()})),coverage:z.object({backfill:z.object({done:z.boolean(),files:n,filesDone:n}),roots:z.array(z.object({source:z.string(),files:n,error:z.string().nullable()})),truncated:z.object({files:z.boolean(),bytes:z.boolean(),index:z.boolean(),scan:z.boolean()}).optional()})});
export const liveSchema=z.object({generatedAt:z.string(),start:z.string(),bucketMs:z.literal(10000),output:z.array(n),arrivalOutput:z.array(n).optional(),now:z.object({outputPerSec:n,inputPerSec:n,callsPerMin:n}),today:z.object({total:n,output:n,calls:n,cost:z.object({usd:n,unpricedTokens:n}).optional()}),agents:z.array(z.object({sessionId:z.string(),source:z.string().optional(),agentId:z.string().nullable(),title:z.string().nullable(),model:z.string().nullable(),outputPerSec:n,arrival:z.boolean().optional(),output10m:n}))});
export const tokenQuery=z.object({range:z.enum(['7d','30d','90d']),utcOffsetMinutes:z.number().int().min(-840).max(840),timeZone:z.string().max(100).optional()});
export const tokenSnapshotRpc=defineRpc({name:'workbench.tokens.snapshot',input:tokenQuery,output:snapshotSchema});
export const tokenLiveRpc=defineRpc({name:'workbench.tokens.live',input:z.object({windowMinutes:z.union([z.literal(30),z.literal(60)]),utcOffsetMinutes:z.number().int().min(-840).max(840),timeZone:z.string().max(100).optional()}),output:liveSchema});
export type TokenSnapshot=z.infer<typeof snapshotSchema>;export type TokenLive=z.infer<typeof liveSchema>;export type TokenRange=TokenSnapshot['range'];
/** A readable name for a live stream: the Paseo session title, else provider + short session id. */
export const streamName=(a:{title:string|null;source?:string;sessionId:string})=>a.title||`${a.source?a.source.charAt(0).toUpperCase()+a.source.slice(1):'未知来源'} 会话 · ${a.sessionId.slice(0,8)}`;
/** Today's estimated USD across devices. `missing` lists devices whose server reports no price yet (older plugin or prices not downloaded). */
export function combineCost(devices:Array<{label:string;live:TokenLive}>){
 let usd=0,unpricedTokens=0,priced=0;const missing:string[]=[];
 for(const d of devices){const c=d.live.today.cost;if(c){usd+=c.usd;unpricedTokens+=c.unpricedTokens;priced++;}else if(d.live.today.total>0)missing.push(d.label);}
 return {usd:priced?usd:null,unpricedTokens,missing};
}
export const usd=(n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:n>=1000?0:2,minimumFractionDigits:n>=1000?0:2});
/** One line under the cost: which devices are not counted and how many tokens have no known price. */
export function costNote(c:ReturnType<typeof combineCost>,fmt:(n:number)=>string){
 return [c.missing.length?`${c.missing.join('、')} 未计入`:'',c.unpricedTokens?`${fmt(c.unpricedTokens)} tokens 无单价`:''].filter(Boolean).join(' · ');
}
export const total=(c:Counts)=>c.input+c.cacheWrite+c.cacheRead+c.output;
export const emptyCounts=():Counts=>({calls:0,input:0,cacheWrite:0,cacheRead:0,output:0,reasoning:0,genMs:0,genOutput:0});
export function add(a:Counts,b:Counts){for(const k of Object.keys(a) as (keyof Counts)[])a[k]+=b[k];return a;}
export function summarize(snapshots:TokenSnapshot[]){
 const totals=emptyCounts(),previous=emptyCounts(),daily=new Map<string,Counts>();
 const groups={models:new Map<string,Counts>(),sources:new Map<string,Counts>(),projects:new Map<string,Counts>()};
 for(const s of snapshots){add(totals,s.totals);add(previous,s.previous);for(const d of s.daily)daily.set(d.day,add(daily.get(d.day)??emptyCounts(),d));for(const kind of ['models','sources','projects'] as const)for(const r of s[kind]){const key=r.label;groups[kind].set(key,add(groups[kind].get(key)??emptyCounts(),r));}}
 return {totals,previous,daily:[...daily].sort(([a],[b])=>a.localeCompare(b)).map(([day,c])=>({day,...c})),...Object.fromEntries(Object.entries(groups).map(([k,v])=>[k,[...v].map(([label,c])=>({label,...c})).sort((a,b)=>total(b)-total(a))])) as Record<'models'|'sources'|'projects',Array<Counts&{label:string}>>};
}
/** Align host buckets by timestamp, never by array position (hosts can respond in different 10s buckets). */
export function combineLive(lives:TokenLive[],minutes:30|60){
 const end=Math.max(0,...lives.map(l=>Date.parse(l.start)+(l.output.length-1)*10000));
 const start=end-(minutes*6-1)*10000,output=Array<number>(minutes*6).fill(0),arrivalOutput=Array<number>(minutes*6).fill(0);
 for(const live of lives)for(let i=0;i<live.output.length;i++){const slot=Math.round((Date.parse(live.start)+i*10000-start)/10000);if(slot>=0&&slot<output.length){output[slot]+=live.output[i];arrivalOutput[slot]+=live.arrivalOutput?.[i]??0;}}
 return {output,arrivalOutput,start,rate:lives.reduce((n,l)=>n+l.now.outputPerSec,0),inputRate:lives.reduce((n,l)=>n+l.now.inputPerSec,0),calls:lives.reduce((n,l)=>n+l.now.callsPerMin,0)};
}
