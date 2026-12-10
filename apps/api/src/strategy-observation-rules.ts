export function parseStrategyObservation(raw:unknown,now:Date){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const v=raw as {date?:unknown;label?:unknown};
 if(typeof v.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||typeof v.label!=='string'||!v.label.trim()||v.label.length>80||/[\u0000-\u001f\u007f]/.test(v.label))return null;
 const at=Date.parse(v.date+'T00:00:00Z');
 if(!Number.isFinite(at)||new Date(at).toISOString().slice(0,10)!==v.date)return null;
 const today=new Date(now.getTime()+8*3600000).toISOString().slice(0,10);
 const first=new Date(Date.parse(today+'T00:00:00Z')-358*86400000).toISOString().slice(0,10);
 if(v.date<first||v.date>today)return null;
 return {date:v.date,label:v.label.trim()};
}

export type StrategyFilter={status:'all'|'pending'|'frozen';q:string;cursor:string|null};
export function parseStrategyFilter(status:unknown='all',q:unknown='',cursor:unknown=null):StrategyFilter|null{
 if(status!=='all'&&status!=='pending'&&status!=='frozen')return null;
 if(typeof q!=='string'||q.length>80||/[\u0000-\u001f\u007f]/.test(q))return null;
 if(cursor!==null&&(typeof cursor!=='string'||!cursor||cursor.length>100||!/^[a-zA-Z0-9_-]+$/.test(cursor)))return null;
 return {status,q:q.trim(),cursor};
}
export function strategyOverlapCounts(items:readonly {id:string;date:string}[],counts:readonly {date:string;count:number}[]){
 const dates=counts.map(r=>({at:Date.parse(r.date+'T00:00:00Z'),count:r.count}));
 return Object.fromEntries(items.map(item=>{const at=Date.parse(item.date+'T00:00:00Z');return [item.id,Math.max(0,dates.reduce((n,r)=>n+(Math.abs(at-r.at)<=14*86400000?r.count:0),0)-1)]}));
}

export function strategyDailyWindow(now:Date){
 const today=new Date(now.getTime()+8*3600000).toISOString().slice(0,10);
 const first=new Date(Date.parse(today+'T00:00:00Z')-7*86400000).toISOString().slice(0,10);
 return {today,first};
}
export function observedStrategyDays(date:string,today:string){
 return Math.max(0,Math.min(7,Math.round((Date.parse(today+'T00:00:00Z')-Date.parse(date+'T00:00:00Z'))/86400000)-1));
}

export type StrategyExecutionStatus='done'|'partial'|'skipped';
export function parseStrategyExecution(raw:unknown,adjusted:string,now:Date){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
 const {date,status}=raw as {date?:unknown;status?:unknown};
 const {today,first}=strategyDailyWindow(now);
 if(date!==today||adjusted<first||adjusted>=today)return null;
 if(status!=='done'&&status!=='partial'&&status!=='skipped')return null;
 return {date:today,status:status as StrategyExecutionStatus};
}
