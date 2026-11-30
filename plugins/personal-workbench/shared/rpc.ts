import {defineRpc,defineSubscription} from '@getpaseo/plugin';
import {z} from 'zod';
import {annotationSchema,boardSchema,taskSchema} from './model';
export const boardRpc=defineRpc({name:'workbench.board',input:z.object({}),output:boardSchema});
export const saveRpc=defineRpc({name:'workbench.save',input:z.object({id:z.string().min(1).max(256),revision:z.string().max(128),version:z.number().int().nonnegative(),annotation:annotationSchema}),output:taskSchema});

export const detailRpc=defineRpc({name:"workbench.detail",input:z.object({id:z.string().min(1).max(256)}),output:taskSchema});

export const changesRpc=defineSubscription({name:"workbench.changes",input:z.object({enabled:z.boolean(),retry:z.number(),host:z.string()}),event:z.object({revision:z.number()})});

import {observationSchema} from './fleet';
export const remoteReadRpc=defineRpc({name:'workbench.remote.read',input:observationSchema,output:taskSchema});
export const remoteSaveRpc=defineRpc({name:'workbench.remote.save',input:z.object({observation:observationSchema,revision:z.string().max(128),version:z.number().int().nonnegative(),annotation:annotationSchema}),output:taskSchema});

import {preferencesSchema} from './views';
export const preferencesReadRpc=defineRpc({name:'workbench.preferences.read',input:z.object({}),output:preferencesSchema});
export const preferencesWriteRpc=defineRpc({name:'workbench.preferences.write',input:preferencesSchema,output:preferencesSchema});

import {replyIdentity,receiptSchema} from './reply-ledger';
export const replyReceiptReadRpc=defineRpc({name:'workbench.reply.read',input:replyIdentity,output:receiptSchema.nullable()});
export const replyReceiptClaimRpc=defineRpc({name:'workbench.reply.claim',input:replyIdentity.extend({text:z.string().trim().min(1).max(12000)}),output:receiptSchema});
export const replyReceiptSentRpc=defineRpc({name:'workbench.reply.sent',input:replyIdentity.extend({messageId:z.string().min(1).max(256)}),output:receiptSchema});
