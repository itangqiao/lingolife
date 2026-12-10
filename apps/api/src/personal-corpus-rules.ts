import {targetHits,type TargetHit} from './reading-targets';
export type CorpusMaterial={id:string;title:string;level:string|null;kind:'story'|'document';paragraphs:readonly string[]};
export type CorpusHit=Omit<CorpusMaterial,'paragraphs'>&{hits:TargetHit[]};
export function matchCorpus(materials:readonly CorpusMaterial[],targets:readonly string[]){
 if(!targets.length)return {total:0,items:[] as CorpusHit[]};
 const rows=materials.flatMap(({paragraphs,...m})=>{const hits=targetHits(paragraphs,targets);return hits.length?[{...m,hits}]:[]});
 const count=(r:CorpusHit)=>r.hits.reduce((n,h)=>n+h.count,0);
 rows.sort((a,b)=>b.hits.length-a.hits.length||count(b)-count(a)||a.id.localeCompare(b.id));
 return {total:rows.length,items:rows.slice(0,20)};
}
export function storyParagraphs(payload:unknown):string[]{
 if(!payload||typeof payload!=='object'||!('scenes' in payload)||!Array.isArray(payload.scenes))return [];
 return payload.scenes.flatMap((scene:unknown)=>{
  if(!scene||typeof scene!=='object'||!('paragraphs' in scene)||!Array.isArray(scene.paragraphs))return [];
  return scene.paragraphs.filter((p:unknown):p is string=>typeof p==='string');
 });
}
export type StoryIdentity={id:string;level:string;chapterIndex:number};
export type Completion={level:string;chapterIndex:number;revisionId:string|null};
export function accessibleStory<T extends StoryIdentity>(chapters:readonly T[],progress:readonly Completion[]){
 const done=new Map(progress.map(p=>[JSON.stringify([p.level,p.chapterIndex]),p]));
 return chapters.flatMap(chapter=>{
  const saved=done.get(JSON.stringify([chapter.level,chapter.chapterIndex]));
  if(chapter.chapterIndex!==0&&!done.has(JSON.stringify([chapter.level,chapter.chapterIndex-1])))return [];
  return [{chapter,pinned:saved?(saved.revisionId||chapter.id+':v1'):null}];
 });
}
