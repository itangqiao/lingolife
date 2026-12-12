import type { PrismaClient } from '@prisma/client';
import { cefrLevels } from '../../../shared/shared-lexicon';
type ProfileLevel=typeof cefrLevels[number];
import { analyzeMorphology, morphologyKeys, type MorphToken } from '../../../shared/english-morphology';

type Profile={lexemeKey:string;cefr:string;pos:string;sourceId:string};
export function profileText(text:string,profiles:Profile[],level:ProfileLevel,tokens:MorphToken[]=analyzeMorphology(text)){
 const byWord=new Map<string,Profile[]>();
 for(const p of profiles){if(!cefrLevels.some(l=>l===p.cefr))continue;const list=byWord.get(p.lexemeKey)||[];list.push(p);byWord.set(p.lexemeKey,list)}
 const threshold=cefrLevels.indexOf(level),counts={atOrBelow:0,above:0,ambiguous:0,unlisted:0};
 let exact=0,inferred=0,posHints=0;
 const flagged=new Map<string,{text:string;count:number;status:'above'|'ambiguous'|'unlisted';levels:string[];pos:string[];lemma:string|null;match:'exact'|'inferred'|'none';predictedPos:string|null}>();
 const lemmas=new Map<string,{text:string;lemma:string;pos:string|null;count:number}>();
 for(const token of tokens){
  const direct=byWord.get(token.text)||[];
  // A known exact form takes precedence. A predicted root is accepted only with a compatible POS.
  const possible=token.lemma&&token.pos?(byWord.get(token.lemma)||[]).filter(p=>p.pos===token.pos||(token.pos==='be-verb'&&p.pos==='verb')):[];
  const rows=direct.length?direct:possible,match=direct.length?'exact':possible.length?'inferred':'none';
  if(match==='exact')exact++;else if(match==='inferred'){inferred++;const k=JSON.stringify([token.text,token.lemma,token.pos]);const prior=lemmas.get(k);if(prior)prior.count++;else lemmas.set(k,{text:token.text,lemma:token.lemma!,pos:token.pos,count:1})}
  if(token.pos)posHints++;
  // Preserve all exact-source levels even when POS prediction suggests one; POS is a hint, not disambiguation proof.
  const levels=[...new Set(rows.map(r=>r.cefr))].sort((a,b)=>cefrLevels.indexOf(a as typeof cefrLevels[number])-cefrLevels.indexOf(b as typeof cefrLevels[number]));
  const indices=levels.map(l=>cefrLevels.indexOf(l as typeof cefrLevels[number]));
  const status=!indices.length?'unlisted':indices.every(i=>i>threshold)?'above':indices.some(i=>i>threshold)?'ambiguous':'atOrBelow';
  counts[status]++;
  if(status!=='atOrBelow'){const k=JSON.stringify([token.text,status,levels,match,token.lemma,token.pos]);const prior=flagged.get(k);if(prior)prior.count++;else flagged.set(k,{text:token.text,count:1,status,levels,pos:[...new Set(rows.map(r=>r.pos).filter(Boolean))],lemma:match==='inferred'?token.lemma:null,match,predictedPos:token.pos})}
 }
 return {total:tokens.length,...counts,matched:exact+inferred,exact,inferred,posHints,lemmaExamples:[...lemmas.values()].sort((a,b)=>b.count-a.count||a.text.localeCompare(b.text)).slice(0,20),top:[...flagged.values()].sort((a,b)=>Number(b.status==='above')-Number(a.status==='above')||Number(b.status==='ambiguous')-Number(a.status==='ambiguous')||b.count-a.count||a.text.localeCompare(b.text)).slice(0,24),method:'surface-and-pos-compatible-lemma' as const,notice:'精确词形优先；未匹配时用 Compromise 推断原形和词性，再与词表匹配。推断仍待核查，精确匹配保留全部等级，词性提示不等于语境义项消歧；未收录不等于超纲。'};
}
export async function auditVocabularyProfile(db:PrismaClient,text:string,level:ProfileLevel,tokens=analyzeMorphology(text)){
 const keys=morphologyKeys(tokens);
 const [sources,profiles]=await Promise.all([
  db.vocabularyProfileSource.findMany({select:{id:true,title:true,version:true,sourceUrl:true,license:true,attribution:true},orderBy:{id:'asc'}}),
  db.lexemeProfile.findMany({where:{lexemeKey:{in:keys}},select:{lexemeKey:true,cefr:true,pos:true,sourceId:true}})
 ]);
 return {...profileText(text,profiles,level,tokens),sources,available:sources.length>0};
}
