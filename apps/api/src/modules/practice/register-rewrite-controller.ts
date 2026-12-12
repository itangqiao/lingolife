import {BadRequestException,Body,ConflictException,Controller,Get,NotFoundException,Post,Query} from '@nestjs/common';
import {IsIn,IsString,IsUUID,MaxLength} from 'class-validator';
import {Database} from '../../infrastructure/database';
import {rewriteKinds,rewriteRatings,rewriteTasks,publicRewriteTask,normalizeRewriteResponse,rankRewrite} from './register-rewrite';
import type {RegisterRewriteAttempt} from '@prisma/client';
class SubmitDto{
 @IsUUID() id!:string;
 @IsString() @MaxLength(100) taskId!:string;
 @IsString() @MaxLength(2000) response!:string;
}
class RateDto{
 @IsUUID() id!:string;
 @IsIn(rewriteRatings) rating!:string;
}
const feedback=(row:RegisterRewriteAttempt)=>({id:row.id,taskId:row.taskId,kind:row.kind,level:row.level,title:row.title,source:row.source,instruction:row.instruction,criteria:row.criteria,references:row.references,note:row.note,response:row.response,rating:row.rating,createdAt:row.createdAt,ratedAt:row.ratedAt});
@Controller('register-rewrite')
export class RegisterRewriteController{
 constructor(private readonly db:Database){}
 @Get('tasks') async tasks(@Query('kind') kind:string){
  if(kind!=='all'&&!rewriteKinds.some(x=>x===kind))throw new BadRequestException('无效目标语域');
  const tasks=rewriteTasks.filter(t=>kind==='all'||t.kind===kind);
  const recent=await this.db.registerRewriteAttempt.findMany({where:{taskId:{in:tasks.map(t=>t.id)}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:500,select:{taskId:true,rating:true}});
  return rankRewrite(tasks,recent).map(publicRewriteTask);
 }
 @Get('history') async history(){
  return (await this.db.registerRewriteAttempt.findMany({orderBy:[{createdAt:'desc'},{id:'desc'}],take:50})).map(feedback);
 }
 @Get('stats') async stats(){
  const rows=await this.db.registerRewriteAttempt.groupBy({by:['kind','rating'],_count:{_all:true}});
  return rewriteKinds.map(kind=>{
   const group=rows.filter(r=>r.kind===kind),sum=(rating:string|null)=>group.filter(r=>r.rating===rating).reduce((n,r)=>n+r._count._all,0);
   return {kind,submitted:group.reduce((n,r)=>n+r._count._all,0),pending:sum(null),retry:sum('retry'),mostly:sum('mostly'),comfortable:sum('comfortable')};
  });
 }
 @Post('submit') async submit(@Body() dto:SubmitDto){
  const task=rewriteTasks.find(t=>t.id===dto.taskId),response=normalizeRewriteResponse(dto.response);
  if(!task||!response)throw new BadRequestException('请选择任务并完成英文改写');
  const {id:taskId,...snapshot}=task;
  const row=await this.db.registerRewriteAttempt.upsert({where:{id:dto.id},create:{id:dto.id,taskId,...snapshot,response},update:{}});
  if(row.taskId!==dto.taskId||row.response!==response)throw new ConflictException('提交编号冲突');
  return feedback(row);
 }
 @Post('rate') async rate(@Body() dto:RateDto){
  return this.db.$transaction(async tx=>{
   const row=await tx.registerRewriteAttempt.findUnique({where:{id:dto.id}});if(!row)throw new NotFoundException('改写记录不存在');
   if(row.rating===null)await tx.registerRewriteAttempt.updateMany({where:{id:dto.id,rating:null},data:{rating:dto.rating,ratedAt:new Date()}});
   const updated=await tx.registerRewriteAttempt.findUniqueOrThrow({where:{id:dto.id}});
   if(updated.rating!==dto.rating)throw new ConflictException('此记录已完成不同的自评');
   return feedback(updated);
  });
 }
}
