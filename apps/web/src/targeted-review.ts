export function parseTargetedReview(raw:unknown):string[]|null{
 if(raw===undefined)return null;
 const values=Array.isArray(raw)?raw:[raw];
 if(values.length<1||values.length>10||values.some(v=>typeof v!=='string'||!v.trim()||v!==v.trim()||v.length>200))return [];
 return [...new Set(values as string[])];
}
export function targetedReviewWords<T extends {id:string;meaning:string}>(ids:readonly string[],words:readonly T[]){
 const byId=new Map(words.map(w=>[w.id,w])),selected:T[]=[];let missing=0,needsMeaning=0;
 for(const id of new Set(ids)){const w=byId.get(id);if(!w){missing++;continue}if(!w.meaning.trim()){needsMeaning++;continue}selected.push(w)}
 return {selected,missing,needsMeaning};
}
