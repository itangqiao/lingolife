export type SpecialtyKind='sense'|'collocation';
export const specialtyGoals={sense:20,collocation:10} as const;
export function specialtyProgress(kind:SpecialtyKind,events:readonly {kind:string;entityId:string;action:string}[]){
 const relevant=events.filter(e=>e.kind===kind&&(e.action==='known'||e.action==='later'));
 const processed=new Set(relevant.map(e=>e.entityId)).size;
 const confirmed=new Set(relevant.filter(e=>e.action==='known').map(e=>e.entityId)).size;
 const deferred=new Set(relevant.filter(e=>e.action==='later').map(e=>e.entityId)).size;
 return {goal:specialtyGoals[kind],processed,confirmed,deferred,left:Math.max(0,specialtyGoals[kind]-processed)};
}
export function specialtyTarget(left:number,available:number){return Math.max(0,Math.min(left,available,100))}
