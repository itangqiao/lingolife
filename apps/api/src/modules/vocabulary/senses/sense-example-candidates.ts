import type { Prisma } from '@prisma/client';
import { maskHeadword } from './personal-sense-quiz';
import { normalizeStoryTerm } from '../../story/story-forms';

const meaningKey=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
type Sense={id:string;wordId:string;meaning:string;word:{text:string;lexemeKey:string|null;personalSenses:{id:string;meaning:string}[]}};
type Target={sense:{lexemeKey:string;meaning:string};revision:{id:string;chapterId:string;version:number;title:string;payload:unknown;chapter:{level:string}}};
type Capture={id:string;wordId:string;meaning:string;context:string;level:string;unitId:string;paragraph:number};
export type ExampleCandidate={source:'story'|'reading';sourceId:string;label:string;level:string;location:string;example:string};
function eligible(text:unknown,headword:string):text is string{
  return typeof text==='string'&&text.trim().length<=4000&&text.trim().toLocaleLowerCase('en-US')!==headword.trim().toLocaleLowerCase('en-US')&&!!maskHeadword(text,headword);
}
export function collectExampleCandidates(sense:Sense,targets:readonly Target[],captures:readonly Capture[]){
  const meaning=meaningKey(sense.meaning),lexeme=sense.word.lexemeKey||normalizeStoryTerm(sense.word.text);
  if(!meaning||sense.word.personalSenses.filter(s=>meaningKey(s.meaning)===meaning).length!==1)return [];
  const candidates:ExampleCandidate[]=[],seen=new Set<string>();
  function add(candidate:ExampleCandidate){
    const key=candidate.example.trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
    if(!seen.has(key)&&candidates.length<6){seen.add(key);candidates.push(candidate)}
  }
  // Reading captures are user-collected contexts, not independently reviewed definitions.
  for(const row of captures){
    if(row.wordId!==sense.wordId||meaningKey(row.meaning)!==meaning||!eligible(row.context,sense.word.text))continue;
    add({source:'reading',sourceId:row.id,label:row.unitId,level:row.level,location:'第 '+row.paragraph+' 段',example:row.context.trim()});
  }
  // When one revision associates the same headword with different meanings, avoid guessing a paragraph's sense.
  const conflicting=new Set(targets.filter(t=>t.sense.lexemeKey===lexeme&&meaningKey(t.sense.meaning)!==meaning).map(t=>t.revision.id));
  const processed=new Set<string>();
  for(const target of targets){
    if(target.sense.lexemeKey!==lexeme||meaningKey(target.sense.meaning)!==meaning||conflicting.has(target.revision.id)||processed.has(target.revision.id))continue;
    processed.add(target.revision.id);
    const revision=target.revision,payload=revision.payload as {scenes?:unknown[]}|null;
    if(!Array.isArray(payload?.scenes))continue;
    payload.scenes.forEach((scene,i)=>{
      const paragraphs=(scene as {paragraphs?:unknown[]}|null)?.paragraphs;
      if(!Array.isArray(paragraphs))return;
      paragraphs.forEach((paragraph,j)=>{
        if(!eligible(paragraph,sense.word.text))return;
        add({source:'story',sourceId:revision.id,label:revision.title,level:revision.chapter.level,location:revision.chapterId+' · v'+revision.version+' · 场景 '+(i+1)+' / 段落 '+(j+1),example:paragraph.trim()});
      });
    });
  }
  return candidates;
}
export async function readExampleCandidates(tx:Prisma.TransactionClient,senses:Sense[]){
  if(!senses.length)return {bySense:new Map<string,ExampleCandidate[]>(),limited:false};
  const wordIds=[...new Set(senses.map(s=>s.wordId))],keys=[...new Set(senses.map(s=>s.word.lexemeKey||normalizeStoryTerm(s.word.text)).filter(Boolean))];
  // Select revisions first, then all relevant target meanings from those revisions, so the cap never hides competing meanings.
  const [revisions,captures]=await Promise.all([
    tx.storyRevision.findMany({where:{publishedAt:{not:null},targets:{some:{sense:{lexemeKey:{in:keys}}}}},orderBy:[{publishedAt:'desc'},{id:'asc'}],take:51,select:{id:true,chapterId:true,version:true,title:true,payload:true,chapter:{select:{level:true}},targets:{where:{sense:{lexemeKey:{in:keys}}},select:{sense:{select:{lexemeKey:true,meaning:true}}}}}}),
    tx.coreReadingCapture.findMany({where:{wordId:{in:wordIds}},orderBy:[{createdAt:'desc'},{id:'asc'}],take:101,select:{id:true,wordId:true,meaning:true,context:true,level:true,unitId:true,paragraph:true}})
  ]);
  const targets:Target[]=revisions.slice(0,50).flatMap(({targets,...revision})=>targets.map(target=>({...target,revision})));
  return {bySense:new Map(senses.map(s=>[s.id,collectExampleCandidates(s,targets,captures.slice(0,100))])),limited:revisions.length>50||captures.length>100};
}
