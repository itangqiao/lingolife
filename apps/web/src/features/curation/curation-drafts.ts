import type { CurationDraft } from './curation-batch';
export const draftCacheKey='lingolife:curation-drafts:v1';
export const draftCacheChanged='lingolife:curation-drafts-changed';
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
// A retained editor may have read the same word before another surface staged rows.
export function updateCurrentDraft(latest:readonly DraftEntry[],baseline:readonly DraftEntry[],entry:DraftEntry){
 const sameWord=(item:DraftEntry)=>item.bankId===entry.bankId&&item.wordId===entry.wordId;
 function signature(item:DraftEntry|undefined){return item?JSON.stringify([item.text,item.drafts.map(d=>[d.part,d.meaning,d.example,d.selected,!!d.splitParent])]):''}
 if(signature(latest.find(sameWord))!==signature(baseline.find(sameWord)))return null;
 return upsertDraft(latest,entry);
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
const normalizeSenseField=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLowerCase();
export function draftSenseKey(wordId:string,part:string,meaning:string){return JSON.stringify([wordId,normalizeSenseField(part),normalizeSenseField(meaning)])}
export function countInvalidSelection(items:ReturnType<typeof selectedBankDrafts>){
  const seen=new Set<string>();let invalid=0;
  for(const item of items){
    const key=draftSenseKey(item.wordId,item.part,item.meaning);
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

export type PasteTarget={wordId:string;text:string;drafts:readonly CurationDraft[];existing:readonly {part:string;meaning:string}[]};
export type PasteRow={line:number;word:string;wordId:string;draft:CurationDraft};
export type PasteIssue={line:number;word:string;reason:string;kind?:'duplicate'};
export function pasteHeadwords(raw:string,maxRows=100):string[]{
  const lines=raw.replace(/^\uFEFF/u,'').split(/\r\n|\n|\r/u).filter(l=>l.trim());
  if(lines.length>maxRows)return [];
  return [...new Set(lines.map(line=>line.split('\t')[0].trim()).filter(word=>word.length>0&&word.length<=200))];
}
export type LookupTarget={wordId:string;text:string;existing:{part:string;meaning:string}[]};
export function mergePasteTargets(found:readonly LookupTarget[],cache:readonly DraftEntry[],bankId:string,page:readonly PasteTarget[]):PasteTarget[]{
  return found.map(target=>{
    const current=page.find(p=>p.wordId===target.wordId&&p.text===target.text);
    const cached=cache.find(e=>e.bankId===bankId&&e.wordId===target.wordId);
    return {...target,drafts:current?.drafts||(cached?restoreDraft(cached,target.text):[])};
  });
}
// TSV is deliberately literal: no inferred word forms, POS/meaning pairing or fuzzy matches.
export function planDraftPaste(raw:string,targets:readonly PasteTarget[],maxRows=100):{rows:PasteRow[];issues:PasteIssue[];overflow:boolean}{
  const lines=raw.replace(/^\uFEFF/u,'').split(/\r\n|\n|\r/u).map((text,i)=>({text,line:i+1})).filter(l=>l.text.trim());
  if(lines.length>maxRows)return {rows:[],issues:[],overflow:true};
  const rows:PasteRow[]=[],issues:PasteIssue[]=[];
  const seen=new Set<string>();
  const key=draftSenseKey;
  for(const target of targets)for(const d of [...target.drafts,...target.existing])seen.add(key(target.wordId,d.part,d.meaning));
  for(const line of lines){
    const fields=line.text.split('\t').map(s=>s.trim());
    const [word='',part='',meaning='',example='']=fields;
    const reject=(reason:string,kind?:PasteIssue['kind'])=>issues.push({line:line.line,word,reason,...(kind?{kind}:{})});
    if(fields.length<3||fields.length>4||!word||!part||!meaning){reject('需要单词、词性、具体释义三列，例句为可选第四列');continue}
    if(word.length>200||part.length>100||meaning.length>2000||example.length>4000){reject('字段超过长度限制');continue}
    const matches=targets.filter(t=>t.text===word);
    if(matches.length!==1){reject(matches.length?'当前词库词头有歧义':'当前词库没有精确匹配词条');continue}
    const target=matches[0],fingerprint=key(target.wordId,part,meaning);
    if(seen.has(fingerprint)){reject('与已有义项、草稿或本次粘贴重复','duplicate');continue}
    seen.add(fingerprint);
    rows.push({line:line.line,word,wordId:target.wordId,draft:{part,meaning,example,selected:false}});
  }
  return {rows,issues,overflow:false};
}
export function appendPastedDrafts(current:readonly CurationDraft[],incoming:readonly CurationDraft[]):CurationDraft[]{
  // Preserve edited/selected drafts and replace only completely empty unselected placeholders.
  return [...current.filter(d=>d.selected||d.part.trim()||d.meaning.trim()||d.example.trim()),...incoming.map(d=>({...d,selected:false}))];
}

export function stageStudioCards(entries:readonly DraftEntry[],bankId:string,targets:readonly LookupTarget[],raw:string,selectedLines:readonly number[],selectForSave:boolean){
 const merged=mergePasteTargets(targets,entries,bankId,[]);
 const plan=planDraftPaste(raw,merged);
 const lines=new Set(selectedLines),rows=plan.rows.filter(row=>lines.has(row.line));
 if(plan.overflow||!rows.length||lines.size!==selectedLines.length||rows.length!==lines.size)throw Error('所选候选已变化，请重新匹配');
 const groups=new Map<string,CurationDraft[]>();
 for(const row of rows){const group=groups.get(row.wordId)||[];group.push({...row.draft,selected:selectForSave});groups.set(row.wordId,group)}
 let next=[...entries];
 for(const [wordId,incoming] of groups){
  const target=merged.find(t=>t.wordId===wordId);
  if(!target)throw Error('词条匹配已失效');
  const drafts=appendPastedDrafts(target.drafts,incoming);
  if(selectForSave)for(const draft of drafts.slice(-incoming.length))draft.selected=true;
  next=upsertDraft(next,{bankId,wordId,text:target.text,drafts});
 }
 if(selectForSave){const selected=selectedBankDrafts(next,bankId);if(selected.length>100||countInvalidSelection(selected))throw Error('当前词库待提交清单超过 100 条或有无效选择，请先处理现有清单，或仅加入草稿');}
 return {entries:next,staged:rows.length};
}
