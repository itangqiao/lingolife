import type { Prisma, PrismaClient } from '@prisma/client';
import { libraryLevels, type CreationLevel } from './studio-library-snapshot';
import { readingPassages, type Passage } from './reading-lab-content';
import { reviewStudioCandidate, readingCandidateIssues } from './studio-reading-candidate';

export type ReadingPublicationReader = PrismaClient | Prisma.TransactionClient;
export type ReadingPublicationRow = {
 documentId:string;assetId:string;level:string;candidate:Prisma.JsonValue;createdAt:Date;
};
const select={documentId:true,assetId:true,level:true,candidate:true,createdAt:true} as const;

export function publishedReadingPassage(row:ReadingPublicationRow):Passage|null{
 if(!row.documentId||!row.assetId||!libraryLevels.includes(row.level as CreationLevel))return null;
 const raw=JSON.stringify(row.candidate);if(!raw)return null;
 const reviewed=reviewStudioCandidate(raw,'reading',row.level as CreationLevel);
 const candidate=reviewed.candidate;
 if(!candidate?.lab||readingCandidateIssues(candidate).length||!candidate.paragraphs)return null;
 const questions=candidate.questions.map((q,index)=>{
  if(!q.focus||!q.quote||q.options.length!==3)return null;
  return {id:row.documentId+':q'+(index+1),focus:q.focus,quote:q.quote,prompt:q.prompt,options:[q.options[0],q.options[1],q.options[2]] as [string,string,string],correct:q.answer as 0|1|2,explanation:q.explanation};
 });
 if(questions.some(q=>q===null))return null;
 // Construct fields in a fixed order so JSONB key ordering cannot change historical digests.
 return {id:row.documentId,level:candidate.level as Passage['level'],title:candidate.title,zh:candidate.lab.zh,theme:candidate.lab.theme,paragraphs:[...candidate.paragraphs],source:candidate.lab.source,questions:questions as Passage['questions']};
}

function newestFirst(rows:readonly ReadingPublicationRow[]){
 return [...rows].sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()||b.documentId.localeCompare(a.documentId));
}
export function allPublishedReadingPassages(rows:readonly ReadingPublicationRow[]):Passage[]{
 return newestFirst(rows).flatMap(row=>{const passage=publishedReadingPassage(row);return passage?[passage]:[]});
}
export function latestPublishedReadingPassages(rows:readonly ReadingPublicationRow[]):Passage[]{
 const seenAssets=new Set<string>(),passages:Passage[]=[];
 for(const row of newestFirst(rows)){
  if(seenAssets.has(row.assetId))continue;
  seenAssets.add(row.assetId);
  const passage=publishedReadingPassage(row);
  if(passage)passages.push(passage);
 }
 return passages;
}
export async function readReadingPassages(db:ReadingPublicationReader){
 const rows=await db.studioReadingPublication.findMany({orderBy:[{createdAt:'desc'},{documentId:'desc'}],select});
 const all=[...readingPassages,...allPublishedReadingPassages(rows)];
 const current=[...readingPassages,...latestPublishedReadingPassages(rows)];
 return {all,current};
}
export async function resolvePublishedReadingPassage(db:ReadingPublicationReader,documentId:string):Promise<Passage|null>{
 const row=await db.studioReadingPublication.findUnique({where:{documentId},select});
 return row?publishedReadingPassage(row):null;
}
