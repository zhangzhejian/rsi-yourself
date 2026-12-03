import {emptyPreferences,preferencesSchema} from '../shared/views';
const preferenceApi={read:async()=>preferencesSchema.parse(JSON.parse(localStorage.getItem('workbench-views-preview')||'null')||emptyPreferences()),write:async(p:ReturnType<typeof emptyPreferences>)=>{const current=await preferenceApi.read();if(p.version!==current.version)throw Error('视图已在其他页面修改');const next=preferencesSchema.parse({...p,version:p.version+1});localStorage.setItem('workbench-views-preview',JSON.stringify(next));return next;}};
import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BoardView,dark,light} from '../client/board';
import {validateAnnotation,type Board} from '../shared/model';
import {FleetPreview} from './fleet';
import {FooterPreview} from './footer';
import {fixture,busyFixture,demoContext} from './fixtures';
import {tokenLive} from './token-fixtures';
import type {DeviceTokens} from '../client/use-tokens';
// Demo live flow: two devices answer, Danny is not connected. Re-read every 5 s like the real poller.
function usePreviewTokens():DeviceTokens[]{
 const [tick,setTick]=useState(0);useEffect(()=>{const t=setInterval(()=>setTick(n=>n+1),5000);return()=>clearInterval(t);},[]);
 void tick;return [{id:'host-a',label:'MacBook-Pro-24.local',status:'ready',live:tokenLive('local',30)},{id:'host-b',label:'Ouraca的Mac Mini',status:'ready',live:tokenLive('remote-a',30)},{id:'host-c',label:'Danny',status:'missing',error:'此设备未接入 Token 采集器'}];
}
function App(){
 const [board,setBoard]=useState<Board>(()=>{if(location.search.includes('busy'))return busyFixture();try{return JSON.parse(localStorage.getItem('workbench-context-preview')||'null')||fixture();}catch{return fixture();}});
 useEffect(()=>{const update=(event:Event)=>{const {id,patch}=(event as CustomEvent).detail;setBoard(b=>({...b,tasks:b.tasks.map(t=>t.id===id?{...t,...patch,...(patch.reply!==undefined?{decisionContext:demoContext(Number(id.split('-')[1]),patch.reply)}:patch.revision?{decisionContext:undefined}:{})}:t),fetchedAt:new Date().toISOString()}));};window.addEventListener('workbench:demo-update',update);return()=>window.removeEventListener('workbench:demo-update',update);},[]);
 const palette=new URLSearchParams(location.search).has('dark')?dark:light;
 return <BoardView liveTokens={usePreviewTokens} replyApi={{prepare:async task=>({task:structuredClone(board.tasks.find(t=>t.id===task.id)!),anchor:board.tasks.find(t=>t.id===task.id)!.revision}),send:async(prepared,text)=>{if(board.tasks.find(t=>t.id===prepared.task.id)!.revision!==prepared.anchor)throw Error('会话已有更新，请查看最新内容');(window as any).__replySends=((window as any).__replySends??[]).concat({id:prepared.task.id,text});return new URLSearchParams(location.search).has('uncertain')?'uncertain':'sent';},check:async()=> 'sent'}} preferences={preferenceApi} board={board} palette={palette} loading={false} error="" preview syncState="live" detail={async id=>structuredClone(board.tasks.find(t=>t.id===id)!)} refresh={()=>setBoard(b=>({...b,fetchedAt:new Date().toISOString()}))} save={async(task,annotation)=>{
 validateAnnotation(annotation,task.bucket);const actual=board.tasks.find(t=>t.id===task.id)!;if(actual.version!==task.version)throw new Error('记录已更新');
 const next={...actual,annotation,version:actual.version+1,bucket:annotation.accepted?'accepted' as const:actual.bucket==='accepted'?'review' as const:actual.bucket};
 const updated={...board,tasks:board.tasks.map(t=>t.id===task.id?next:t)};setBoard(updated);if(!location.search.includes('busy'))localStorage.setItem('workbench-context-preview',JSON.stringify(updated));return next;
 }} openAgent={id=>alert(`演示：打开原会话 ${id}`)} openLink={url=>window.open(url,'_blank','noopener,noreferrer')}/>;
}
const query=new URLSearchParams(location.search);
createRoot(document.getElementById('root')!).render(query.has('footer')?<FooterPreview/>:query.has('fleet')?<FleetPreview/>:<App/>);
