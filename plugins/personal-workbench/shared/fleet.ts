import {decisionContextSchema} from './decision-context';
import {z} from 'zod';
import {buckets,type Board,type Task} from './model';
import {type HostView} from './host';
export type {HostView} from './host';
export const observationSchema=z.object({decisionContext:decisionContextSchema.optional(),
 hostId:z.string().min(1).max(256),hostLabel:z.string().max(300),id:z.string().min(1).max(256),title:z.string().max(500),titleOrigin:z.enum(['paseo','first-request','fallback']).optional(),taskTitle:z.string().max(80).optional(),taskTitleOrigin:z.enum(['user','inherited','session']).optional(),workspace:z.string().max(3000),workspaceMetadataMissing:z.boolean().optional(),workspaceId:z.string().max(256).optional(),project:z.string().max(3000).optional(),workspaceLabels:z.array(z.string().max(200)).max(100).optional(),provider:z.string().max(100),status:z.string().max(40),updatedAt:z.string().max(80),lastUserMessageAt:z.string().max(80).nullable(),permission:z.boolean(),error:z.boolean(),background:z.boolean(),reply:z.string().max(24000),source:z.string().max(800),warning:z.string().max(1000),
});
export type Observation=z.infer<typeof observationSchema>;
export function taskKey(task:Pick<Task,'id'|'hostId'>){return JSON.stringify([task.hostId??'',task.id]);}
export function remoteRecordKey(hostId:string,id:string,revision:string){return JSON.stringify(['remote',hostId,id,revision]);}
export function mergeBoards(hosts:HostView[],boards:Record<string,Board>):Board{
 const tasks:Task[]=[];for(const host of hosts){const board=boards[host.id];if(board)for(const task of board.tasks)tasks.push({...task,hostId:host.id,hostLabel:host.label,stale:host.status!=='online'});}
 tasks.sort((a,b)=>Number(!!a.stale)-Number(!!b.stale)||buckets.indexOf(a.bucket)-buckets.indexOf(b.bucket)||b.updatedAt.localeCompare(a.updatedAt));
 return {tasks,hosts,fetchedAt:hosts.reduce((latest,h)=>{const time=boards[h.id]?.fetchedAt??'';return time>latest?time:latest;},''),truncated:hosts.some(h=>boards[h.id]?.truncated),warning:hosts.filter(h=>boards[h.id]?.warning).map(h=>`${h.label}：${boards[h.id].warning}`).join('\n')};
}
