import {z} from 'zod';
export const hostSchema=z.object({id:z.string(),label:z.string(),status:z.enum(['online','offline','connecting','error','loading','cached']),sync:z.enum(['live','polling','paused']),error:z.string(),updatedAt:z.string()});
export type HostView=z.infer<typeof hostSchema>;
