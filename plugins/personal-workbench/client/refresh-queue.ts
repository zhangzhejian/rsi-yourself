/** Debounce bursts without losing an event that arrives during a request. */
export function refreshQueue(run:()=>Promise<void>,delay=200){
  let stopped=false,running=false,pending=false,timer:ReturnType<typeof setTimeout>|undefined;
  async function flush(){timer=undefined;if(stopped||running)return;running=true;pending=false;try{await run();}finally{running=false;if(pending&&!stopped)timer=setTimeout(()=>void flush(),delay);}}
  return {request(){if(stopped)return;pending=true;if(!running&&!timer)timer=setTimeout(()=>void flush(),delay);},dispose(){stopped=true;if(timer)clearTimeout(timer);}};
}
