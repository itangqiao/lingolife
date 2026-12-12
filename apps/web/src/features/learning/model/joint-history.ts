import {decodeJointSnapshot,type JointSnapshot} from './joint-progress.ts';
export type ArchivedJointPlan={plan:JointSnapshot;until:string};
export type JointPlanStore={version:2;current:JointSnapshot|null;history:ArchivedJointPlan[]};
export const jointHistoryLimit=30;
function validUntil(plan:JointSnapshot,until:unknown):until is string{
 return typeof until==='string'&&Number.isFinite(Date.parse(until))&&new Date(until).toISOString()===until&&until>plan.since;
}
export function decodeJointPlanStore(raw:string|null):JointPlanStore{
 if(raw===null)return {version:2,current:null,history:[]};
 const value=JSON.parse(raw);
 if(value?.version===1)return {version:2,current:decodeJointSnapshot(raw),history:[]};
 if(value?.version!==2||!('current' in value)||!Array.isArray(value.history)||value.history.length>jointHistoryLimit)throw Error('本机计划历史格式无效');
 const current=value.current===null?null:decodeJointSnapshot(JSON.stringify(value.current));
 const history:ArchivedJointPlan[]=value.history.map((entry:unknown)=>{
  if(!entry||typeof entry!=='object'||!('plan' in entry)||!('until' in entry))throw Error('本机计划历史格式无效');
  const plan=decodeJointSnapshot(JSON.stringify(entry.plan));
  if(!plan||!validUntil(plan,entry.until))throw Error('本机计划历史时间无效');
  return {plan,until:entry.until};
 });
 let boundary=current?.since;
 for(const item of history){
  if(boundary&&item.until>boundary)throw Error('本机计划历史范围重叠');
  boundary=item.plan.since;
 }
 return {version:2,current,history};
}
export function replaceJointPlan(store:JointPlanStore,next:JointSnapshot):JointPlanStore{
 if(store.current&&next.since<=store.current.since)throw Error('新计划时间须晚于旧计划，请重新获取建议。');
 const history=store.current?[{plan:store.current,until:next.since},...store.history]:store.history;
 return decodeJointPlanStore(JSON.stringify({version:2,current:next,history:history.slice(0,jointHistoryLimit)}));
}
