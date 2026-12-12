import {BadRequestException,Controller,Get,Query} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {Database} from '../../../infrastructure/database';
import {normalizeWord} from '../../../shared/normalize';
import {formationLessons} from './word-formation';
import {semanticForWord,semanticGroups} from '../../practice/semantic-contrast';
import {currentGraphCollocations,relationEvidence,bounded} from './vocabulary-graph';
const wordSelect={id:true,text:true,normalized:true,part:true,meaning:true,mastery:true,example:true} as const;
@Controller('vocabulary-graph')
export class VocabularyGraphController{
 constructor(private readonly db:Database){}
 @Get('search') async search(@Query('q') raw:string){
  if(typeof raw!=='string'||raw.length>100)throw new BadRequestException('无效搜索词');
  const q=normalizeWord(raw);if(!q)return [];
  const [words,members]=await Promise.all([
   this.db.word.findMany({where:{normalized:{startsWith:q}},select:{normalized:true,text:true,mastery:true},orderBy:{normalized:'asc'},take:20}),
   this.db.wordFamilyMember.findMany({where:{normalized:{startsWith:q}},distinct:['normalized'],select:{normalized:true,text:true},orderBy:{normalized:'asc'},take:20})
  ]);
  const results=new Map<string,{normalized:string;text:string;mastery:string|null}>();
  for(const word of new Set(semanticGroups.flatMap(g=>g.members.map(m=>m.word))))if(word.startsWith(q))results.set(word,{normalized:word,text:word,mastery:null});
  for(const m of members)results.set(m.normalized,{...m,mastery:null});
  for(const w of words)results.set(w.normalized,w);
  return [...results.values()].sort((a,b)=>Number(b.normalized===q)-Number(a.normalized===q)||a.normalized.localeCompare(b.normalized)).slice(0,20);
 }
 @Get() async graph(@Query('word') raw:string){
  if(typeof raw!=='string'||raw.length>100||!raw.trim())throw new BadRequestException('无效词头');
  const normalized=normalizeWord(raw),semantic=semanticForWord(normalized);
  return this.db.$transaction(async tx=>{
   const focus=await tx.word.findUnique({where:{normalized},select:wordSelect});
   const [familyRows,relationRows,senseRows]=await Promise.all([
    tx.wordFamily.findMany({where:{members:{some:{normalized}}},orderBy:{root:'asc'},take:7,select:{id:true,root:true,label:true,source:true,_count:{select:{members:true}},members:{orderBy:[{normalized:'asc'},{id:'asc'}],take:13,select:{id:true,text:true,normalized:true,part:true,meaning:true,example:true,collocation:true,source:true}}}}),
    tx.wordFamilyRelationReview.findMany({where:{status:'accepted',OR:[{base:normalized},{derived:normalized}]},orderBy:[{updatedAt:'desc'},{id:'asc'}],take:13}),
    focus?tx.wordSense.findMany({where:{wordId:focus.id,archivedAt:null},orderBy:[{createdAt:'asc'},{id:'asc'}],take:9,select:{id:true,part:true,meaning:true,example:true,mastery:true,fingerprint:true,archivedAt:true}}):Promise.resolve([])
   ]);
   const families=familyRows.slice(0,6),relations=relationRows.slice(0,12),senses=senseRows.slice(0,8);
   const keys=[...new Set([...families.flatMap(f=>f.members.map(m=>m.normalized)),...relations.flatMap(r=>[r.base,r.derived])])];
   const words=await tx.word.findMany({where:{normalized:{in:keys}},select:wordSelect});
   const index=new Map(words.map(w=>[w.normalized,w]));if(focus)index.set(normalized,focus);
   const senseDetails=await Promise.all(senses.map(async s=>{
    const [rows,count]=await Promise.all([
     tx.wordSenseCollocation.findMany({where:{senseId:s.id,senseFingerprint:s.fingerprint,archivedAt:null},orderBy:[{createdAt:'asc'},{id:'asc'}],take:12,select:{id:true,senseId:true,senseFingerprint:true,archivedAt:true,phrase:true,meaning:true,kind:true,sourceText:true}}),
     tx.wordSenseCollocation.count({where:{senseId:s.id,senseFingerprint:s.fingerprint,archivedAt:null}})
    ]);
    const items=currentGraphCollocations(s,rows).map(({id,phrase,meaning,kind,sourceText})=>({id,phrase,meaning,kind,sourceText}));
    return {id:s.id,part:s.part,meaning:s.meaning,example:s.example,mastery:s.mastery,collocations:items,more:Math.max(0,count-items.length)};
   }));
   return {
    normalized,focus,semantic,found:!!focus||familyRows.length>0||relationRows.length>0||semantic.length>0,
    families:families.map(f=>({id:f.id,root:f.root,label:f.label,source:f.source,members:f.members.filter(m=>m.normalized!==normalized).slice(0,12).map(m=>({...m,personal:index.get(m.normalized)||null})),more:Math.max(0,f._count.members-1-f.members.filter(m=>m.normalized!==normalized).slice(0,12).length)})),
    relations:relations.map(r=>({id:r.id,base:r.base,derived:r.derived,lessonId:r.lessonId,affix:formationLessons.find(l=>l.id===r.lessonId)?.affix||'',familyId:r.familyId,evidence:relationEvidence(r,index.get(r.base),index.get(r.derived)),other:r.base===normalized?r.derived:r.base,otherWord:index.get(r.base===normalized?r.derived:r.base)||null})),
    senses:senseDetails,limits:{families:familyRows.length>6,relations:relationRows.length>12,senses:senseRows.length>8}
   };
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
 }
}
