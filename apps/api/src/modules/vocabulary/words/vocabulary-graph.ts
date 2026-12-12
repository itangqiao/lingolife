import {reviewFingerprint,type ReviewWord} from '../../practice/formation-review';
export type GraphSense={id:string;fingerprint:string;archivedAt:Date|null};
export type GraphCollocation={senseId:string;senseFingerprint:string;archivedAt:Date|null};
export function currentGraphCollocations<T extends GraphCollocation>(sense:GraphSense,rows:readonly T[]){
 return sense.archivedAt?[]:rows.filter(row=>!row.archivedAt&&row.senseId===sense.id&&row.senseFingerprint===sense.fingerprint);
}
type Relation={status:string;lessonId:string;base:string;derived:string;baseWordId:string;derivedWordId:string;fingerprint:string};
export function relationEvidence(relation:Relation,base:ReviewWord|undefined,derived:ReviewWord|undefined){
 if(relation.status!=='accepted')return 'excluded' as const;
 if(!base||!derived||base.id!==relation.baseWordId||derived.id!==relation.derivedWordId||base.normalized!==relation.base||derived.normalized!==relation.derived)return 'stale' as const;
 return reviewFingerprint(relation,base,derived)===relation.fingerprint?'accepted' as const:'stale' as const;
}
export function bounded<T>(items:readonly T[],limit:number){return {items:items.slice(0,limit),more:Math.max(0,items.length-limit)}}
