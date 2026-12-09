import type { CurationDraft } from './curation-batch';
export const draftCacheKey='lingolife:curation-drafts:v1';
export type DraftEntry={bankId:string;wordId:string;text:string;drafts:CurationDraft[]};
function isDraft(value:unknown):value is CurationDraft{
  if(!value||typeof value!=='object')return false;
  const d=value as Record<string,unknown>;
  return typeof d.part==='string'&&typeof d.meaning==='string'&&typeof d.example==='string'&&typeof d.selected==='boolean'&&(d.splitParent===undefined||typeof d.splitParent==='boolean');
}
export function decodeDraftCache(raw:string|null):DraftEntry[]{
  if(raw===null)return [];
  const data:unknown=JSON.parse(raw);
  if(!Array.isArray(data)||!data.every(entry=>entry&&typeof entry.bankId==='string'&&typeof entry.wordId==='string'&&typeof entry.text==='string'&&Array.isArray(entry.drafts)&&entry.drafts.length>0&&entry.drafts.every(isDraft)))throw new Error('Invalid curation draft cache');
  const entries:DraftEntry[]=data;
  return entries.reduce<DraftEntry[]>((all,entry)=>upsertDraft(all,entry),[]);
}
export function upsertDraft(entries:readonly DraftEntry[],entry:DraftEntry):DraftEntry[]{
  const next=entries.filter(e=>e.bankId!==entry.bankId||e.wordId!==entry.wordId);
  if(entry.drafts.length)next.push({...entry,drafts:entry.drafts.map(d=>({...d}))});
  return next;
}
export function restoreDraft(entry:DraftEntry,text:string):CurationDraft[]{
  return entry.drafts.map(d=>({...d,selected:entry.text===text&&d.selected}));
}
export function remainingAfterSave(drafts:readonly CurationDraft[]):CurationDraft[]{
  return drafts.filter(d=>!d.selected).map(d=>({...d}));
}

export function selectedBankDrafts(entries:readonly DraftEntry[],bankId:string){
  return entries.filter(e=>e.bankId===bankId).flatMap(e=>e.drafts.filter(d=>d.selected).map(d=>({wordId:e.wordId,expectedText:e.text,part:d.part.trim(),meaning:d.meaning.trim(),example:d.example.trim()})));
}
export function countInvalidSelection(items:ReturnType<typeof selectedBankDrafts>){
  const seen=new Set<string>();let invalid=0;
  for(const item of items){
    const key=JSON.stringify([item.wordId,item.part,item.meaning]);
    if(!item.part||!item.meaning||item.part.length>100||item.meaning.length>2000||item.example.length>4000||seen.has(key))invalid++;
    seen.add(key);
  }
  return invalid;
}

export function selectedDraftRows(entries:readonly DraftEntry[],bankId:string){
  return entries.filter(entry=>entry.bankId===bankId).flatMap(entry=>entry.drafts.flatMap((draft,index)=>draft.selected?[{entry,index,draft}]:[]));
}

// A stale UI row must never deselect a different draft after a list edit.
export function deselectDraftAt(drafts:readonly CurationDraft[],index:number,expected:CurationDraft):CurationDraft[]|null{
  const current=drafts[index];
  if(!current?.selected||!expected.selected||current.part!==expected.part||current.meaning!==expected.meaning||current.example!==expected.example)return null;
  return drafts.map((draft,i)=>i===index?{...draft,selected:false}:{...draft});
}
