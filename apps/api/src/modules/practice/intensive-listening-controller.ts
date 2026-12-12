import { BadRequestException, Body, ConflictException, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Database } from '../../infrastructure/database';
import { getListeningLesson } from '../story/story-listening';
import { gradeDictation,speechTokens,dictationOrder } from './intensive-dictation';
import type { PublishedLevel } from '../story/story-content';
function checkedLevel(level:string):PublishedLevel{
 if(level!=='A2'&&level!=='B1'&&level!=='B2')throw new BadRequestException('该等级尚未发布');
 return level;
}
class DictationDto{
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) revisionId!:string;
 @IsInt() @Min(0) @Max(999) turnIndex!:number;
 @IsString() @MaxLength(4000) response!:string;
 @IsIn(['en-US','en-GB']) locale!:string;
}
@Controller('practice/intensive-listening')
export class IntensiveListeningController{
 constructor(private readonly db:Database){}
 @Get(':id') async lesson(@Param('id') id:string,@Query('level') rawLevel:string){
  const level=checkedLevel(rawLevel),lesson=await getListeningLesson(this.db,level,id);
  const turns=lesson.turns.map((turn,index)=>({...turn,index,eligible:speechTokens(turn.text).length>0&&speechTokens(turn.text).length<=200&&index<=999}));
  const recent=await this.db.intensiveDictationAttempt.findMany({where:{lessonId:id,revisionId:lesson.revisionId,level},orderBy:[{createdAt:'desc'},{id:'desc'}],take:500,select:{turnIndex:true,errors:true}});
  const latest=new Map<number,number>();for(const row of recent)if(!latest.has(row.turnIndex))latest.set(row.turnIndex,row.errors);
  return {...lesson,turns:turns.map(t=>({...t,lastErrors:latest.get(t.index)??null})),reviewOrder:dictationOrder(turns.filter(t=>t.eligible),recent).map(t=>t.index)};
 }
 @Post(':id/answers') async answer(@Param('id') id:string,@Query('level') rawLevel:string,@Body() dto:DictationDto){
  const level=checkedLevel(rawLevel),lesson=await getListeningLesson(this.db,level,id);
  if(lesson.revisionId!==dto.revisionId)throw new ConflictException('材料版本已变化，请重新打开');
  const turn=lesson.turns[dto.turnIndex];if(!turn)throw new BadRequestException('话轮不存在');
  const score=gradeDictation(turn.text,dto.response);
  if(!score)throw new BadRequestException('原文或答案超过允许长度');
  const errors=score.missing+score.extra+score.substitutions;
  const row=await this.db.intensiveDictationAttempt.upsert({where:{id:dto.id},create:{id:dto.id,lessonId:id,revisionId:dto.revisionId,level,turnIndex:dto.turnIndex,speaker:turn.speaker,reference:turn.text,response:dto.response,locale:dto.locale,matches:score.matches,missing:score.missing,extra:score.extra,substitutions:score.substitutions,expectedCount:score.expectedCount,errors},update:{}});
  if(row.lessonId!==id||row.revisionId!==dto.revisionId||row.level!==level||row.turnIndex!==dto.turnIndex||row.response!==dto.response||row.locale!==dto.locale)throw new ConflictException('答题编号已使用');
  const saved=gradeDictation(row.reference,row.response);
  return {id:row.id,reference:row.reference,response:row.response,score:saved};
 }
}
