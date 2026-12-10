// Only slow route transitions need a visible loading indicator. The previous
// page remains mounted while Vue Router resolves lazy components and guards.
type Scheduler={schedule:(callback:()=>void,ms:number)=>ReturnType<typeof setTimeout>;cancel:(timer:ReturnType<typeof setTimeout>)=>void};
const defaultScheduler:Scheduler={schedule:(callback,ms)=>setTimeout(callback,ms),cancel:timer=>clearTimeout(timer)};
export function createDelayedPending<T>(publish:(value:T|null)=>void,delay=150,scheduler:Scheduler=defaultScheduler){
  let active:{target:T;timer:ReturnType<typeof setTimeout>|null}|null=null;
  function clear(){
    if(active?.timer!=null)scheduler.cancel(active.timer);
    active=null;
    publish(null);
  }
  function start(target:T){
    clear();
    const ticket={target,timer:null as ReturnType<typeof setTimeout>|null};
    active=ticket;
    ticket.timer=scheduler.schedule(()=>{
      if(active!==ticket)return;
      ticket.timer=null;
      publish(target);
    },delay);
  }
  function finish(target:T,cancelledByDuplicate=false){
    if(cancelledByDuplicate||active?.target===target)clear();
  }
  return {start,finish,clear};
}
