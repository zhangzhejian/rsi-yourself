import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {BoardView,dark,light} from '../client/board';
import {validateAnnotation,type Board} from '../shared/model';
import {FleetPreview} from './fleet';
import {fixture} from './fixtures';
function App(){
 const [board,setBoard]=useState<Board>(()=>{try{return JSON.parse(localStorage.getItem('workbench-preview')||'null')||fixture();}catch{return fixture();}});
 useEffect(()=>{const update=(event:Event)=>{const {id,patch}=(event as CustomEvent).detail;setBoard(b=>({...b,tasks:b.tasks.map(t=>t.id===id?{...t,...patch}:t),fetchedAt:new Date().toISOString()}));};window.addEventListener('workbench:demo-update',update);return()=>window.removeEventListener('workbench:demo-update',update);},[]);
 const palette=new URLSearchParams(location.search).has('dark')?dark:light;
 return <BoardView board={board} palette={palette} loading={false} error="" preview syncState="live" detail={async id=>structuredClone(board.tasks.find(t=>t.id===id)!)} refresh={()=>setBoard(b=>({...b,fetchedAt:new Date().toISOString()}))} save={async(task,annotation)=>{
 validateAnnotation(annotation,task.bucket);const actual=board.tasks.find(t=>t.id===task.id)!;if(actual.version!==task.version)throw new Error('记录已更新');
 const next={...actual,annotation,version:actual.version+1,bucket:annotation.accepted?'accepted' as const:actual.bucket==='accepted'?'review' as const:actual.bucket};
 const updated={...board,tasks:board.tasks.map(t=>t.id===task.id?next:t)};setBoard(updated);localStorage.setItem('workbench-preview',JSON.stringify(updated));return next;
 }} openAgent={id=>alert(`演示：打开原会话 ${id}`)} openLink={url=>window.open(url,'_blank','noopener,noreferrer')}/>;
}
createRoot(document.getElementById('root')!).render(new URLSearchParams(location.search).has('fleet')?<FleetPreview/>:<App/>);
