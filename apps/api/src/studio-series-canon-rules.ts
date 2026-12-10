export type SeriesCharacter={name:string;role:string;facts:string};
export type SeriesCanon={characters:SeriesCharacter[];setting:string;rules:string};
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const key=(s:string)=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ');
function field(v:unknown,max:number,required=false){if(typeof v!=='string'||v.trim().length>max||required&&!v.trim())throw Error('课程档案字段无效或过长');return v.trim()}
export function normalizeSeriesCanon(raw:unknown):SeriesCanon{
 if(!record(raw)||!Array.isArray(raw.characters)||raw.characters.length>6)throw Error('课程档案最多6名人物');
 const characters=raw.characters.map(c=>{if(!record(c))throw Error('人物档案无效');return {name:field(c.name,60,true),role:field(c.role,80,true),facts:field(c.facts,160)}});
 if(new Set(characters.map(c=>key(c.name))).size!==characters.length)throw Error('人物名称重复');
 const canon={characters,setting:field(raw.setting,200),rules:field(raw.rules,300)};
 if(!characters.length&&!canon.setting&&!canon.rules)throw Error('课程档案为空');
 if(JSON.stringify(canon).length>900)throw Error('课程档案过长，请精简至900字符以内');
 return canon;
}
export function canonInstruction(canon:SeriesCanon){return '\n课程固定档案（人物名称、身份、背景与连续性约束；情节发展可以改变状态，但须交代原因）：'+JSON.stringify(canon)}
export type CanonChapter={id:string;ordinal:number;title:string;status:string;original:string[]|null;published:{documentId:string;paragraphs:string[]|null}|null};
const body=(p:readonly string[])=>p.map(x=>x.normalize('NFKC').trim().replace(/\s+/gu,' ')).join('\n');
function countName(paragraphs:readonly string[],name:string){
 const escaped=key(name).replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+');
 const pattern=/\p{Script=Han}/u.test(name)?escaped:'(^|[^\\p{L}\\p{N}])'+escaped+'(?=$|[^\\p{L}\\p{N}])';
 return paragraphs.reduce((n,p)=>n+[...key(p).matchAll(new RegExp(pattern,'gu'))].length,0);
}
export function auditSeriesCanon(canon:SeriesCanon|null,chapters:readonly CanonChapter[]){
 const revised:number[]=[];
 return [...chapters].sort((a,b)=>a.ordinal-b.ordinal).map(c=>{
  const original=c.original,published=c.published,selected=published?published.paragraphs:original;
  const changed=original&&published?.paragraphs?body(original)!==body(published.paragraphs):null;
  const upstream=[...revised];if(changed)revised.push(c.ordinal+1);
  return {id:c.id,ordinal:c.ordinal,title:c.title,status:c.status,documentId:published?.documentId??null,source:published?(selected?'published':'unavailable'):(selected?'original':'unavailable'),bodyChanged:changed,upstreamRevisions:upstream,characters:selected?(canon?.characters??[]).map(c=>({name:c.name,mentions:countName(selected,c.name)})):[]};
 });
}
export type CanonAuditRow=ReturnType<typeof auditSeriesCanon>[number];
