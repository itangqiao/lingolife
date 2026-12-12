import type {PrismaClient} from '@prisma/client';
import {readingPassages,type Passage} from './reading-lab-content';
import {parseReadingLabPassageEnvelope,isIndependentReadingLabId} from './reading-lab-publication-contract';
import {createHash} from 'node:crypto';

export function readingLabPassageDigest(passage:Passage){
 return createHash('sha256').update(JSON.stringify(passage)).digest('hex');
}
export function decodeReadingLabPublication(row:{assetId:string;digest:string;level:string;candidate:unknown}):Passage|null{
 if(!row.assetId.startsWith('lab:'))return null;
 try{
  const passage=parseReadingLabPassageEnvelope(row.candidate);
  if(row.assetId!=='lab:'+passage.id||row.digest!==readingLabPassageDigest(passage)||row.level!==passage.level)return null;
  return passage;
 }catch{return null}
}
export async function readPublishedReadingLabVersions(db:Pick<PrismaClient,'studioReadingPublication'>){
 const rows=await db.studioReadingPublication.findMany({
  where:{assetId:{startsWith:'lab:'}},
  orderBy:[{createdAt:'desc'},{documentId:'desc'}],
  select:{assetId:true,digest:true,level:true,candidate:true,createdAt:true,documentId:true}
 });
 const versions=new Map<string,Passage>();
 for(const row of rows){
  const passage=decodeReadingLabPublication(row);
  if(passage)versions.set(passage.id+'\u0000'+row.digest,passage);
 }
 return versions;
}
export async function readCurrentReadingLabPassages(db:Pick<PrismaClient,'studioReadingPublication'>){
 const versions=await readPublishedReadingLabVersions(db);
 const latest=new Map<string,Passage>();
 for(const [key,passage] of versions){
  const id=key.slice(0,key.indexOf('\u0000'));
  if(!latest.has(id))latest.set(id,passage);
 }
 return [...readingPassages.map(p=>latest.get(p.id)??p),...[...latest.values()].filter(p=>isIndependentReadingLabId(p.id)&&!readingPassages.some(original=>original.id===p.id))];
}
export async function resolveReadingLabPassage(db:Pick<PrismaClient,'studioReadingPublication'>,id:string,digest?:string){
 const original=readingPassages.find(p=>p.id===id);
 if(digest&&original&&readingLabPassageDigest(original)===digest)return original;
 const versions=await readPublishedReadingLabVersions(db);
 if(digest)return versions.get(id+'\u0000'+digest)??null;
 if(original||isIndependentReadingLabId(id))for(const passage of versions.values())if(passage.id===id)return passage;
 return original??null;
}
