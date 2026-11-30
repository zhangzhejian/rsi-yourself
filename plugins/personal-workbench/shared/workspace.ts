import type {PaseoApi} from '@getpaseo/client';
/** Per-host reader; metadata is refreshed at most every 30 seconds, independently of reply caching. */
export class WorkspaceReader {
 private cache=new Map<string,{at:number;value:Promise<{workspaceMetadataMissing?:boolean;workspaceId?:string;project?:string;workspaceLabels?:string[]}>}>();
 async read(api:PaseoApi,id?:string){
  if(!id)return {workspaceId:undefined,project:undefined,workspaceLabels:[],workspaceMetadataMissing:true};
  const cached=this.cache.get(id);if(cached&&Date.now()-cached.at<30000)return cached.value;
  const value=(async()=>{let timer:ReturnType<typeof setTimeout>|undefined;try{const w=await Promise.race([api.workspaces.ref(id).refresh(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error("工作区读取超时")),8000);})]);return w?{workspaceId:id,workspaceMetadataMissing:false,project:w.projectRootPath||w.workspaceDirectory,workspaceLabels:w.labels??[]}:{workspaceId:id,project:undefined,workspaceLabels:[],workspaceMetadataMissing:true};}catch{return {workspaceId:id,project:undefined,workspaceLabels:[],workspaceMetadataMissing:true};}finally{clearTimeout(timer);}})();
  this.cache.set(id,{at:Date.now(),value});if(this.cache.size>500)this.cache.delete(this.cache.keys().next().value!);return value;
 }
}
