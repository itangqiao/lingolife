import { BadRequestException, Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Prisma } from '@prisma/client';
import { Database } from './routes';
import { storyText, wordCount } from './story-content';
import { publishedLevels, storySeasons, levelRules, isPublishedLevel, findStoryChapter, seasonOpening, seasonRecall, chapterVolume } from './story-seasons';
import { encounterId, matchVocabulary } from './recurrence';
import { lexicalEvidence, textAudit, targetSenseEvidence } from './story-difficulty';
import { normalizeStoryTerm, storyForms, storyBankCandidates, storyTermMatch } from './story-forms';

class CompleteDto {
 @IsUUID() id!:string;
 @IsInt() @Min(0) @Max(1) choice!:number;
 @IsInt() @Min(0) @Max(2) answerIndex!:number;
 @IsString() @MaxLength(2000) answer!:string;
 @IsIn(['easy','right','hard']) difficulty!:string;
}
class StoryEncounterDto {
 @IsString() @MaxLength(200) target!:string;
 @IsIn(['story_lookup','story_understood','story_recall_known','story_recall_missed']) kind!:string;
}

function getChapter(id:string){const result=findStoryChapter(id);if(!result)throw new BadRequestException('该章节尚未发布');return result}
@Controller('story')
export class StoryController{
 constructor(private readonly db:Database){}
 @Get() async list(@Query('level') requested='A2'){
  if(!isPublishedLevel(requested))throw new BadRequestException('该等级尚未发布');
  const level=requested,season=storySeasons[level];
  const history=await this.db.storyChapterCompletion.findMany({orderBy:{chapterIndex:'asc'}});
  const completed=history.filter(h=>h.level===level);
  return {seasons:[...publishedLevels.map(l=>({level:l,title:storySeasons[l].title,published:true,completed:history.filter(h=>h.level===l).length,total:storySeasons[l].chapters.length})),{level:'C1',title:'Beyond the Horizon',published:false,completed:0,total:0}],level,title:season.title,summary:season.summary,art:season.art,volumes:season.volumes,completed:completed.length,chapters:season.chapters.map((c,i)=>({id:c.id,volume:chapterVolume(level,i),title:c.title,zh:c.zh,topic:c.topic,words:wordCount(storyText(c)),status:completed.some(h=>h.chapterIndex===i)?'completed':i===completed.length?'ready':'locked'}))};
 }
 @Get(':id') async get(@Param('id') id:string){
  const {level,index,chapter}=getChapter(id);
  const history=await this.db.storyChapterCompletion.findMany({where:{level},orderBy:{chapterIndex:'asc'}});
  if(index>history.length)throw new BadRequestException('请先完成上一章');
  const previous=history.find(h=>h.chapterIndex===index-1),saved=history.find(h=>h.chapterIndex===index);
  const settings=await this.db.appSetting.findUnique({where:{id:1}});
  const words=await this.db.word.findMany({select:{id:true,text:true,mastery:true,banks:{select:{bankId:true}}}});
  const selected=words.filter(w=>!settings?.currentBankId||w.banks.some(b=>b.bankId===settings.currentBankId));
  const selectedIds=new Set(selected.map(w=>w.id));
  const bank=new Map(words.map(w=>[normalizeStoryTerm(w.text),w]));
  const targetWords=chapter.targets.map(t=>{const w=storyBankCandidates(t.text).map(s=>bank.get(s)).find(Boolean);return {...t,forms:storyForms(t.text),wordId:w?.id??null,bankTerm:w?.text??null,matchKind:w?(normalizeStoryTerm(w.text)===normalizeStoryTerm(t.text)?'exact':'form'):null,mastery:w?.mastery??null,inTargetBank:!!w&&selectedIds.has(w.id),senseEvidence:targetSenseEvidence[t.text]??null}});
  const ids=[...new Set(targetWords.flatMap(t=>t.wordId?[t.wordId]:[]))];
  const encounters=ids.length?await this.db.vocabularyEncounter.findMany({where:{wordId:{in:ids},kind:{in:['story_lookup','story_understood','story_used','reading_lookup','reading_understood','chat_used','story_recall_known','story_recall_missed']}},orderBy:{createdAt:'desc'},select:{wordId:true,kind:true,createdAt:true}}):[];
  const latest=new Map<string,Date>(),lookup=new Map<string,Date>(),understood=new Map<string,Date>(),recallResult=new Map<string,string>();
  for(const e of encounters){
   if(!latest.has(e.wordId))latest.set(e.wordId,e.createdAt);
   if((e.kind==='story_recall_known'||e.kind==='story_recall_missed')&&!recallResult.has(e.wordId))recallResult.set(e.wordId,e.kind);
   if((e.kind==='story_lookup'||e.kind==='reading_lookup')&&!lookup.has(e.wordId))lookup.set(e.wordId,e.createdAt);
   if((e.kind==='story_understood'||e.kind==='reading_understood')&&!understood.has(e.wordId))understood.set(e.wordId,e.createdAt);
  }
  const targets=targetWords.map(t=>({...t,lastEncounter:t.wordId?latest.get(t.wordId)??null:null,recallMissed:!!t.wordId&&recallResult.get(t.wordId)==='story_recall_missed',needsReview:!!t.wordId&&!!lookup.get(t.wordId)&&(!understood.get(t.wordId)||lookup.get(t.wordId)!.getTime()>understood.get(t.wordId)!.getTime())}));
  const opening=seasonOpening(level,index,previous?.choice??null),recall=seasonRecall(level,index,history);
  const body=storyText(chapter),evidence=lexicalEvidence([opening,recall,body].filter(Boolean).join('\n\n'),words);
  const rule=levelRules[level];
  const limit=previous?.difficulty==='hard'||evidence.newPercent>5?rule.focus[0]:previous?.difficulty==='easy'?rule.focus[2]:rule.focus[1];
  const focus=targets.filter(t=>t.mastery!=='ACTIVE'||t.needsReview||t.recallMissed).sort((a,b)=>Number(b.inTargetBank)-Number(a.inTargetBank)||Number(b.recallMissed)-Number(a.recallMissed)||Number(b.needsReview)-Number(a.needsReview)||Number(b.mastery==='NEW')-Number(a.mastery==='NEW')||Number(!!b.wordId)-Number(!!a.wordId)||(a.lastEncounter?.getTime()??0)-(b.lastEncounter?.getTime()??0)||Number(b.kind==='review')-Number(a.kind==='review')).slice(0,limit).map(t=>t.text);
  const {correct,reference,choices,...publicChapter}=chapter;
  return {...publicChapter,level,rate:rule.rate,choices:choices.map(c=>c.label),opening,recall,words:wordCount(body),targets,focus,evidence,audit:textAudit(body,chapter.targets,matchVocabulary,level),saved:saved?{...saved,reference,effect:choices[saved.choice].effect,correctIndex:correct}:null};
 }
 @Post(':id/encounter') async encounter(@Param('id') id:string,@Body() dto:StoryEncounterDto){
  const {level,index,chapter}=getChapter(id);
  if(index>0&&!await this.db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level,chapterIndex:index-1}}}))throw new BadRequestException('请先完成上一章');
  const target=chapter.targets.find(t=>t.text===dto.target);
  if(!target||!storyTermMatch(storyText(chapter),target.text,matchVocabulary))throw new BadRequestException('该词不属于本章目标词');
  const candidates=storyBankCandidates(target.text);
  const words=await this.db.word.findMany({select:{id:true,text:true}});
  const bank=new Map(words.map(w=>[normalizeStoryTerm(w.text),w]));
  const word=candidates.map(t=>bank.get(t)).find(Boolean);
  if(!word)return {recorded:false,reason:'not-in-bank'};
  const day=new Date().toISOString().slice(0,10);
  if(dto.kind==='story_recall_known'||dto.kind==='story_recall_missed'){
   const recallId=encounterId(['story-recall',id,word.id,day]);
   await this.db.vocabularyEncounter.upsert({where:{id:recallId},create:{id:recallId,wordId:word.id,kind:dto.kind},update:{kind:dto.kind,createdAt:new Date()}});
   return {recorded:true};
  }
  const kinds=dto.kind==='story_understood'?['story_lookup','story_understood']:['story_lookup'];
  await this.db.vocabularyEncounter.createMany({data:kinds.map(kind=>({id:encounterId(['story',id,word.id,kind,day]),wordId:word.id,kind})),skipDuplicates:true});
  return {recorded:true};
 }
 @Post(':id/complete') async complete(@Param('id') id:string,@Body() dto:CompleteDto){
  const {level,index,chapter}=getChapter(id),answer=dto.answer.trim();
  if(!/[A-Za-z]/.test(answer))throw new BadRequestException('请先填写英文回应');
  const existing=await this.db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level,chapterIndex:index}}});
  if(existing){if(existing.id!==dto.id)throw new BadRequestException('本章已经完成，请重新打开章节');return {...existing,reference:chapter.reference,effect:chapter.choices[existing.choice].effect,correctIndex:chapter.correct}}
  if(index>0&&!await this.db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level,chapterIndex:index-1}}}))throw new BadRequestException('请先完成上一章');
  const settings=await this.db.appSetting.findUnique({where:{id:1}});
  const words=await this.db.word.findMany({where:settings?.currentBankId?{banks:{some:{bankId:settings.currentBankId}}}:{},select:{id:true,text:true}});
  const matches=words.filter(w=>matchVocabulary(answer,w.text));
  try{return await this.db.$transaction(async tx=>{
    const saved=await tx.storyChapterCompletion.create({data:{id:dto.id,level,chapterIndex:index,choice:dto.choice,correct:dto.answerIndex===chapter.correct,answer,difficulty:dto.difficulty}});
    if(matches.length)await tx.vocabularyEncounter.createMany({data:matches.map(w=>({id:encounterId(['story',dto.id,w.id,'story_used']),wordId:w.id,kind:'story_used'})),skipDuplicates:true});
    return {...saved,reference:chapter.reference,effect:chapter.choices[dto.choice].effect,correctIndex:chapter.correct};
  })}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new BadRequestException('章节已保存，请重新打开');throw e}
 }
}
