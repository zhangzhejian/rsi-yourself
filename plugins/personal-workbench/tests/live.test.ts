import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {LiveChanges} from '../server/live';
import {refreshQueue} from '../client/refresh-queue';
test('实时订阅先给快照，多客户端收到变化，释放后不再推送',()=>{
 const bus=new LiveChanges(),a:number[]=[],b:number[]=[];
 const off=bus.subscribe(n=>a.push(n));bus.subscribe(n=>b.push(n));
 bus.publish();off();bus.publish();assert.deepEqual(a,[0,1]);assert.deepEqual(b,[0,1,2]);bus.close();bus.publish();assert.deepEqual(b,[0,1,2]);
});
test('刷新中的事件不会丢失，突发事件合并为一次后续刷新',async()=>{
 let count=0,release=()=>{};const blocked=new Promise<void>(r=>release=r);
 const queue=refreshQueue(async()=>{count++;if(count===1)await blocked;},1);
 queue.request();await wait(10);assert.equal(count,1);
 for(let i=0;i<20;i++)queue.request();release();await wait(15);assert.equal(count,2);queue.dispose();
});
test('离开页面取消排队刷新',async()=>{
 let count=0;const queue=refreshQueue(async()=>{count++;},5);queue.request();queue.dispose();await wait(15);assert.equal(count,0);
});
