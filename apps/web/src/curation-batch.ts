export type CurationDraft={part:string;meaning:string;example:string;selected:boolean};
type CurationRow={wordId:string;drafts:readonly CurationDraft[];existing:readonly {part:string;meaning:string}[]};
function pairKey(row:{part:string;meaning:string}){return JSON.stringify([row.part.trim(),row.meaning.trim()])}
export function draftFieldsValid(draft:CurationDraft){
  const part=draft.part.trim(),meaning=draft.meaning.trim(),example=draft.example.trim();
  return !!part&&!!meaning&&part.length<=100&&meaning.length<=2000&&example.length<=4000;
}
// Select only complete, unique draft pairs in page order, preserving explicit selections.
export function planBatchSelection(rows:readonly CurationRow[],limit:number){
  const count=rows.reduce((n,row)=>n+row.drafts.filter(d=>d.selected).length,0);
  let remaining=Math.max(0,limit-count);
  const picks:{wordId:string;index:number}[]=[];
  for(const row of rows){
    const used=new Set([...row.existing,...row.drafts.filter(d=>d.selected)].map(pairKey));
    for(const [index,draft] of row.drafts.entries()){
      if(!remaining)break;
      if(draft.selected||!draftFieldsValid(draft)||used.has(pairKey(draft)))continue;
      used.add(pairKey(draft));picks.push({wordId:row.wordId,index});remaining--;
    }
  }
  return picks;
}
export function batchPreviewCounts(items:readonly {wordId:string;example:string}[]){
  return {words:new Set(items.map(item=>item.wordId)).size,senses:items.length,missingExample:items.filter(item=>!item.example.trim()).length};
}
