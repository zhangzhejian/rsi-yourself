import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startTokenPoller} from '../client/token-poller';
import {tokenLive,tokenSnapshot} from '../preview/token-fixtures';
const clock={utcOffsetMinutes:480};
const deferred=<T>()=>{let resolve!:(v:T)=>void,reject!:(e:Error)=>void;const promise=new Promise<T>((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const settle=()=>new Promise(r=>setImmediate(r));
test('历史统计未返回时，实时数据先发布；历史失败不撤销实时数据',async()=>{
 const history=deferred<ReturnType<typeof tokenSnapshot>>(),values:string[]=[];
 const stop=startTokenPoller({bridge:()=>({snapshot:()=>history.promise,live:async()=>tokenLive('local',30)}),clock,range:'30d',windowMinutes:30,onLive:()=>values.push('live'),onSnapshot:()=>values.push('snapshot'),onError:lane=>values.push(lane+'-error')});
 try{await settle();assert.deepEqual(values,['live']);history.reject(new Error('slow history failed'));await settle();assert.deepEqual(values,['live','snapshot-error']);}finally{stop();}
});
test('停止后丢弃迟到的实时值与历史值',async()=>{
 const history=deferred<ReturnType<typeof tokenSnapshot>>(),live=deferred<ReturnType<typeof tokenLive>>(),values:string[]=[];
 const stop=startTokenPoller({bridge:()=>({snapshot:()=>history.promise,live:()=>live.promise}),clock,range:'30d',windowMinutes:30,onLive:()=>values.push('live'),onSnapshot:()=>values.push('snapshot'),onError:()=>values.push('error')});
 stop();history.resolve(tokenSnapshot('local','30d'));live.resolve(tokenLive('local',30));await settle();assert.deepEqual(values,[]);
});
test('历史请求挂起期间实时轮询继续，历史请求不重复发起',async()=>{
 const history=deferred<ReturnType<typeof tokenSnapshot>>();let reads=0,lives=0;
 const stop=startTokenPoller({bridge:()=>({snapshot:()=>{reads++;return history.promise;},live:async()=>tokenLive('local',30)}),clock,range:'30d',windowMinutes:30,intervalMs:10,onLive:()=>lives++,onSnapshot:()=>{},onError:()=>{}});
 try{await new Promise(r=>setTimeout(r,65));assert.equal(reads,1);assert.ok(lives>=2);}finally{stop();history.resolve(tokenSnapshot('local','30d'));}
});
test('只读实时模式不请求历史统计（侧栏底部使用）',async()=>{
 let snapshots=0;const values:string[]=[];
 const stop=startTokenPoller({snapshots:false,bridge:()=>({snapshot:async()=>{snapshots++;return tokenSnapshot('local','7d');},live:async()=>tokenLive('local',30)}),clock,range:'7d',windowMinutes:30,onLive:()=>values.push('live'),onSnapshot:()=>values.push('snapshot'),onError:lane=>values.push(lane+'-error')});
 try{await settle();assert.deepEqual(values,['live']);assert.equal(snapshots,0);}finally{stop();}
});
