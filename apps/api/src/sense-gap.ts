const known=new Set(['PASSIVE','LEARNING','ACTIVE']);
export type SenseGapRow={id:string;wordId:string;wordMastery:string;meaning:string;activeSenses:number;dueAt:Date|null};
export function senseGapScope<T extends SenseGapRow>(rows:readonly T[],multiOnly:boolean,knownOnly:boolean,now:Date){
 const scoped=rows.filter(r=>r.meaning.trim()&&(!multiOnly||r.activeSenses>=2));
 const gaps=scoped.filter(r=>known.has(r.wordMastery));
 const ready=(r:SenseGapRow)=>!r.dueAt||r.dueAt<=now;
 const readyGaps=gaps.filter(ready);
 return {items:(knownOnly?gaps:scoped).filter(ready),summary:{headwords:new Set(gaps.map(r=>r.wordId)).size,senses:gaps.length,ready:readyGaps.length,cooling:gaps.length-readyGaps.length}};
}
