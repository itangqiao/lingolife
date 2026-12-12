import { BadRequestException, Body, ConflictException, Controller, Get, Post } from '@nestjs/common';
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { Database } from '../../infrastructure/database';
import { findShadowingLesson, shadowingLessons, shadowingLevels, shadowingRatings, validShadowingDuration } from './shadowing-content';
class ShadowingDto {
  @IsUUID() id!:string;
  @IsString() @MaxLength(100) lessonId!:string;
  @IsIn(['en-US','en-GB']) locale!:string;
  @IsInt() @Min(500) @Max(45000) durationMs!:number;
  @IsIn([...shadowingRatings]) rating!:string;
}
@Controller('practice/shadowing')
export class ShadowingController{
  constructor(private readonly db:Database){}
  @Get('lessons') lessons(){return shadowingLessons}
  @Get('stats') async stats(){
    const rows=await this.db.shadowingAttempt.groupBy({by:['level','rating'],_count:{_all:true},_sum:{durationMs:true}});
    return shadowingLevels.map(level=>({level,completed:rows.filter(r=>r.level===level).reduce((n,r)=>n+r._count._all,0),durationMs:rows.filter(r=>r.level===level).reduce((n,r)=>n+(r._sum.durationMs||0),0),comfortable:rows.find(r=>r.level===level&&r.rating==='comfortable')?._count._all||0}));
  }
  @Post('attempts') async save(@Body() dto:ShadowingDto){
    const lesson=findShadowingLesson(dto.lessonId);
    if(!lesson||!validShadowingDuration(dto.durationMs))throw new BadRequestException('跟读材料或时长无效');
    const row=await this.db.shadowingAttempt.upsert({where:{id:dto.id},create:{id:dto.id,lessonId:lesson.id,level:lesson.level,text:lesson.text,locale:dto.locale,durationMs:dto.durationMs,rating:dto.rating},update:{}});
    if(row.lessonId!==dto.lessonId||row.locale!==dto.locale||row.durationMs!==dto.durationMs||row.rating!==dto.rating)throw new ConflictException('练习记录编号冲突');
    return {id:row.id,createdAt:row.createdAt};
  }
}
