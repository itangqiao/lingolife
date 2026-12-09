import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { maskHeadword } from './personal-sense-quiz';
import { readExampleCandidates } from './sense-example-candidates';

export function validateQueueExample(example:string,text:string){
  const value=example.trim();
  if(!value||value.length>4000)throw new BadRequestException('请输入 1–4000 字符的例句');
  if(!maskHeadword(value,text))throw new BadRequestException('例句须恰好包含一次完整目标词原形，以便生成原形填空题');
  if(value.toLocaleLowerCase('en-US')===text.trim().toLocaleLowerCase('en-US'))throw new BadRequestException('请提供完整语境，而非单独词形');
  return value;
}
export function missingExampleWhere(bankId?:string,senseId?:string):Prisma.WordSenseWhereInput{
  return {archivedAt:null,example:'',...(bankId?{word:{banks:{some:{bankId}}}}:{}),...(senseId?{id:senseId}:{})};
}
export async function missingExampleQueue(db:PrismaClient,bankId?:string,senseId?:string){
  return db.$transaction(async tx=>{
    if(bankId&&!await tx.bank.findUnique({where:{id:bankId},select:{id:true}}))throw new NotFoundException('词库不存在');
    const where=missingExampleWhere(bankId,senseId);
    const [total,items]=await Promise.all([
      tx.wordSense.count({where}),
      tx.wordSense.findMany({where,take:10,orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,wordId:true,part:true,meaning:true,reviewVersion:true,word:{select:{text:true,example:true,lexemeKey:true,personalSenses:{where:{archivedAt:null},select:{id:true,meaning:true}}}}}})
    ]);
    const {bySense,limited}=await readExampleCandidates(tx,items);
    return {total,candidateScanLimited:limited,items:items.map(({word,...item})=>({...item,text:word.text,referenceExample:word.example,candidates:bySense.get(item.id)||[]}))};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
}
export async function fillSenseExample(db:PrismaClient,wordId:string,senseId:string,input:{example:string;version:number;text:string}){
  const example=validateQueueExample(input.example,input.text);
  const changed=await db.wordSense.updateMany({where:{id:senseId,wordId,archivedAt:null,example:'',reviewVersion:input.version,word:{text:input.text}},data:{example,reviewVersion:{increment:1}}});
  if(changed.count!==1)throw new ConflictException('义项或词条已变化，请刷新队列；已有例句不会被覆盖');
  return {ok:true};
}
