import {validTargetTerms} from '../../reading/model/reading-lab-draft.ts';
export type SenseContext={wordId:string;knownCount:number;known:{id:string;part:string;meaning:string;example:string;mastery:string}[]};
type SenseItem={id:string;wordId:string;headword:string;kind:string};
export function groupSenseBatch<T extends SenseItem>(rows:readonly T[],contexts:readonly SenseContext[]){
 const contextByWord=new Map(contexts.map(row=>[row.wordId,row]));
 const groups=new Map<string,{wordId:string;headword:string;items:T[];context:SenseContext|null}>();
 for(const item of rows){
  if(item.kind!=='sense')continue;
  const group=groups.get(item.wordId)??{wordId:item.wordId,headword:item.headword,items:[],context:contextByWord.get(item.wordId)??null};
  group.items.push(item);groups.set(item.wordId,group);
 }
 return [...groups.values()];
}

// Establish the group order before persisting a batch; removing one sense cannot jump to another word.
export function orderSenseBatch<T extends SenseItem>(rows:readonly T[]):T[]{
 return groupSenseBatch(rows,[]).flatMap(group=>group.items);
}

export function senseReadingSelection(rows:readonly {kind:string;text:string;action:'known'|'later'}[]){
 const terms:string[]=[];
 for(const action of ['later','known'] as const)for(const row of rows){
  if(row.kind!=='sense'||row.action!==action)continue;
  const term=row.text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").trim();
  if(term.includes(' ')||!validTargetTerms([term])||terms.includes(term)||[...terms,term].join(', ').length>500)continue;
  terms.push(term);if(terms.length===8)return terms;
 }
 return terms;
}
