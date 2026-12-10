export type JointSnapshot={version:1;since:string;total:number;sprintMinutes:number;sprintTarget:number;ids:string[];reinforcement:number;secondsPerWord:number};
export type JointStore={version:2;current:JointSnapshot|null;history:{plan:JointSnapshot;until:string}[]};
export const historyLimit=30;
const object=(x:unknown):Record<string,unknown>=>{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('无效联合计划');return x as Record<string,unknown>};
const iso=(x:unknown):x is string=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const int=(x:unknown,min:number,max:number):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
export function parseJointSnapshot(raw:unknown,now:Date):JointSnapshot{
 const p=object(raw);
 if(p.version!==1||!iso(p.since)||p.since>now.toISOString()||!int(p.total,5,30)||![5,10,20,30].includes(p.total)||!int(p.sprintMinutes,0,30)||![0,5,10,20,30].includes(p.sprintMinutes)||p.sprintMinutes>p.total||!int(p.sprintTarget,0,100)||(!p.sprintMinutes&&p.sprintTarget!==0)||!Array.isArray(p.ids)||p.ids.length>10||p.ids.some(id=>typeof id!=='string'||!id.trim()||id.length>200)||new Set(p.ids).size!==p.ids.length||!int(p.reinforcement,0,p.ids.length)||typeof p.secondsPerWord!=='number'||!Number.isFinite(p.secondsPerWord)||p.secondsPerWord<10||p.secondsPerWord>4320||p.ids.length*p.secondsPerWord>(p.total-p.sprintMinutes)*60||(!p.sprintTarget&&!p.ids.length))throw Error('无效联合计划快照');
 return {version:1,since:p.since,total:p.total,sprintMinutes:p.sprintMinutes,sprintTarget:p.sprintTarget,ids:p.ids,reinforcement:p.reinforcement,secondsPerWord:p.secondsPerWord};
}
export function parseJointStore(raw:unknown,now:Date):JointStore{
 const s=object(raw);
 if(s.version===1)return {version:2,current:parseJointSnapshot(s,now),history:[]};
 if(s.version!==2||!('current' in s)||!Array.isArray(s.history)||s.history.length>historyLimit)throw Error('无效联合计划历史');
 const current=s.current===null?null:parseJointSnapshot(s.current,now);
 let boundary=current?.since;
 const history=s.history.map(entry=>{
  const e=object(entry),plan=parseJointSnapshot(e.plan,now);
  if(!iso(e.until)||e.until<=plan.since||e.until>now.toISOString()||(boundary&&e.until>boundary))throw Error('联合计划历史时间重叠或无效');
  boundary=plan.since;return {plan,until:e.until};
 });
 return {version:2,current,history};
}
export function replaceServerJointPlan(store:JointStore,raw:unknown,now:Date):JointStore{
 const next=parseJointSnapshot({...object(raw),since:now.toISOString()},now);
 if(store.current&&next.since<=store.current.since)throw Error('新计划时间须晚于旧计划');
 if(!store.current&&store.history[0]&&next.since<store.history[0].until)throw Error('新计划时间与历史重叠');
 return {version:2,current:next,history:(store.current?[{plan:store.current,until:next.since},...store.history]:store.history).slice(0,historyLimit)};
}
export function parseJointMutation(raw:unknown){
 const x=object(raw);
 if(x.expectedRevision!==null&&!int(x.expectedRevision,1,2147483646))throw Error('无效联合计划版本');
 if(x.mode!=='save'&&x.mode!=='import')throw Error('无效联合计划操作');
 if(x.mode==='import'&&x.expectedRevision!==null)throw Error('仅空服务器可导入本机计划');
 return {mode:x.mode,expectedRevision:x.expectedRevision as number|null,payload:x.mode==='save'?x.plan:x.store};
}
