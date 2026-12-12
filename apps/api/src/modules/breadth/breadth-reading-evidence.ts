import {normalizeStoryTerm} from '../story/story-forms';
export type ReadingEvidence={documents:number;positions:number};
export const readingEvidenceKey=normalizeStoryTerm;
export type ReadingSample={id:string;text:string|null};
export const readingSampleLimit=10;
export const readingCharacterLimit=100000;
export function readingSampleEvidence(documents:readonly ReadingSample[],candidates:ReadonlySet<string>,tokenize:(text:string)=>string[]){
 const seen=new Set<string>(),evidence=new Map<string,ReadingEvidence>();
 let duplicate=0,oversized=0,empty=0,tokens=0,analyzed=0;
 for(const doc of documents.slice(0,readingSampleLimit)){
  if(doc.text===null||doc.text.length>readingCharacterLimit){oversized++;continue}
  const text=doc.text.trim();
  if(!text){empty++;continue}
  if(seen.has(text)){duplicate++;continue}
  seen.add(text);
  const words=tokenize(text);if(!words.length){empty++;continue}
  analyzed++;tokens+=words.length;
  const counts=new Map<string,number>();
  for(const word of words)if(candidates.has(word))counts.set(word,(counts.get(word)??0)+1);
  for(const [word,count] of counts){const old=evidence.get(word)??{documents:0,positions:0};evidence.set(word,{documents:old.documents+1,positions:old.positions+count})}
 }
 return {evidence,scope:{sampled:Math.min(documents.length,readingSampleLimit),analyzed,duplicate,oversized,empty,tokens}};
}
export function potentialReadingCoverage(rows:readonly {id:string;readingKey?:string;reading?:ReadingEvidence}[],tokens:number){
 const seen=new Set<string>();let positions=0;
 for(const row of rows){const key=row.readingKey??row.id;if(seen.has(key))continue;seen.add(key);positions+=row.reading?.positions??0}
 return {positions,percent:tokens>0?Math.round(positions/tokens*1000)/10:null};
}
