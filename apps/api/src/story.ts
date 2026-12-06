import { BadRequestException, Body, Controller, Get, Param, Post } from '@nestjs/common';
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Prisma } from '@prisma/client';
import { Database } from './routes';
import { chapters, chapterOpening, chapterRecall, storyText, wordCount } from './story-content';
import { encounterId, matchVocabulary } from './recurrence';
import { lexicalEvidence, textAudit, targetSenseEvidence } from './story-difficulty';

class CompleteDto {
 @IsUUID() id!:string;
 @IsInt() @Min(0) @Max(1) choice!:number;
 @IsInt() @Min(0) @Max(2) answerIndex!:number;
 @IsString() @MaxLength(2000) answer!:string;
 @IsIn(['easy','right','hard']) difficulty!:string;
}
const aliases:Record<string,string[]>={'includes':['include'],'looking for':['look for'],'mistakes':['mistake'],'share a flat':['share a flat']};
const normalize=(s:string)=>s.toLowerCase().trim().replace(/\s+/g,' ');
function getChapter(id:string){const index=chapters.findIndex(c=>c.id===id);if(index<0)throw new BadRequestException('该章节尚未发布');return {index,chapter:chapters[index]}}
@Controller('story')
export class StoryController{
 constructor(private readonly db:Database){}
 @Get() async list(){
  const history=await this.db.storyChapterCompletion.findMany({where:{level:'A2'},orderBy:{chapterIndex:'asc'}});
  return {seasons:[{level:'A2',title:'A New Beginning',published:true},{level:'B1',title:'Finding My Place',published:false},{level:'B2',title:'The Turning Point',published:false},{level:'C1',title:'Beyond the Horizon',published:false}],level:'A2',completed:history.length,chapters:chapters.map((c,i)=>({id:c.id,volume:i<4?1:2,title:c.title,zh:c.zh,topic:c.topic,words:wordCount(storyText(c)),status:history.some(h=>h.chapterIndex===i)?'completed':i===history.length?'ready':'locked'}))};
 }
 @Get(':id') async get(@Param('id') id:string){
  const {index,chapter}=getChapter(id);
  const history=await this.db.storyChapterCompletion.findMany({where:{level:'A2'},orderBy:{chapterIndex:'asc'}});
  if(index>history.length)throw new BadRequestException('请先完成上一章');
  const previous=history.find(h=>h.chapterIndex===index-1),saved=history.find(h=>h.chapterIndex===index);
  const settings=await this.db.appSetting.findUnique({where:{id:1}});
  const words=await this.db.word.findMany({select:{id:true,text:true,mastery:true,banks:{select:{bankId:true}}}});
  const selected=words.filter(w=>!settings?.currentBankId||w.banks.some(b=>b.bankId===settings.currentBankId));
  const selectedIds=new Set(selected.map(w=>w.id));
  const bank=new Map(words.map(w=>[normalize(w.text),w]));
  const targets=chapter.targets.map(t=>{const w=[t.text,...(aliases[t.text]||[])].map(s=>bank.get(normalize(s))).find(Boolean);return {...t,wordId:w?.id??null,mastery:w?.mastery??null,inTargetBank:!!w&&selectedIds.has(w.id),senseEvidence:targetSenseEvidence[t.text]??null}});
  const opening=chapterOpening(index,previous?.choice??null),recall=chapterRecall(index,history);
  const body=storyText(chapter),evidence=lexicalEvidence([opening,recall,body].filter(Boolean).join('\n\n'),words);
  const limit=previous?.difficulty==='hard'||evidence.newPercent>5?3:previous?.difficulty==='easy'?6:5;
  const focus=targets.filter(t=>t.mastery!=='ACTIVE').sort((a,b)=>Number(b.inTargetBank)-Number(a.inTargetBank)||Number(!!b.wordId)-Number(!!a.wordId)||Number(b.mastery==='NEW')-Number(a.mastery==='NEW')||Number(b.kind==='new')-Number(a.kind==='new')).slice(0,limit).map(t=>t.text);
  const {correct,reference,choices,...publicChapter}=chapter;
  return {...publicChapter,choices:choices.map(c=>c.label),opening,recall,words:wordCount(body),targets,focus,evidence,audit:textAudit(body,chapter.targets,matchVocabulary),saved:saved?{...saved,reference,effect:choices[saved.choice].effect,correctIndex:correct}:null};
 }
 @Post(':id/complete') async complete(@Param('id') id:string,@Body() dto:CompleteDto){
  const {index,chapter}=getChapter(id),answer=dto.answer.trim();
  if(!/[A-Za-z]/.test(answer))throw new BadRequestException('请先填写英文回应');
  const existing=await this.db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level:'A2',chapterIndex:index}}});
  if(existing){if(existing.id!==dto.id)throw new BadRequestException('本章已经完成，请重新打开章节');return {...existing,reference:chapter.reference,effect:chapter.choices[existing.choice].effect,correctIndex:chapter.correct}}
  if(index>0&&!await this.db.storyChapterCompletion.findUnique({where:{level_chapterIndex:{level:'A2',chapterIndex:index-1}}}))throw new BadRequestException('请先完成上一章');
  const settings=await this.db.appSetting.findUnique({where:{id:1}});
  const words=await this.db.word.findMany({where:settings?.currentBankId?{banks:{some:{bankId:settings.currentBankId}}}:{},select:{id:true,text:true}});
  const matches=words.filter(w=>matchVocabulary(answer,w.text));
  try{return await this.db.$transaction(async tx=>{
    const saved=await tx.storyChapterCompletion.create({data:{id:dto.id,level:'A2',chapterIndex:index,choice:dto.choice,correct:dto.answerIndex===chapter.correct,answer,difficulty:dto.difficulty}});
    if(matches.length)await tx.vocabularyEncounter.createMany({data:matches.map(w=>({id:encounterId(['story',dto.id,w.id,'story_used']),wordId:w.id,kind:'story_used'})),skipDuplicates:true});
    return {...saved,reference:chapter.reference,effect:chapter.choices[dto.choice].effect,correctIndex:chapter.correct};
  })}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new BadRequestException('章节已保存，请重新打开');throw e}
 }
}
