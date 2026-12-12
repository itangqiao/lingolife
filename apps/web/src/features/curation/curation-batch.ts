export type CurationDraft={part:string;meaning:string;example:string;selected:boolean;splitParent?:boolean};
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
      if(draft.selected||draft.splitParent||!draftFieldsValid(draft)||used.has(pairKey(draft)))continue;
      used.add(pairKey(draft));picks.push({wordId:row.wordId,index});remaining--;
    }
  }
  return picks;
}
export function batchPreviewCounts(items:readonly {wordId:string;example:string}[]){
  return {words:new Set(items.map(item=>item.wordId)).size,senses:items.length,missingExample:items.filter(item=>!item.example.trim()).length};
}

export function stageDictionaryDrafts(drafts:readonly CurationDraft[],existing:readonly {part:string;meaning:string}[],candidates:readonly {part:string;meaning:string}[]){
 const used=new Set([...drafts,...existing].map(pairKey));
 const additions:CurationDraft[]=[];
 for(const candidate of candidates){
  const draft={part:candidate.part.trim(),meaning:candidate.meaning.trim(),example:'',selected:false};
  if(!draftFieldsValid(draft)||used.has(pairKey(draft)))continue;
  used.add(pairKey(draft));additions.push(draft);
 }
 if(!additions.length)return {drafts:[...drafts],added:0};
 // Drop only completely empty, unselected placeholders. Preserve all edits.
 return {drafts:[...drafts.filter(d=>d.selected||d.part.trim()||d.meaning.trim()||d.example.trim()),...additions],added:additions.length};
}

export function reviewDrafts(rows:readonly CurationRow[]){
 const out:{wordId:string;index:number;draft:CurationDraft}[]=[];
 for(const row of rows){
  const used=new Set([...row.existing,...row.drafts.filter(d=>d.selected)].map(pairKey));
  for(const [index,draft] of row.drafts.entries()){
   if(draft.selected||draft.splitParent||!draftFieldsValid(draft)||used.has(pairKey(draft)))continue;
   out.push({wordId:row.wordId,index,draft});
  }
 }
 return out;
}
export function curationReviewShortcut(event:{key:string;repeat:boolean;modified:boolean;composing:boolean;blocked:boolean}){
 if(event.repeat||event.modified||event.composing||event.blocked)return null;
 return event.key==='1'?'approve':event.key==='2'?'skip':null;
}

export type DenseDraftFilter='all'|'ready'|'selected'|'attention';
export function denseDraftRows(rows:readonly CurationRow[]){
 return rows.flatMap(row=>{
  const existing=new Set(row.existing.map(pairKey));
  const selected=new Map<string,number>();
  for(const draft of row.drafts)if(draft.selected)selected.set(pairKey(draft),(selected.get(pairKey(draft))||0)+1);
  return row.drafts.map((draft,index)=>{
   const key=pairKey(draft);
   const reason=draft.splitParent?'拆分原稿':!draftFieldsValid(draft)?'字段待完善':existing.has(key)||(selected.get(key)||0)>(draft.selected?1:0)?'重复义项':'';
   const status=draft.selected?'selected':reason?'attention':'ready';
   return {wordId:row.wordId,index,draft,reason,status} as const;
  });
 });
}
export function filterDenseDraftRows<T extends {status:'selected'|'attention'|'ready';reason:string}>(rows:readonly T[],filter:DenseDraftFilter):T[]{
 return rows.filter(row=>filter==='all'||(filter==='attention'?!!row.reason:row.status===filter));
}
