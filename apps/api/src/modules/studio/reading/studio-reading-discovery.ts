import {BadRequestException,NotFoundException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {reviewStudioCandidate} from './studio-reading-candidate';
import type {CreationLevel} from '../catalog/studio-library-snapshot';
import {analyzeMorphology} from '../../../shared/english-morphology';
import {normalizeStoryTerm} from '../../story/story-forms';
import {sourceSnapshot} from '../../vocabulary/words/vocabulary-management';
import {countTargetOccurrences} from './studio-reading-sequence';
import {normalizeHead,classifyDiscovery,type DiscoveryTerm,type DiscoveryMatch} from '../catalog/studio-discovery-rules';
const contentPos=new Set(['noun','verb','adjective','adverb']);
const posLabel:Record<string,string>={noun:'n.',verb:'v.',adjective:'adj.',adverb:'adv.'};
export async function scanReadingDiscovery(db:PrismaClient,raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('扫描参数无效');
 const x=raw as {raw?:unknown;level?:unknown;bankId?:unknown};
 if(typeof x.raw!=='string'||typeof x.level!=='string'||typeof x.bankId!=='string'||!x.bankId||x.bankId.length>100)throw new BadRequestException('请选择候选及目标词库');
 const reviewed=reviewStudioCandidate(x.raw,'reading',x.level as CreationLevel),candidate=reviewed.candidate;
 if(!candidate)throw new BadRequestException(reviewed.issues.join('；'));
 const bank=await db.bank.findUnique({where:{id:x.bankId},select:{id:true,name:true}});
 if(!bank)throw new NotFoundException('词库不存在');
 const paragraphs=candidate.paragraphs!,body=paragraphs.join('\n'),tokens=analyzeMorphology(body);
 const sentences=paragraphs.flatMap(p=>p.split(/(?<=[.!?])\s+|\n+/u));
 const example=(term:string)=>sentences.find(s=>countTargetOccurrences([s],term)>0)?.trim().replace(/\s+/gu,' ').slice(0,4000)||'';
 const terms=new Map<string,DiscoveryTerm>();
 const tokenMap=new Map<string,{pos:Set<string>;lemmas:Set<string>}>();
 for(const t of tokens){
  if(!t.pos||!contentPos.has(t.pos))continue;
  const prior=tokenMap.get(t.text)||{pos:new Set<string>(),lemmas:new Set<string>()};prior.pos.add(t.pos);if(t.lemma)prior.lemmas.add(t.lemma);tokenMap.set(t.text,prior);
 }
 for(const v of candidate.vocabulary!){
  const count=countTargetOccurrences(paragraphs,v.text);if(!count)continue;
  const k=normalizeHead(v.text),hint=tokenMap.get(normalizeStoryTerm(v.text));
  if(!terms.has(k))terms.set(k,{text:v.text,meaning:v.meaning,part:hint?.pos.size===1?posLabel[[...hint.pos][0]]:'',example:example(v.text),count,source:'listed',lemma:hint?.lemmas.size===1?[...hint.lemmas][0]:null});
 }
 for(const [text,hint] of tokenMap){
  const k=normalizeHead(text);if(terms.has(k)||text.length<3||text.length>80)continue;
  terms.set(k,{text,meaning:'',part:hint.pos.size===1?posLabel[[...hint.pos][0]]:'',example:example(text),count:countTargetOccurrences(paragraphs,text),source:'body',lemma:hint.lemmas.size===1?[...hint.lemmas][0]:null});
 }
 const items=[...terms.values()],keys=[...new Set(items.flatMap(t=>[normalizeHead(t.text),...(t.lemma?[normalizeHead(t.lemma)]:[])]))],lexKeys=[...new Set(items.map(t=>normalizeStoryTerm(t.text)))];
 const snapshot=await db.vocabularyFrequencySnapshot.findFirst({orderBy:[{importedAt:'desc'},{id:'desc'}],select:{id:true,sourceKey:true}});
 const [words,profiles,frequency]=await Promise.all([
  db.word.findMany({where:{normalized:{in:keys}},select:{normalized:true,text:true,meaning:true,part:true,mastery:true,banks:{where:{bankId:bank.id},select:{bankId:true}},personalSenses:{select:{meaning:true,part:true,archivedAt:true}}}}),
  db.lexemeProfile.findMany({where:{lexemeKey:{in:lexKeys}},select:{lexemeKey:true,cefr:true}}),
  snapshot?db.lexemeFrequency.findMany({where:{snapshotId:snapshot.id,lexemeKey:{in:lexKeys}},select:{lexemeKey:true,rank:true}}):Promise.resolve([])
 ]);
 const matched=new Map<string,DiscoveryMatch>(words.map(w=>[w.normalized,{text:w.text,meaning:w.meaning,part:w.part,mastery:w.mastery,inBank:w.banks.length>0,senses:w.personalSenses.map(s=>({meaning:s.meaning,part:s.part,archived:!!s.archivedAt}))}]));
 const levels=new Map<string,string[]>();for(const p of profiles)levels.set(p.lexemeKey,[...(levels.get(p.lexemeKey)||[]),p.cefr]);
 const ranks=new Map(frequency.map(f=>[f.lexemeKey,f.rank]));
 const rows=items.map(t=>classifyDiscovery(t,matched.get(normalizeHead(t.text)),t.lemma?matched.get(normalizeHead(t.lemma)):undefined,ranks.get(normalizeStoryTerm(t.text))??null,levels.get(normalizeStoryTerm(t.text))||[]));
 // Include every explicit vocabulary entry; body candidates require a frequency or level source.
 const listed=rows.filter(r=>r.source==='listed'),extra=rows.filter(r=>r.source==='body'&&r.status==='new-head'&&(r.frequencyRank!==null||r.levels.length)).sort((a,b)=>(a.frequencyRank??Infinity)-(b.frequencyRank??Infinity)||b.count-a.count||a.text.localeCompare(b.text)).slice(0,30);
 return {bank,writable:!sourceSnapshot(bank.name),rows:[...listed,...extra],listed:listed.length,extra:extra.length,frequencySource:snapshot?.sourceKey??null,notice:'释义来自当前候选，词性为语境预测；正文补充词无自动释义。词形及释义精确匹配仅作查重线索，近义或不同表达须人工核对。'};
}
