import { BadRequestException, Body, Controller, Get, Headers, HttpException, HttpStatus, Injectable, NotFoundException, Param, Post } from '@nestjs/common';
import { ChatProvider } from '@prisma/client';
import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { apiReply, codexReply } from './chat';
import { Database } from '../../infrastructure/database';
import { chatEncounters } from '../../shared/recurrence';
type Turn={role:'user'|'assistant';content:string};
class NewSessionDto { @IsIn(['codex','api']) provider!:ChatProvider; }
class MessageDto { @IsString() @MaxLength(3000) content!:string; @IsUUID() requestId!:string; @IsOptional() @IsArray() @ArrayMaxSize(3) @IsString({each:true}) @MaxLength(100,{each:true}) targetWordIds?:string[]; }
const inFlight=new Set<string>();
const initialTurn:Turn={role:'assistant',content:'Your manager asks: We have a difficult client request. Do you think you can handle it?'};
function checkOrigin(origin?:string){if(origin&&!/^http:\/\/(127\.0\.0\.1|localhost):5173$/.test(origin))throw new HttpException('不允许此来源访问对话服务',HttpStatus.FORBIDDEN)}
@Injectable()
export class ChatSessions {
  constructor(private readonly db:Database){}
  async list(){return this.db.chatSession.findMany({orderBy:{updatedAt:'desc'},take:100,include:{messages:{orderBy:{seq:'asc'},take:1,select:{content:true,role:true}}}})}
  async get(id:string){const session=await this.db.chatSession.findUnique({where:{id},include:{messages:{orderBy:{seq:'asc'}}}});if(!session)throw new NotFoundException('对话不存在');return session}
  async create(provider:ChatProvider){return this.db.chatSession.create({data:{provider}})}
  async send(id:string, content:string, requestId:string, answer:(provider:ChatProvider, turns:Turn[])=>Promise<string>=(provider,turns)=>provider==='codex'?codexReply(turns):apiReply(turns), targetWordIds:string[]=[]){
    const text=content.trim();if(!text)throw new BadRequestException('请输入对话内容');
    if(inFlight.has(id))throw new HttpException('这段对话正在回复，请稍候',HttpStatus.CONFLICT);inFlight.add(id);
    try{const prior=await this.db.chatMessage.findUnique({where:{sessionId_requestId:{sessionId:id,requestId}}});if(prior){const priorUser=await this.db.chatMessage.findUnique({where:{sessionId_seq:{sessionId:id,seq:prior.seq-1}}});if(!priorUser||priorUser.role!=='user'||priorUser.content!==text)throw new BadRequestException('该请求编号已用于其他消息');return {reply:prior.content}}
    const session=await this.db.chatSession.findUnique({where:{id},include:{messages:{orderBy:{seq:'desc'},take:18}}});if(!session)throw new NotFoundException('对话不存在');
      const settings=targetWordIds.length?await this.db.appSetting.findUnique({where:{id:1}}):null;
      const targets=targetWordIds.length?await this.db.word.findMany({where:{id:{in:targetWordIds},...(settings?.currentBankId?{banks:{some:{bankId:settings.currentBankId}}}:{})},select:{id:true,text:true,mastery:true}}):[];
      const history:Turn[]=session.messages.slice().reverse().map(x=>({role:x.role,content:x.content.slice(0,3000)}));history.unshift(targets.length?{role:'assistant',content:initialTurn.content+'\nOptional vocabulary goals (use only where natural): '+JSON.stringify(targets.map(w=>w.text))}:initialTurn);history.push({role:'user',content:text});while(history.length>1&&history.reduce((n,x)=>n+x.content.length,0)>18000)history.shift();
      const reply=await answer(session.provider,history);if(!reply.trim())throw new BadRequestException('模型未返回有效回复');
      const seq=(session.messages[0]?.seq||0);return await this.db.$transaction(async tx=>{await tx.chatMessage.createMany({data:[{sessionId:id,seq:seq+1,role:'user',content:text},{sessionId:id,seq:seq+2,role:'assistant',content:reply,requestId}]});const encounters=chatEncounters(targets,id,seq+1,text,reply);if(encounters.length)await tx.vocabularyEncounter.createMany({data:encounters,skipDuplicates:true});await tx.chatSession.update({where:{id},data:{updatedAt:new Date()}});return {reply}});
    }finally{inFlight.delete(id)}
  }
}
@Controller('chat/sessions')
export class ChatSessionsController {
  constructor(private readonly sessions:ChatSessions){}
  @Get() list(){return this.sessions.list()}
  @Get(':id') get(@Param('id') id:string){return this.sessions.get(id)}
  @Post() create(@Body() dto:NewSessionDto,@Headers('origin') origin?:string){checkOrigin(origin);return this.sessions.create(dto.provider)}
  @Post(':id/messages') send(@Param('id') id:string,@Body() dto:MessageDto,@Headers('origin') origin?:string){checkOrigin(origin);return this.sessions.send(id,dto.content,dto.requestId,undefined,dto.targetWordIds)}
}
