import {BadRequestException,NotFoundException} from '@nestjs/common';
import {PrismaClient} from '@prisma/client';
import {clickedReadingToken} from './reading-auto-capture-rules';
import {registerLexemes} from '../../shared/shared-lexicon';
import {encounterId} from '../../shared/recurrence';
import {normalizeWord} from '../../shared/normalize';
export async function captureReadingLookup(db:PrismaClient,documentId:string,input:{token:string;offset:number;pageStart:number},now=new Date()){
 return db.$transaction(async tx=>{
  const doc=await tx.readingDocument.findUnique({where:{id:documentId},select:{text:true}});
  if(!doc)throw new NotFoundException('阅读材料不存在');
  const token=clickedReadingToken(doc.text,input.offset,input.pageStart,input.token);
  if(!token)throw new BadRequestException('点击位置与正文词形不匹配，请重新选择');
  const exact=normalizeWord(doc.text.slice(input.offset,input.offset+input.token.length));
  let word=await tx.word.findUnique({where:{normalized:exact}})??await tx.word.findUnique({where:{normalized:token}});
  let created=0;
  if(!word){
   await registerLexemes(tx,[{text:token}]);
   created=(await tx.word.createMany({data:[{text:token,normalized:token,lexemeKey:token}],skipDuplicates:true})).count;
   word=await tx.word.findUniqueOrThrow({where:{normalized:token}});
  }
  // Match the existing recurrence identity: one lookup per word, page and UTC day.
  const id=encounterId(['reading',documentId,input.pageStart,word.id,'reading_lookup',now.toISOString().slice(0,10)]);
  const event=await tx.vocabularyEncounter.createMany({data:[{id,wordId:word.id,kind:'reading_lookup',createdAt:now,readingDocumentId:documentId,readingBaselineMastery:word.mastery,readingBaselineHasMeaning:!!word.meaning.trim()}],skipDuplicates:true});
  return {word,created:created===1,recorded:event.count===1};
 });
}
