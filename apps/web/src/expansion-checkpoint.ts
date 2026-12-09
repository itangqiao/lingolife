export type Identity={id:string;kind:string;senseFingerprint?:string;fingerprint?:string;version?:number};
export const expansionCheckpointKey='lingolife.expansion.checkpoint.v1';
export function restoreExpansion<T extends Identity>(saved:Identity[],fresh:T[]){
 const map=new Map(fresh.map(x=>[x.id,x]));
 return saved.flatMap(old=>{const row=map.get(old.id);return row&&old.kind===row.kind&&old.senseFingerprint===row.senseFingerprint&&old.fingerprint===row.fingerprint&&old.version===row.version?[row]:[]});
}
