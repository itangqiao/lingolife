type Submitted={wordId:string;part:string;meaning:string;example:string;fingerprint:string};
type Created={id:string;wordId:string;fingerprint:string;updatedAt?:Date};
export function curationBatchItems(items:readonly Submitted[],created:readonly Created[],names:ReadonlyMap<string,string>){
 const ids=new Map(created.map(s=>[JSON.stringify([s.wordId,s.fingerprint]),s]));
 if(ids.size!==created.length)throw Error('Invalid created sense snapshot');
 const rows=items.map(item=>{
  const wordText=names.get(item.wordId);
  if(wordText===undefined)throw Error('Missing word snapshot');
  const key=JSON.stringify([item.wordId,item.fingerprint]);
  const sense=ids.get(key),senseId=sense?.id||null;
  ids.delete(key);
  return {...item,wordText,senseId,createdUpdatedAt:sense?.updatedAt?.toISOString()??null,outcome:senseId?'created':'duplicate'};
 });
 if(ids.size)throw Error('Unexpected created sense snapshot');
 return rows;
}
