import {Prisma,PrismaClient} from '@prisma/client';
import {publishedLevels} from '../story/story-seasons';
import {analyzeCoverage,loadLexicalEvidence} from '../vocabulary/words/vocabulary-milestones';
import {corpusValue,valueCharacterLimit,valueCharacterBudget} from '../collocations/corpus-value';
import type {TargetHit} from '../reading/reading-targets';
import type {PortfolioCandidate} from '../reading/reading-portfolio';
import {accessibleStory,matchCorpus,storyParagraphs,candidateWords,selectCorpusCandidates,corpusCandidateLimit,corpusByteBudget,type CorpusMaterial} from './personal-corpus-rules';
type CandidateRow={id:string;bytes:number;candidateTotal:number};
type DocumentRow={id:string;name:string;text:string;level:string|null};
const levelOf=(value:string|null)=>value&&['A1','A2','B1','B2','C1','C2'].includes(value)?value:null;
export async function readPersonalCorpus(db:PrismaClient,targets:string[],lexical?:Awaited<ReturnType<typeof loadLexicalEvidence>>,collect?:(candidate:PortfolioCandidate)=>void){
 return db.$transaction(async tx=>{
  const keys=candidateWords(targets);
  const [candidates,documentTotal,chapters,progress]=await Promise.all([
   keys.length?tx.$queryRaw<CandidateRow[]>`SELECT id,octet_length(text)::int AS bytes,count(*) OVER()::int AS "candidateTotal" FROM "ReadingDocument" WHERE lingolife_reading_candidate_words(text) && ARRAY[${Prisma.join(keys)}]::text[] ORDER BY "updatedAt" DESC,id ASC LIMIT ${corpusCandidateLimit}`:Promise.resolve([] as CandidateRow[]),
   tx.readingDocument.count(),
   tx.storyChapter.findMany({where:{level:{in:[...publishedLevels]},revisions:{some:{publishedAt:{not:null}}}},orderBy:[{level:'asc'},{chapterIndex:'asc'}],select:{id:true,level:true,chapterIndex:true,revisions:{where:{publishedAt:{not:null}},orderBy:{version:'desc'},take:1,select:{id:true,title:true,payload:true}}}}),
   tx.storyChapterCompletion.findMany({where:{level:{in:[...publishedLevels]}},select:{level:true,chapterIndex:true,revisionId:true}})
  ]);
  const scan=selectCorpusCandidates(candidates);
  const ids=scan.selected.map(r=>r.id);
  const documents=ids.length?await tx.$queryRaw<DocumentRow[]>`SELECT id,name,text,generation->>'level' AS level FROM "ReadingDocument" WHERE id IN (${Prisma.join(ids)})`:[];
  const allowed=accessibleStory(chapters,progress),pinned=allowed.flatMap(r=>r.pinned?[r.pinned]:[]);
  const historical=pinned.length?await tx.storyRevision.findMany({where:{id:{in:pinned},publishedAt:{not:null}},select:{id:true,chapterId:true,title:true,payload:true}}):[];
  const byId=new Map(historical.map(r=>[r.id,r]));
  const stories:CorpusMaterial[]=allowed.flatMap(({chapter,pinned})=>{
   const revision=pinned?byId.get(pinned):chapter.revisions[0];
   if(!revision||pinned&&byId.get(pinned)?.chapterId!==chapter.id)return [];
   const paragraphs=storyParagraphs(revision.payload);
   return paragraphs.length?[{id:chapter.id,title:revision.title,level:chapter.level,kind:'story',paragraphs}]:[];
  });
  const saved:CorpusMaterial[]=documents.map(d=>({id:d.id,title:d.name,level:levelOf(d.level),kind:'document',paragraphs:d.text.split(/\r?\n\s*\r?\n/u)}));
  const lex=lexical??await loadLexicalEvidence(tx);
  let budget=valueCharacterBudget;
  const evaluate=(m:CorpusMaterial,hits:TargetHit[])=>{
   const length=m.paragraphs.reduce((n,p)=>n+p.length,0)+Math.max(0,m.paragraphs.length-1)*2;
   if(length>valueCharacterLimit||length>budget)return null;
   budget-=length;
   const coverage=analyzeCoverage(m.paragraphs.join('\n\n'),lex.evidence,lex.aliases,Number.MAX_SAFE_INTEGER),value=corpusValue(coverage,hits);
   if(value&&collect&&value.tokens<=4000&&value.withFormsPercent>=90)collect({id:m.id,title:m.title,level:m.level,kind:m.kind,tokens:value.tokens,coverage:value.withFormsPercent,ready:coverage.unknown.filter(w=>w.state==='new').map(w=>w.token),targets:hits.map(h=>h.term)});
   return value;
  };
  return {stories:matchCorpus(stories,targets,evaluate),documents:matchCorpus(saved,targets,evaluate),scope:{storyScanned:stories.length,storyAccessible:allowed.length,storyPublished:chapters.length,documentTotal,documentScanned:saved.length,documentSelected:candidates.length,candidateTotal:candidates[0]?.candidateTotal??0,skippedByBudget:scan.skipped,documentLimit:corpusCandidateLimit,byteBudget:corpusByteBudget,scannedBytes:scan.bytes,valueCharacterLimit,valueCharacterBudget}};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
