import {BadGatewayException,BadRequestException,Body,ConflictException,Controller,Get,Headers,HttpException,HttpStatus,NotFoundException,Param,Post} from '@nestjs/common';
import {IsBoolean,IsIn,IsInt,IsUUID,Max,Min} from 'class-validator';
import {Database} from '../../infrastructure/database';
import {apiReply,codexReply} from '../immersion/chat';
import {diagnosticInstruction,diagnosticPrompt,parseDiagnostic,diagnosticKinds} from './rewrite-diagnostic';
class AnalyzeDto{
 @IsIn(['api','codex']) provider!:'api'|'codex';
 @IsBoolean() consent!:boolean;
}
class ReviewDto{
 @IsInt() @Min(0) @Max(7) index!:number;
 @IsIn(['accepted','dismissed']) status!:string;
}
const running=new Set<string>();
@Controller('register-rewrite/diagnostics')
export class RewriteDiagnosticController{
 constructor(private readonly db:Database){}
 @Get('archive') async archive(){
  const [counts,entries]=await Promise.all([
   this.db.rewriteDiagnosticIssue.groupBy({by:['kind','status'],_count:{_all:true}}),
   this.db.rewriteDiagnosticIssue.findMany({where:{status:'accepted'},orderBy:[{createdAt:'desc'},{id:'asc'}],take:100,include:{diagnostic:{select:{attemptId:true,attempt:{select:{title:true,kind:true}}}}}})
  ]);
  return {counts:diagnosticKinds.map(kind=>({kind,accepted:counts.filter(x=>x.kind===kind&&x.status==='accepted').reduce((n,x)=>n+x._count._all,0),pending:counts.filter(x=>x.kind===kind&&x.status==='pending').reduce((n,x)=>n+x._count._all,0),dismissed:counts.filter(x=>x.kind===kind&&x.status==='dismissed').reduce((n,x)=>n+x._count._all,0)})),entries};
 }
 @Get(':id') async get(@Param('id') id:string){
  return this.db.rewriteDiagnostic.findUnique({where:{attemptId:id},include:{issues:{orderBy:{index:'asc'}}}});
 }
 @Post(':id/analyze') async analyze(@Param('id') id:string,@Body() dto:AnalyzeDto,@Headers('origin') origin?:string,@Headers('content-type') contentType?:string){
  if(origin&&!/^http:\/\/(127\.0\.0\.1|localhost):5173$/.test(origin))throw new HttpException('不允许此来源使用模型',HttpStatus.FORBIDDEN);
  if(!contentType?.toLowerCase().startsWith('application/json')||!dto.consent)throw new BadRequestException('请明确确认发送当前改写内容');
  const attempt=await this.db.registerRewriteAttempt.findUnique({where:{id}});
  if(!attempt)throw new NotFoundException('改写记录不存在');
  const existing=await this.get(id);if(existing)return existing;
  if(running.size)throw new HttpException('已有改写诊断正在运行，请稍后重试',HttpStatus.TOO_MANY_REQUESTS);
  running.add(id);
  try{
   const prompt=diagnosticPrompt(attempt);
   const raw=dto.provider==='codex'?await codexReply([{role:'user',content:prompt}],undefined,diagnosticInstruction):await apiReply([{role:'user',content:prompt}],undefined,undefined,diagnosticInstruction);
   let parsed;try{parsed=parseDiagnostic(raw,attempt.response)}catch{throw new BadGatewayException('模型诊断格式或原文定位不可靠，请重试；未保存建议')}
   return await this.db.rewriteDiagnostic.upsert({where:{attemptId:id},create:{attemptId:id,provider:dto.provider,summary:parsed.summary,revision:parsed.revision,issues:{create:parsed.issues.map((issue,index)=>({...issue,index}))}},update:{},include:{issues:{orderBy:{index:'asc'}}}});
  }finally{running.delete(id)}
 }
 @Post(':id/review') async review(@Param('id') id:string,@Body() dto:ReviewDto){
  return this.db.$transaction(async tx=>{
   const diagnostic=await tx.rewriteDiagnostic.findUnique({where:{attemptId:id},select:{id:true}});
   if(!diagnostic)throw new NotFoundException('诊断不存在');
   const issue=await tx.rewriteDiagnosticIssue.findUnique({where:{diagnosticId_index:{diagnosticId:diagnostic.id,index:dto.index}}});
   if(!issue)throw new NotFoundException('建议不存在');
   if(issue.status==='pending')await tx.rewriteDiagnosticIssue.updateMany({where:{id:issue.id,status:'pending'},data:{status:dto.status,reviewedAt:new Date()}});
   const current=await tx.rewriteDiagnosticIssue.findUniqueOrThrow({where:{id:issue.id}});
   if(current.status!==dto.status)throw new ConflictException('该建议已完成不同的审核');
   return current;
  });
 }
}
