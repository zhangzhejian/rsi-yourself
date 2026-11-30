import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fixture} from '../preview/fixtures';
import {defaultFilter,emptyPreferences,scopeTasks,visibleTasks,signal,deferred} from '../shared/views';
import {taskKey} from '../shared/fleet';
import {PreferencesStore} from '../server/preferences';
test('组合范围、优先事项和分区共用筛选，全部记录可查看已验收',()=>{
 const tasks=fixture().tasks,filter={...defaultFilter(),project:'/Projects/course',label:'课程',query:'测试'};
 const scope=scopeTasks(tasks,filter,{});assert.deepEqual(scope.map(t=>t.id),['demo-1']);assert.equal(visibleTasks(scope,filter).length,1);
 const accepted={...tasks[2],bucket:'accepted' as const};assert.equal(visibleTasks([accepted],defaultFilter()).length,0);assert.equal(visibleTasks([accepted],{...defaultFilter(),mode:'everything'}).length,1);
});
test('延后到期恢复、新回复与运行状态变化恢复，决定和异常不能被隐藏',()=>{
 const task=fixture().tasks[2],now=Date.now(),a={focus:true,until:new Date(now+3600000).toISOString(),signal:signal(task)};
 assert.equal(deferred(task,a,now),true);assert.equal(deferred(task,a,now+3600000),false);
 assert.equal(deferred({...task,revision:'new-round'},a,now),false);assert.equal(deferred({...task,bucket:'running'},a,now),false);
 for(const bucket of ['decision','blocked'] as const){const next={...task,bucket};assert.equal(deferred(next,{...a,signal:signal(next)},now),false);}
 const entries={[taskKey(task)]:a};assert.equal(scopeTasks([task],defaultFilter(),entries,now).length,0);assert.equal(scopeTasks([task],{...defaultFilter(),mode:'later'},entries,now).length,1);assert.equal(scopeTasks([task],{...defaultFilter(),mode:'focus'},entries,now).length,1);
});
test('同 ID 跨主机安排隔离；关注保留但旧延后不覆盖新轮次',()=>{
 const a={...fixture().tasks[2],hostId:'local'},b={...a,hostId:'mini'},arrangements={[taskKey(a)]:{focus:true,until:new Date(Date.now()+3600000).toISOString(),signal:signal(a)}};
 assert.deepEqual(scopeTasks([a,b],{...defaultFilter(),mode:'focus'},arrangements).map(t=>t.hostId),['local']);
 assert.deepEqual(scopeTasks([a,b],defaultFilter(),arrangements).map(t=>t.hostId),['mini']);
 assert.equal(scopeTasks([{...a,revision:'new'}],defaultFilter(),arrangements).length,1);
});
test('视图与安排重启持久化、并发冲突拒绝、损坏文件不覆盖',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'workbench-views-')),file=join(dir,'preferences.json');
 try{const store=new PreferencesStore(file),draft={...emptyPreferences(),views:[{id:'course',name:'课程待处理',filter:{...defaultFilter(),label:'课程'}}]};
 const results=await Promise.allSettled([store.write(draft),store.write(draft)]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal((await new PreferencesStore(file).read()).views[0].name,'课程待处理');
 await writeFile(file,'broken');await assert.rejects(()=>store.write(draft),/保留原文件/);assert.equal(await readFile(file,'utf8'),'broken');
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('工作区元数据读取失败显式标记；缓存合并并发读取，不使用随机 worktree 作为项目',async()=>{
 const {WorkspaceReader}=await import('../shared/workspace');let calls=0;
 const api={workspaces:{ref:()=>({refresh:async()=>{calls++;return {projectRootPath:'/repo/course',workspaceDirectory:'/worktrees/random',labels:['课程']};}})}};
 const reader=new WorkspaceReader();const result=await Promise.all([reader.read(api as never,'ws'),reader.read(api as never,'ws')]);assert.equal(calls,1);assert.equal(result[0].project,'/repo/course');assert.deepEqual(result[0].workspaceLabels,['课程']);
 const missing=await new WorkspaceReader().read({workspaces:{ref:()=>({refresh:async()=>null})}} as never,'gone');assert.equal(missing.workspaceMetadataMissing,true);
});
