import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname} from 'node:path';

/** USD per token: input, output, cache read, 5-minute cache write, 1-hour cache write. */
export type Price=[number,number,number,number,number];
export type PriceTable=Record<string,Price>;
type Bucket={at:number;model?:string|null;input:number;output:number;cacheRead:number;cacheWrite:number;
  cacheWrite1h?:number;priorityInput?:number;priorityCacheRead?:number;priorityCacheWrite?:number;priorityOutput?:number};

/** LiteLLM's public price list, the same source tokscale uses. */
const SOURCE='https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json';
const DAY=86_400_000;
/** Bare names first, then the model makers' own APIs, then any reseller listing. */
const PREFIXES=['','anthropic/','openai/','gemini/','xai/','deepseek/','mistral/'];

/** Keep only per-token chat prices; the full file is ~5 MB. */
export function trimPrices(raw:Record<string,Record<string,unknown>>):PriceTable{
  const out:PriceTable={};
  for(const [key,v] of Object.entries(raw)){
    const input=v.input_cost_per_token,output=v.output_cost_per_token;
    if(typeof input!=='number'||typeof output!=='number')continue;
    const read=typeof v.cache_read_input_token_cost==='number'?v.cache_read_input_token_cost:input;
    const write=typeof v.cache_creation_input_token_cost==='number'?v.cache_creation_input_token_cost:input;
    const write1h=typeof v.cache_creation_input_token_cost_above_1hr==='number'?v.cache_creation_input_token_cost_above_1hr:write;
    out[key]=[input,output,read,write,write1h];
  }
  return out;
}

export function priceOf(table:PriceTable,model:string):Price|null{
  const names=[model,model.replace(/-\d{8}$/,'')];
  for(const name of names)for(const prefix of PREFIXES)if(table[prefix+name])return table[prefix+name];
  for(const name of names){const key=Object.keys(table).find(k=>k.endsWith('/'+name));if(key)return table[key];}
  return null;
}

/**
 * Today's estimated cost of the hour buckets, priced like tokscale: 1-hour cache writes at the 1-hour rate and OpenAI
 * Priority/Fast requests at twice the standard rates. Per-request long-context tiers (OpenAI 272K and the like) are not
 * applied: buckets sum many requests. Tokens of models without a known price are counted separately.
 */
export function costOf(buckets:Iterable<Bucket>,table:PriceTable,isToday:(at:number)=>boolean){
  let usd=0,unpricedTokens=0;const cache=new Map<string,Price|null>();
  for(const b of buckets){
    if(!isToday(b.at))continue;
    const model=b.model??'';
    if(!cache.has(model))cache.set(model,model?priceOf(table,model):null);
    const p=cache.get(model);
    if(p)usd+=b.input*p[0]+b.output*p[1]+b.cacheRead*p[2]+b.cacheWrite*p[3]+(b.cacheWrite1h??0)*(p[4]-p[3])
      +(b.priorityInput??0)*p[0]+(b.priorityOutput??0)*p[1]+(b.priorityCacheRead??0)*p[2]+(b.priorityCacheWrite??0)*p[3];
    else unpricedTokens+=b.input+b.output+b.cacheRead+b.cacheWrite;
  }
  return {usd,unpricedTokens};
}

/** Prices cached on disk for a day; a failed download keeps the older copy. */
export class Prices{
  table:PriceTable|null=null;private loadedAt=0;private pending:Promise<void>|null=null;
  constructor(private file:string,private now=Date.now,private download=async()=>{const r=await fetch(SOURCE,{signal:AbortSignal.timeout(30_000)});if(!r.ok)throw Error(`HTTP ${r.status}`);return trimPrices(await r.json() as Record<string,Record<string,unknown>>);}){}
  /** Non-blocking: returns the table it has, starting a refresh when it is a day old. */
  get(){if(this.now()-this.loadedAt>DAY&&!this.pending)this.pending=this.load().finally(()=>{this.pending=null;});return this.table;}
  async load(){
    if(!this.table){try{const saved=JSON.parse(await readFile(this.file,'utf8')) as {at:number;table:PriceTable};this.table=saved.table;this.loadedAt=saved.at;if(this.now()-saved.at<=DAY)return;}catch{}}
    try{const table=await this.download(),at=this.now();this.table=table;this.loadedAt=at;await mkdir(dirname(this.file),{recursive:true});await writeFile(this.file,JSON.stringify({at,table}));}
    catch{this.loadedAt=this.now()-DAY+3_600_000;} // retry in an hour
  }
}
