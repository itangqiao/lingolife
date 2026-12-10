export type BatchItem={kind:'sense'|'collocation';wordId:string;expectedText:string;snapshotId:string;part?:string;meaning:string;example?:string;sourceLine?:string;pos?:string;relation?:string;partner?:string;senseId?:string;senseFingerprint?:string;phrase?:string};
export const gapDraftKey='lingolife:breadth-gap-drafts:v1';
export const maxGapDrafts=50;
export function gapIdentity(i:BatchItem){
 return JSON.stringify(i.kind==='sense'?[i.kind,i.wordId,i.snapshotId,i.sourceLine,i.part?.trim(),i.meaning.trim()]:[i.kind,i.wordId,i.snapshotId,i.pos,i.relation,i.partner,i.senseId,i.senseFingerprint,i.phrase?.trim(),i.meaning.trim()]);
}
const field=(v:unknown,max:number,required=true):v is string=>typeof v==='string'&&v.length<=max&&(!required||!!v.trim());
export function validGapDraft(v:unknown):v is BatchItem{
 if(!v||typeof v!=='object'||Array.isArray(v))return false;
 const d=v as Record<string,unknown>;
 if(!field(d.wordId,200)||!field(d.expectedText,200)||!field(d.snapshotId,128)||!field(d.meaning,d.kind==='collocation'?1000:2000))return false;
 if(d.kind==='sense')return field(d.part,100)&&field(d.sourceLine,2200)&&(d.example===undefined||field(d.example,4000,false));
 if(d.kind==='collocation')return field(d.pos,32)&&field(d.relation,32)&&field(d.partner,200)&&field(d.senseId,200)&&field(d.senseFingerprint,200)&&field(d.phrase,200);
 return false;
}
// Decode only this version, validate all rows and strip unknown properties before POST.
export function decodeGapDrafts(raw:string|null):BatchItem[]{
 if(raw===null)return [];
 const data:unknown=JSON.parse(raw);
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('无效审核缓存');
 const payload=data as {version?:unknown;items?:unknown};
 if(payload.version!==1||!Array.isArray(payload.items)||payload.items.length>maxGapDrafts||!payload.items.every(validGapDraft))throw Error('无效审核缓存');
 const rows=payload.items.map((d:BatchItem):BatchItem=>{
  const common={wordId:d.wordId,expectedText:d.expectedText,snapshotId:d.snapshotId,meaning:d.meaning};
  return d.kind==='sense'?{...common,kind:'sense',part:d.part,example:d.example,sourceLine:d.sourceLine}:{...common,kind:'collocation',pos:d.pos,relation:d.relation,partner:d.partner,senseId:d.senseId,senseFingerprint:d.senseFingerprint,phrase:d.phrase};
 });
 if(new Set(rows.map(gapIdentity)).size!==rows.length)throw Error('重复审核缓存');
 return rows;
}
export function upsertGapDraft(rows:readonly BatchItem[],item:BatchItem):BatchItem[]{
 if(!validGapDraft(item))throw Error('候选资料不完整或超长');
 const index=rows.findIndex(r=>gapIdentity(r)===gapIdentity(item));
 if(index<0&&rows.length>=maxGapDrafts)throw Error('审核清单已满');
 return index<0?[...rows,{...item}]:rows.map((r,i)=>i===index?{...item}:r);
}
