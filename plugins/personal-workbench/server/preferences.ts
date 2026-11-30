import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {emptyPreferences,preferencesSchema,type Preferences} from '../shared/views';
export class PreferencesStore {
 private queue:Promise<unknown>=Promise.resolve();
 constructor(private file:string){}
 async read():Promise<Preferences>{try{return preferencesSchema.parse(JSON.parse(await readFile(this.file,'utf8')));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return emptyPreferences();throw Error('视图与安排读取失败，已保留原文件');}}
 write(input:Preferences){const work=this.queue.then(async()=>{const current=await this.read();if(input.version!==current.version)throw Error('视图或安排已在其他页面修改，请重新载入后重试');const next=preferencesSchema.parse({...input,version:current.version+1});await mkdir(dirname(this.file),{recursive:true,mode:0o700});const tmp=`${this.file}.${randomUUID()}.tmp`;try{await writeFile(tmp,JSON.stringify(next),{flag:'wx',mode:0o600});await rename(tmp,this.file);}finally{await unlink(tmp).catch(()=>{});}return next;});this.queue=work.catch(()=>{});return work;}
}
