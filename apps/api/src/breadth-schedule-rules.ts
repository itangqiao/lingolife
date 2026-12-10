export type SpecialtyKind='sense'|'collocation';
export const specialtyGoals={sense:20,collocation:10} as const;
export function specialtyProgress(kind:SpecialtyKind,events:readonly {kind:string;entityId:string;action:string}[],goal:number=specialtyGoals[kind]){
 const relevant=events.filter(e=>e.kind===kind&&(e.action==='known'||e.action==='later'));
 const processed=new Set(relevant.map(e=>e.entityId)).size;
 const confirmed=new Set(relevant.filter(e=>e.action==='known').map(e=>e.entityId)).size;
 const deferred=new Set(relevant.filter(e=>e.action==='later').map(e=>e.entityId)).size;
 return {goal,processed,confirmed,deferred,left:Math.max(0,goal-processed)};
}
export function specialtyTarget(left:number,available:number){return Math.max(0,Math.min(left,available,100))}

const DAY=86400000,OFFSET=8*3600000;
type TimedDecision={kind:string;entityId:string;action:string;createdAt:Date};
export function specialtyDailyProgress(kind:SpecialtyKind,events:readonly TimedDecision[],now:Date){
 const day=(d:Date)=>new Date(d.getTime()+OFFSET).toISOString().slice(0,10);
 const start=Date.parse(day(now)+'T00:00:00Z')-OFFSET;
 const relevant=events.filter(e=>e.kind===kind&&(e.action==='known'||e.action==='later')&&e.createdAt<=now);
 const prior=relevant.filter(e=>e.createdAt.getTime()>=start-7*DAY&&e.createdAt.getTime()<start);
 const days=new Map<string,Set<string>>();
 for(const e of prior){const key=day(e.createdAt),ids=days.get(key)??new Set<string>();ids.add(e.entityId);days.set(key,ids)}
 const activeDays=days.size,priorItems=[...days.values()].reduce((n,ids)=>n+ids.size,0);
 const adaptive=activeDays>=3;
 const goal=adaptive?Math.max(5,Math.min(kind==='sense'?60:40,Math.round(priorItems/activeDays/5)*5)):specialtyGoals[kind];
 const today=relevant.filter(e=>e.createdAt.getTime()>=start);
 return {...specialtyProgress(kind,today,goal),adaptive,activeDays,priorItems,handledIds:[...new Set(today.map(e=>e.entityId))]};
}
