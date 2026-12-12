import { BadRequestException, Body, Controller, Get, NotFoundException, Param, Post, Query } from '@nestjs/common';
import { IsBoolean, IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Database } from '../../infrastructure/database';
import { eventOutcome, lifeEvents, lifeLevels, publicEvent, recommendEvent, type LifeLevel } from './life-event-data';
import { encounterId, matchVocabulary, rankVocabulary } from '../../shared/recurrence';
class ChoiceDto { @IsInt() @Min(0) @Max(2) choice!:number }
class CompleteDto extends ChoiceDto {
 @IsUUID() id!:string;
 @IsString() @MaxLength(2000) answer!:string;
 @IsIn(['reading','listening']) mode!:string;
 @IsBoolean() transcriptShown!:boolean;
}
function findEvent(id:string){const event=lifeEvents.find(e=>e.id===id);if(!event)throw new NotFoundException('人生事件不存在');return event}
@Controller('life-events')
export class LifeEventsController{
 constructor(private readonly db:Database){}
 @Get() async list(@Query('level') level:string='A2'){
  if(!lifeLevels.includes(level as LifeLevel))throw new BadRequestException('无效英语等级');
  const attempts=await this.db.lifeEventAttempt.findMany({where:{level},orderBy:{createdAt:'desc'}});
  const recommendation=recommendEvent(level as LifeLevel,attempts);
  return {events:lifeEvents.filter(e=>e.level===level).map(e=>({id:e.id,title:e.title,category:e.category,person:e.person,attempts:attempts.filter(a=>a.eventId===e.id).length})),recommendedId:recommendation?.id||null,completed:attempts.length,correct:attempts.filter(a=>a.correct).length,recent:attempts.slice(0,10).map(a=>({...a,title:findEvent(a.eventId).title}))};
 }
 @Get('stats') async stats(){const [completed,correct]=await Promise.all([this.db.lifeEventAttempt.count(),this.db.lifeEventAttempt.count({where:{correct:true}})]);return {completed,correct}}
 @Get(':id') async get(@Param('id') id:string){
  const event=findEvent(id);
  const settings=await this.db.appSetting.findUnique({where:{id:1}});
  const words=await this.db.word.findMany({where:settings?.currentBankId?{banks:{some:{bankId:settings.currentBankId}}}:{},select:{id:true,text:true,meaning:true,mastery:true}});
  const relevant=words.filter(w=>[event.message,...event.options.map(b=>b.reference)].some(t=>matchVocabulary(t,w.text)));
  const targets=rankVocabulary(relevant,[],[],[],new Date());
  return {...publicEvent(event),targets};
 }
 @Post(':id/choice') choose(@Param('id') id:string,@Body() dto:ChoiceDto){
  const {reference,...outcome}=eventOutcome(findEvent(id),dto.choice);return outcome;
 }
 @Post(':id/complete') async complete(@Param('id') id:string,@Body() dto:CompleteDto){
  const event=findEvent(id),answer=dto.answer.trim();if(!/[A-Za-z]/.test(answer))throw new BadRequestException('请填写英文表达');
  if(dto.mode==='reading'&&!dto.transcriptShown)throw new BadRequestException('阅读模式需要展示原文');
  const result=eventOutcome(event,dto.choice);
  const previous=await this.db.lifeEventAttempt.findUnique({where:{id:dto.id}});
  if(previous){if(previous.eventId!==id||previous.choice!==dto.choice||previous.answer!==answer||previous.mode!==dto.mode||previous.transcriptShown!==dto.transcriptShown)throw new BadRequestException('事件记录编号冲突');return {...result,attempt:previous}}
  const settings=await this.db.appSetting.findUnique({where:{id:1}});
  const words=await this.db.word.findMany({where:settings?.currentBankId?{banks:{some:{bankId:settings.currentBankId}}}:{},select:{id:true,text:true}});
  const matches=words.filter(w=>matchVocabulary(answer,w.text));
  return this.db.$transaction(async tx=>{
   const attempt=await tx.lifeEventAttempt.create({data:{id:dto.id,eventId:id,level:event.level,choice:dto.choice,correct:result.correct,answer,mode:dto.mode,transcriptShown:dto.transcriptShown}});
   if(matches.length)await tx.vocabularyEncounter.createMany({data:matches.map(w=>({id:encounterId(['life',dto.id,w.id,'life_used']),wordId:w.id,kind:'life_used'})),skipDuplicates:true});
   return {...result,attempt};
  });
 }
}
