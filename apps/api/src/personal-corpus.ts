import {Prisma,PrismaClient} from '@prisma/client';
import {publishedLevels} from './story-seasons';
import {accessibleStory,matchCorpus,storyParagraphs,type CorpusMaterial} from './personal-corpus-rules';
const documentLimit=100,characterLimit=100000;
type DocumentRow={id:string;name:string;text:string|null;level:string|null};
const levelOf=(value:string|null)=>value&&['A1','A2','B1','B2','C1','C2'].includes(value)?value:null;
export async function readPersonalCorpus(db:PrismaClient,targets:string[]){
 return db.$transaction(async tx=>{
  const [documents,documentTotal,chapters,progress]=await Promise.all([
   tx.$queryRaw<DocumentRow[]>`SELECT id,name,CASE WHEN char_length(text)<=${characterLimit} THEN text ELSE NULL END AS text, generation->>'level' AS level FROM "ReadingDocument" ORDER BY "updatedAt" DESC,id ASC LIMIT ${documentLimit}`,
   tx.readingDocument.count(),
   tx.storyChapter.findMany({where:{level:{in:[...publishedLevels]},revisions:{some:{publishedAt:{not:null}}}},orderBy:[{level:'asc'},{chapterIndex:'asc'}],select:{id:true,level:true,chapterIndex:true,revisions:{where:{publishedAt:{not:null}},orderBy:{version:'desc'},take:1,select:{id:true,title:true,payload:true}}}}),
   tx.storyChapterCompletion.findMany({where:{level:{in:[...publishedLevels]}},select:{level:true,chapterIndex:true,revisionId:true}})
  ]);
  const allowed=accessibleStory(chapters,progress),pinned=allowed.flatMap(r=>r.pinned?[r.pinned]:[]);
  const historical=pinned.length?await tx.storyRevision.findMany({where:{id:{in:pinned},publishedAt:{not:null}},select:{id:true,chapterId:true,title:true,payload:true}}):[];
  const byId=new Map(historical.map(r=>[r.id,r]));
  const stories:CorpusMaterial[]=allowed.flatMap(({chapter,pinned})=>{
   const revision=pinned?byId.get(pinned):chapter.revisions[0];
   if(!revision||pinned&&byId.get(pinned)?.chapterId!==chapter.id)return [];
   const paragraphs=storyParagraphs(revision.payload);
   return paragraphs.length?[{id:chapter.id,title:revision.title,level:chapter.level,kind:'story',paragraphs}]:[];
  });
  const saved:CorpusMaterial[]=documents.flatMap(d=>d.text===null?[]:[{id:d.id,title:d.name,level:levelOf(d.level),kind:'document',paragraphs:d.text.split(/\r?\n\s*\r?\n/u)}]);
  return {stories:matchCorpus(stories,targets),documents:matchCorpus(saved,targets),scope:{storyScanned:stories.length,storyAccessible:allowed.length,storyPublished:chapters.length,documentTotal,documentScanned:saved.length,documentSelected:documents.length,oversized:documents.length-saved.length,documentLimit,characterLimit}};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
