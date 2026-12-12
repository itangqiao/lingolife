import {BadRequestException,ConflictException} from '@nestjs/common';
import {PrismaClient} from '@prisma/client';
import {normalizeCurationItems,dictionaryCurationCandidates} from '../vocabulary/senses/sense-curation';
import {recordSenseExample} from '../vocabulary/senses/sense-example-library';
import {saveCorpusCollocationInTransaction} from '../collocations/corpus-collocations';
export type GapDraft={kind:'sense'|'collocation';wordId:string;expectedText:string;snapshotId:string;part?:string;meaning:string;example?:string;sourceLine?:string;pos?:string;relation?:string;partner?:string;senseId?:string;senseFingerprint?:string;phrase?:string};
export async function saveGapBatch(db:PrismaClient,items:GapDraft[]){
 if(!items.length||items.length>50)throw new BadRequestException('每批需要 1–50 项已审核资料');
 return db.$transaction(async tx=>{
  const ids=[...new Set(items.map(i=>i.wordId))].sort();
  for(const id of ids)await tx.$queryRaw`SELECT id FROM "Word" WHERE id = ${id} FOR UPDATE`;
  const words=await tx.word.findMany({where:{id:{in:ids}},select:{id:true,text:true,normalized:true}});
  const wordMap=new Map(words.map(w=>[w.id,w]));
  let senses=0,collocations=0,duplicates=0;
  for(const item of items){
   const w=wordMap.get(item.wordId);
   if(!w||w.text!==item.expectedText)throw new ConflictException('词条已改名或删除，请重新审核');
   if(item.kind==='sense'){
    const source=await tx.dictionaryEntryReference.findUnique({where:{snapshotId_normalized:{snapshotId:item.snapshotId,normalized:w.normalized}},select:{translation:true}});
    if(!source||!dictionaryCurationCandidates(source.translation,item.snapshotId,{uncapped:true}).some(c=>c.sourceLine===item.sourceLine))throw new ConflictException('词典候选已变化，请重新审核');
    let data;try{[data]=normalizeCurationItems([{wordId:w.id,part:item.part??'',meaning:item.meaning,example:item.example}])}catch(e){throw new BadRequestException(e instanceof Error?e.message:'义项资料无效')}
    const [created]=await tx.wordSense.createManyAndReturn({data:[data],skipDuplicates:true,select:{id:true,fingerprint:true,example:true}});
    if(created){senses++;await recordSenseExample(tx,created.id,created.fingerprint,created.example,{sourceKind:'manual'})}else duplicates++;
   }else if(item.kind==='collocation'){
    if(!item.senseId||!item.senseFingerprint||!item.pos||!item.relation||!item.partner||!item.phrase)throw new BadRequestException('搭配资料或来源不完整');
    const count=await saveCorpusCollocationInTransaction(tx,w.id,{snapshotId:item.snapshotId,pos:item.pos,relation:item.relation,partner:item.partner,senseId:item.senseId,phrase:item.phrase,meaning:item.meaning},item.senseFingerprint,true);
    collocations+=count;duplicates+=1-count;
   }else throw new BadRequestException('无效候选类型');
  }
  return {senses,collocations,duplicates};
 },{timeout:60000});
}
