import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type PrismaClient} from '@prisma/client';
import {createHash} from 'node:crypto';
import {states,canTransition,type ReviewState} from './studio-lifecycle';
import {parseHealthPage} from './studio-health';
export const actions=['assign-bank','archive-history','restore-history'] as const;
export type Action=typeof actions[number];
type Input={action:Action;ids:string[];bankId:string|null;note:string};
type Row={id:string;title:string;before:string;after:string;eligible:boolean;reason:string;stamp:string;chapterId?:string};
type Plan={input:Input;rows:Row[];bank:{id:string;name:string}|null};
const validId=(x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.length<=250&&x===x.trim();
export function parseGovernance(raw:unknown):Input{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('治理参数无效');
 const x=raw as Record<string,unknown>;
 if(!actions.includes(x.action as Action)||!Array.isArray(x.ids)||x.ids.length<1||x.ids.length>20||!x.ids.every(validId)||new Set(x.ids).size!==x.ids.length||typeof x.note!=='string'||!x.note.trim()||x.note.length>2000)throw new BadRequestException('请选择 1–20 条不同记录，填写治理备注');
 const action=x.action as Action;
 if(action==='assign-bank'&&!validId(x.bankId))throw new BadRequestException('请选择目标词库');
 if(action!=='assign-bank'&&x.bankId!=null&&x.bankId!=='')throw new BadRequestException('草稿治理不需要词库');
 return {action,ids:[...(x.ids as string[])].sort(),bankId:action==='assign-bank'?x.bankId as string:null,note:x.note.trim()};
}
export function matchesGovernanceInput(stored:unknown,input:Input){return JSON.stringify(parseGovernance(stored))===JSON.stringify(input)}
export function governanceToken(plan:Plan){return createHash('sha256').update(JSON.stringify(plan)).digest('hex')}
export function historicalEligibility(action:Action,row:{publishedAt:Date|null;version:number;latestVersion:number;state:string}){
 if(row.publishedAt)return '已发布版本受保护';
 if(row.version>=row.latestVersion)return '最新版本应通过版本与发布管理';
 if(!states.includes(row.state as ReviewState))return '审核状态未知';
 const to:ReviewState=action==='archive-history'?'archived':'draft';
 if(!canTransition(row.state as ReviewState,to))return action==='archive-history'?'已归档或状态不允许':'仅允许恢复已归档的历史草稿';
 return '';
}
async function inspect(tx:Prisma.TransactionClient,input:Input):Promise<Plan>{
 const rows:Row[]=[];
 if(input.action==='assign-bank'){
  const bank=await tx.bank.findUnique({where:{id:input.bankId!},select:{id:true,name:true}});
  if(!bank)throw new NotFoundException('目标词库不存在');
  const words=await tx.word.findMany({where:{id:{in:input.ids}},select:{id:true,text:true,updatedAt:true,banks:{orderBy:{bankId:'asc'},select:{bankId:true}}}});
  const byId=new Map(words.map(w=>[w.id,w]));
  for(const id of input.ids){
   const w=byId.get(id),reason=!w?'词条不存在':w.banks.length?'已拥有词库归属，请通过正常词库维护处理':'';
   rows.push({id,title:w?.text??id,before:w?.banks.map(b=>b.bankId).join('、')||'无词库归属',after:bank.name,eligible:!reason,reason,stamp:JSON.stringify([w?.updatedAt.toISOString()??null,w?.banks.map(b=>b.bankId)??[]])});
  }
  return {input,rows,bank};
 }
 for(const id of input.ids){
  const r=await tx.storyRevision.findUnique({where:{id},select:{id:true,chapterId:true,title:true,version:true,publishedAt:true,reviewWorkflow:{select:{state:true,version:true,note:true}},chapter:{select:{revisions:{orderBy:{version:'desc'},take:1,select:{id:true,version:true}}}}}});
  if(!r){rows.push({id,title:id,before:'未知',after:'保留',eligible:false,reason:'版本不存在',stamp:'missing'});continue}
  const latest=r.chapter.revisions[0],state=r.reviewWorkflow?.state??'draft',reason=historicalEligibility(input.action,{publishedAt:r.publishedAt,version:r.version,latestVersion:latest?.version??r.version,state});
  rows.push({id,title:r.title+' · V'+r.version,before:state,after:input.action==='archive-history'?'archived':'draft',eligible:!reason,reason,stamp:JSON.stringify([r.publishedAt?.toISOString()??null,latest?.id??null,r.reviewWorkflow?.version??0,state,r.reviewWorkflow?.note??'']),chapterId:r.chapterId});
 }
 return {input,rows,bank:null};
}
export async function governanceBanks(db:PrismaClient){
 return db.bank.findMany({orderBy:[{name:'asc'},{id:'asc'}],select:{id:true,name:true}});
}
export async function previewGovernance(db:PrismaClient,raw:unknown){
 const input=parseGovernance(raw);
 return db.$transaction(async tx=>{const plan=await inspect(tx,input);return {...plan,token:governanceToken(plan),eligible:plan.rows.filter(r=>r.eligible).length}},{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,timeout:30000});
}
export async function executeGovernance(db:PrismaClient,raw:unknown){
 const input=parseGovernance(raw),x=raw as Record<string,unknown>;
 if(x.confirmed!==true||typeof x.token!=='string'||!/^[a-f0-9]{64}$/.test(x.token))throw new BadRequestException('需要最新预览令牌及人工确认');
 const token=x.token;
 try{return await db.$transaction(async tx=>{
  const previous=await tx.studioGovernanceBatch.findUnique({where:{token}});
  if(previous){
   const stored=previous.plan as unknown as Plan;
   if(!matchesGovernanceInput(stored.input,input))throw new ConflictException('预览令牌与治理选择不匹配');
   return {id:previous.id,results:previous.results,unchanged:true};
  }
  const plan=await inspect(tx,input);
  if(governanceToken(plan)!==token)throw new ConflictException('资源状态已变化，请重新预览');
  if(plan.rows.some(r=>!r.eligible))throw new ConflictException('存在不可处理的记录，请移除后重新预览');
  const results:{id:string;before:string;after:string;chapterId?:string}[]=[];
  for(const row of plan.rows){
   if(input.action==='assign-bank'){
    await tx.bankWord.create({data:{bankId:input.bankId!,wordId:row.id}});
   }else{
    const current=await tx.studioStoryReview.findUnique({where:{revisionId:row.id},select:{version:true,state:true}}),version=(current?.version??0)+1;
    await tx.studioStoryReview.upsert({where:{revisionId:row.id},create:{revisionId:row.id,state:row.after,version,note:input.note},update:{state:row.after,version,note:input.note}});
    await tx.studioStoryReviewEvent.create({data:{revisionId:row.id,version,fromState:row.before,toState:row.after,note:input.note}});
   }
   results.push({id:row.id,before:row.before,after:row.after,...(row.chapterId?{chapterId:row.chapterId}:{})});
  }
  const batch=await tx.studioGovernanceBatch.create({data:{token,action:input.action,plan:JSON.parse(JSON.stringify(plan)) as Prisma.InputJsonValue,results:JSON.parse(JSON.stringify(results)) as Prisma.InputJsonValue}});
  return {id:batch.id,results,unchanged:false};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:60000})}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))throw new ConflictException('资源或治理批次已更新，请刷新');throw e}
}
export async function governanceHistory(db:PrismaClient,pageRaw:unknown){
 const page=parseHealthPage(pageRaw),size=20;
 return db.$transaction(async tx=>{
  const [total,items]=await Promise.all([tx.studioGovernanceBatch.count(),tx.studioGovernanceBatch.findMany({orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(page-1)*size,take:size})]);
  return {total,page,size,items};
 },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
