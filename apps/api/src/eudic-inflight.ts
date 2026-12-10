// Coalesce concurrent requests only. No persistent or cross-session dictionary cache.
export class InFlightLookup<T>{
 private pending=new Map<string,Promise<T>>();
 run(key:string,load:()=>Promise<T>):Promise<T>{
  const existing=this.pending.get(key);if(existing)return existing;
  const task=Promise.resolve().then(load);
  this.pending.set(key,task);
  const clear=()=>{if(this.pending.get(key)===task)this.pending.delete(key)};
  void task.then(clear,clear);
  return task;
 }
}
