import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';import {dirname} from 'node:path';import {randomUUID} from 'node:crypto';import {z} from 'zod';
import {receiptSchema,replyIdentity,type ReplyIdentity} from '../shared/reply-ledger';
const schema=z.record(z.string(),receiptSchema),key=(i:ReplyIdentity)=>JSON.stringify([i.hostId,i.id,i.revision]);
export class ReplyLedgerStore{
 private queue:Promise<unknown>=Promise.resolve();constructor(private file:string){}
 private async all(){try{return schema.parse(JSON.parse(await readFile(this.file,'utf8')));}catch(e){if((e as NodeJS.ErrnoException).code==='ENOENT')return {};throw Error('发送记录读取失败，为避免重复发送已停止操作');}}
 async read(i:ReplyIdentity){replyIdentity.parse(i);return (await this.all())[key(i)]??null;}
 update(i:ReplyIdentity,input:{text:string}|{messageId:string}){const work=this.queue.then(async()=>{replyIdentity.parse(i);const all=await this.all(),k=key(i);if('text' in input){if(all[k])throw Error('本轮已有发送记录，请核对发送结果，不要重复提交');if(Object.keys(all).length>=10000)throw Error('发送记录已满，请在原会话回复');all[k]=receiptSchema.parse({messageId:randomUUID(),text:input.text,state:'uncertain',at:new Date().toISOString()});}else{if(!all[k]||all[k].messageId!==input.messageId)throw Error('发送记录不匹配');all[k]={...all[k],state:'sent'};}
 await mkdir(dirname(this.file),{recursive:true,mode:0o700});const tmp=`${this.file}.${randomUUID()}.tmp`;try{await writeFile(tmp,JSON.stringify(all),{flag:'wx',mode:0o600});await rename(tmp,this.file);}finally{await unlink(tmp).catch(()=>{});}return all[k];});this.queue=work.catch(()=>{});return work;}
}
