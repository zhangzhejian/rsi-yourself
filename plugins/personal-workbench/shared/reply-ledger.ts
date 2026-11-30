import {z} from 'zod';
export const replyIdentity=z.object({hostId:z.string().min(1).max(256),id:z.string().min(1).max(256),revision:z.string().min(1).max(128)});
export const receiptSchema=z.object({messageId:z.string().min(1).max(256),text:z.string().min(1).max(12000),state:z.enum(['uncertain','sent']),at:z.string()});
export type Receipt= z.infer<typeof receiptSchema>;
export type ReplyIdentity=z.infer<typeof replyIdentity>;
export type ReplyLedger={read:(identity:ReplyIdentity)=>Promise<Receipt|null>;claim:(identity:ReplyIdentity,text:string)=>Promise<Receipt>;sent:(identity:ReplyIdentity,messageId:string)=>Promise<void>};
