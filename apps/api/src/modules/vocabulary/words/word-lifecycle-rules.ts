export const milestoneKinds=['collected','knownImport','promotion','context','recall','output'] as const;
export type MilestoneKind=typeof milestoneKinds[number];
export type LifeEvent={id:string;kind:string;at:Date;before?:string|null;after?:string;source?:string;correct?:boolean};
export type FirstEvidence={kind:MilestoneKind;at:Date|null};
export function wordLifecycle(first:readonly FirstEvidence[],events:readonly LifeEvent[],now:Date){
 const valid=(at:Date|null):at is Date=>!!at&&Number.isFinite(at.getTime())&&at.getTime()<=now.getTime();
 const milestones=milestoneKinds.map(kind=>{
  const times=first.filter(e=>e.kind===kind&&valid(e.at)).map(e=>e.at!.getTime());
  return {kind,at:times.length?new Date(Math.min(...times)).toISOString():null};
 });
 const unique=new Map<string,LifeEvent>();
 for(const e of events){if(valid(e.at))unique.set(JSON.stringify([e.kind,e.id]),e)}
 const ordered=[...unique.values()].sort((a,b)=>b.at.getTime()-a.at.getTime()||a.kind.localeCompare(b.kind)||a.id.localeCompare(b.id));
 return {milestones,recent:ordered.slice(0,20).map(e=>({...e,at:e.at.toISOString()})),hasMore:ordered.length>20};
}
