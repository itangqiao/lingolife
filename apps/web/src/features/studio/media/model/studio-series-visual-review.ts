import {buildSeriesImageBrief,type CanonAuditRow,type SeriesCanon,type SeriesMediaCheck} from '../../reading/model/studio-series-canon-rules.ts';
import { safeIllustrationPath } from '../../../../shared/learning/reading/illustrations.ts';
export type VisualSubject={id:string;kind:'character'|'scene'|'style';name:string;description:string;path?:string};
export function visualSubjects(canon:SeriesCanon|null):VisualSubject[]{
 if(!canon)return [];
 return [...canon.characters.map((c,i)=>({id:'character:'+i,kind:'character' as const,name:c.name,description:[c.appearance,c.wardrobe,c.facts].filter(Boolean).join(' · '),path:c.referenceImage})),...(canon.scenes??[]).map((c,i)=>({id:'scene:'+i,kind:'scene' as const,name:c.name,description:[c.description,...(c.aliases??[])].filter(Boolean).join(' · '),path:c.referenceImage})),...(canon.visual?[{id:'style',kind:'style' as const,name:'统一画风',description:[canon.visual.style,canon.visual.palette,canon.visual.setting].filter(Boolean).join(' · '),path:canon.visual.referenceImage}]:[])];
}
type LocalRow=CanonAuditRow&{localState?:string};
export function visualReviewRows(canon:SeriesCanon|null,rows:readonly LocalRow[],checks:readonly SeriesMediaCheck[],subjectId:string){
 const subject=visualSubjects(canon).find(s=>s.id===subjectId);
 if(subjectId!=='all'&&!subject)return [];
 const status=new Map(checks.map(c=>[c.path,c.ok]));
 return rows.slice().sort((a,b)=>a.ordinal-b.ordinal).filter(r=>r.source!=='unavailable'&&r.localState!=='conflict').flatMap(row=>{
  let paragraphs:string[]=[];try{const raw=JSON.parse(row.bodySnapshot??'null');if(Array.isArray(raw)&&raw.every(p=>typeof p==='string'))paragraphs=raw}catch{}
  return row.images.filter(i=>safeIllustrationPath(i.src)).map(image=>{
   let brief:ReturnType<typeof buildSeriesImageBrief>|null=null;
   if(paragraphs.length&&image.paragraph>=0&&image.paragraph<=paragraphs.length)try{brief=buildSeriesImageBrief(canon,row.title,paragraphs,image.paragraph)}catch{}
   // The subject filter is evidence from the text at the image slot, never a claim about image pixels.
   let matched=subjectId==='all'||subject?.kind==='style';
   if(subject?.kind==='character'||subject?.kind==='scene'){
    const names=subject.kind==='character'?'Named characters in excerpt: ':'Named locations in excerpt: ';
    const line=brief?.prompt.split('\n').find(l=>l.startsWith(names));
    if(line)try{matched=JSON.parse(line.slice(names.length)).some((x:{name:string})=>x.name===subject.name)}catch{}
   }
   return {id:row.id+':'+image.paragraph,chapterId:row.id,ordinal:row.ordinal,title:row.title,source:row.source,localState:row.localState,image,context:brief?.context??'',matched,availability:status.get(image.src)===true?'available' as const:status.get(image.src)===false?'missing' as const:'unchecked' as const};
  }).filter(r=>r.matched);
 });
}
