import {mkdir,readFile,rename,writeFile,unlink} from 'node:fs/promises';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {annotationSchema,emptyAnnotation,type Annotation} from '../shared/model';
const schema=z.object({schema:z.literal(1),entries:z.record(z.string(),z.object({version:z.number().int().nonnegative(),annotation:annotationSchema}))});
type State=z.infer<typeof schema>;
/** Serialized atomic writes. A corrupt store is never replaced with an empty one. */
export class Store {
  private queue:Promise<unknown>=Promise.resolve();
  constructor(private file:string){}
  private async load():Promise<State>{try{return schema.parse(JSON.parse(await readFile(this.file,'utf8')));}catch(error){if((error as NodeJS.ErrnoException).code==='ENOENT')return {schema:1,entries:{}};throw new Error('验收记录读取失败，已保留原文件；修复后重试');}}
  async read(key:string){const state=await this.load();return state.entries[key]??{version:0,annotation:emptyAnnotation()};}
  write(key:string,version:number,annotation:Annotation){const operation=this.queue.then(async()=>{
    const state=await this.load(), current=state.entries[key];
    if((current?.version??0)!==version)throw new Error('记录已被另一个页面修改，请刷新后再保存');
    if(!current&&Object.keys(state.entries).length>=2000)throw new Error('已达 2000 份版本记录，请先备份整理；不会自动删除验收记录');
    const record={version:version+1,annotation:annotationSchema.parse(annotation)};state.entries[key]=record;
    await mkdir(dirname(this.file),{recursive:true,mode:0o700});
    const temp=`${this.file}.${randomUUID()}.tmp`;
    try{await writeFile(temp,JSON.stringify(state),{mode:0o600,flag:'wx'});await rename(temp,this.file);}finally{await unlink(temp).catch(()=>{});}
    return record;
  });this.queue=operation.catch(()=>{});return operation;}
}
