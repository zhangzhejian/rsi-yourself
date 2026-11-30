/** Payload-free invalidations: no conversation text is sent over the event stream. */
export class LiveChanges {
  private listeners=new Set<(revision:number)=>void>();
  private revision=0;
  publish(){this.revision++;for(const listener of this.listeners)listener(this.revision);}
  subscribe(listener:(revision:number)=>void){this.listeners.add(listener);listener(this.revision);return()=>{this.listeners.delete(listener);};}
  close(){this.listeners.clear();}
}
