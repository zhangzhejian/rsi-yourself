import type {PaseoApi} from '@getpaseo/client';
export class TokenStore {
 constructor(options:{directory:string;poll?:boolean;roots?:Array<{source:string;path:string}>;now?:()=>number});
 readonly ready:Promise<void>;readonly initialized:Promise<void>;data:unknown;directory:{refresh(api:PaseoApi):Promise<void>};
 read(input:{range:'7d'|'30d'|'90d';utcOffsetMinutes:number;timeZone?:string},api?:PaseoApi):Promise<unknown>;
 discover(api:PaseoApi):Promise<void>;poll(force?:boolean):Promise<void>;close():Promise<void>;
}
export function buildTokenLive(data:unknown,input:{windowMinutes:30|60;utcOffsetMinutes:number;timeZone?:string;detail:'full'},now:number,directory:unknown):unknown;
