const known=new Set(['PASSIVE','LEARNING','ACTIVE']);
export type SenseGapRow={id:string;wordId:string;wordMastery:string;meaning:string;activeSenses:number;dueAt:Date|null};
export function senseGapScope<T extends SenseGapRow>(rows:readonly T[],multiOnly:boolean,knownOnly:boolean,now:Date){
 const scoped=rows.filter(r=>r.meaning.trim()&&(!multiOnly||r.activeSenses>=2));
 const gaps=scoped.filter(r=>known.has(r.wordMastery));
 const ready=(r:SenseGapRow)=>!r.dueAt||r.dueAt<=now;
 const readyGaps=gaps.filter(ready);
 return {items:(knownOnly?gaps:scoped).filter(ready),summary:{headwords:new Set(gaps.map(r=>r.wordId)).size,senses:gaps.length,ready:readyGaps.length,cooling:gaps.length-readyGaps.length}};
}

export function familiarRankedSense(wordMastery:string,rank:number|null){
 return known.has(wordMastery)&&rank!==null&&Number.isInteger(rank)&&rank>=1&&rank<=10000;
}
// Input is the existing eligible, frequency-ordered queue. Keep due items first,
// then prioritize ranked familiar headwords among fresh items, preserving each tier's order.
export function prioritizeScheduledSenses<T extends {dueAt?:Date|null;familiarRanked?:boolean}>(items:readonly T[]):T[]{
 const due:T[]=[],familiar:T[]=[],other:T[]=[];
 for(const item of items)(item.dueAt?due:item.familiarRanked===true?familiar:other).push(item);
 return [...due,...familiar,...other];
}
