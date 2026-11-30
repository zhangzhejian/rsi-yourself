import {ReplyLedgerStore} from './server/reply-ledger';
import {replyReceiptReadRpc,replyReceiptClaimRpc,replyReceiptSentRpc} from './shared/rpc';
import {PreferencesStore} from './server/preferences';
import {preferencesReadRpc,preferencesWriteRpc} from './shared/rpc';
import {registerTokens} from './server/tokens';
import {homedir} from 'node:os';
import {isAbsolute,join} from 'node:path';
import type {PluginServerContext} from '@getpaseo/plugin/server';
import {boardRpc,saveRpc,detailRpc,changesRpc,remoteReadRpc,remoteSaveRpc} from './shared/rpc';
import {Store} from './server/store';
import {Service} from './server/service';
import {RemoteRecords} from './server/remote-records';
import {LiveChanges} from './server/live';
export default function contribute(server:PluginServerContext){
  const configured=process.env.PASEO_HOME;
  const home=configured?.startsWith('~/')?join(homedir(),configured.slice(2)):configured&&isAbsolute(configured)?configured:join(homedir(),'.paseo');
  const closeTokens=registerTokens(server,home);
  const store=new Store(join(home,'plugin-data','personal-workbench','reviews.json'));
  const service=new Service(store),remote=new RemoteRecords(store);
  const changes=new LiveChanges();
  const preferences=new PreferencesStore(join(home,'plugin-data','personal-workbench','preferences.json'));
  server.handle(preferencesReadRpc,()=>preferences.read());
  server.handle(preferencesWriteRpc,input=>preferences.write(input));
  const replies=new ReplyLedgerStore(join(home,'plugin-data','personal-workbench','reply-receipts.json'));
  server.handle(replyReceiptReadRpc,input=>replies.read(input));
  server.handle(replyReceiptClaimRpc,input=>replies.update(input,{text:input.text}));
  server.handle(replyReceiptSentRpc,input=>replies.update(input,{messageId:input.messageId}));
  const settling=new Map<string,ReturnType<typeof setTimeout>>();
  const removeHooks=(['agent.created','agent.turn_started','agent.turn_ended','agent.permission_requested','agent.permission_resolved','agent.archived','agent.closed'] as const).map(event=>server.on(event,({agent})=>{service.invalidate(agent.id);changes.publish();
    if(event==='agent.turn_ended'){clearTimeout(settling.get(agent.id));settling.set(agent.id,setTimeout(()=>{settling.delete(agent.id);service.invalidate(agent.id);changes.publish();},1000));}
  }));
  server.handle(changesRpc,(input,context)=>{
    if(!input.enabled||context.signal.aborted)return;
    let remove=()=>{};
    remove=changes.subscribe(revision=>{void context.push({revision}).catch(()=>remove());});
    context.signal.addEventListener('abort',()=>remove(),{once:true});
  });
  server.handle(remoteReadRpc,observation=>remote.read(observation));
  server.handle(remoteSaveRpc,async input=>{const task=await remote.save(input);changes.publish();return task;});
  server.handle(boardRpc,(_,ctx)=>service.board(ctx.paseo));
  server.handle(detailRpc,(input,ctx)=>service.detail(ctx.paseo,input.id));
  server.handle(saveRpc,async(input,ctx)=>{const task=await service.save(ctx.paseo,input);changes.publish();return task;});
  return ()=>{closeTokens();removeHooks.forEach(remove=>remove());settling.forEach(timer=>clearTimeout(timer));settling.clear();changes.close();};
}
