import {z} from 'zod';
import {buckets,type Task} from './model';
import {taskKey} from './fleet';
export const filterSchema=z.object({host:z.string().max(256),project:z.string().max(3000),label:z.string().max(200),bucket:z.enum(['all',...buckets]),query:z.string().max(500),mode:z.enum(['inbox','needs','focus','later','everything']),sort:z.enum(['priority','recent','oldest']),group:z.enum(['none','project','status'])});
export type ViewFilter=z.infer<typeof filterSchema>;
export const defaultFilter=():ViewFilter=>({host:'all',project:'',label:'',bucket:'all',query:'',mode:'inbox',sort:'priority',group:'none'});
export const arrangementSchema=z.object({focus:z.boolean(),until:z.string().datetime().nullable(),signal:z.string().max(200)});
export type Arrangement=z.infer<typeof arrangementSchema>;
export const preferencesSchema=z.object({version:z.number().int().nonnegative(),current:filterSchema,views:z.array(z.object({id:z.string().min(1).max(100),name:z.string().trim().min(1).max(50),filter:filterSchema})).max(30),arrangements:z.record(z.string().max(600),arrangementSchema).refine(v=>Object.keys(v).length<=2000,'最多保存 2000 个会话安排')});
export type Preferences=z.infer<typeof preferencesSchema>;
export const emptyPreferences=():Preferences=>({version:0,current:defaultFilter(),views:[],arrangements:{}});
export const signal=(task:Task)=>`${task.revision}:${task.bucket}`;
export function deferred(task:Task,a:Arrangement|undefined,now=Date.now()){return !!a?.until&&Date.parse(a.until)>now&&a.signal===signal(task)&&!['decision','blocked'].includes(task.bucket);}
export const projectOf=(task:Task)=>task.project||task.workspace;
export function scopeTasks(tasks:Task[],filter:ViewFilter,arrangements:Preferences['arrangements'],now=Date.now()){
 return tasks.filter(t=>{
  const a=arrangements[taskKey(t)],later=deferred(t,a,now);
  if(filter.host!=='all'&&t.hostId!==filter.host||filter.project&&projectOf(t)!==filter.project||filter.label&&!t.workspaceLabels?.includes(filter.label))return false;
  if(filter.query&&!`${t.title} ${t.taskTitle??''} ${t.workspace} ${t.project??''} ${t.summary} ${t.annotation.goal} ${(t.workspaceLabels??[]).join(' ')}`.toLowerCase().includes(filter.query.toLowerCase()))return false;
  if(filter.mode==='focus'&&!a?.focus||filter.mode==='later'&&!later||filter.mode==='needs'&&(!['decision','action','blocked'].includes(t.bucket)||later)||filter.mode==='inbox'&&later)return false;
  return true;
 });
}
export function groupOf(t:Task,f:ViewFilter){return f.group==='project'?projectOf(t):f.group==='status'?t.bucket:'';}
export function visibleTasks(tasks:Task[],filter:ViewFilter){return tasks.filter(t=>filter.bucket==='all'?(filter.mode==='everything'||t.bucket!=='accepted'):t.bucket===filter.bucket).sort((a,b)=>{
 const group=groupOf(a,filter).localeCompare(groupOf(b,filter));if(group)return group;
 if(a.stale!==b.stale)return Number(!!a.stale)-Number(!!b.stale);
 return (filter.sort==='priority'?buckets.indexOf(a.bucket)-buckets.indexOf(b.bucket):0)||(filter.sort==='oldest'?a.updatedAt.localeCompare(b.updatedAt):b.updatedAt.localeCompare(a.updatedAt))||taskKey(a).localeCompare(taskKey(b));
});}
