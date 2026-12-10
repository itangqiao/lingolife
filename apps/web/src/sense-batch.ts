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
