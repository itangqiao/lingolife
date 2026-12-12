import { BadRequestException, ConflictException } from '@nestjs/common';
import type { PrismaClient } from '@prisma/client';
import { coreReadingUnits } from './core-reading-content';
import { adaptiveReadingUnits } from '../plans/adaptive-reading-content';
import { widerLevelUnits } from '../../immersion/wider-level-content';
import { spiralCafeUnits } from '../../practice/spiral-cafe-content';
const readingUnits=[...coreReadingUnits,...adaptiveReadingUnits,...widerLevelUnits,...spiralCafeUnits];
import { includesExpression } from '../../core/core-vocabulary-growth';
export type ReadingSignal={unitId:string;itemId:string;level:string;contextId:string;kind:string;createdAt:Date};
export function readingContexts(unitId:string,itemId:string,level:string){
 const unit=readingUnits.find(u=>u.id===unitId&&u.level===level);
 const item=unit?.items.find(i=>i.id===itemId);
 if(!unit?.series||!item)return [];
 return unit.series.reading.flatMap((p,i)=>includesExpression(p.en,item.phrase)?['p'+(i+1)]:[]);
}
export async function recordCoreReading(db:PrismaClient,unitId:string,level:string,input:{id:string;itemId:string;contextId:string;kind:string}){
 if(!['lookup','understood'].includes(input.kind)||!readingContexts(unitId,input.itemId,level).includes(input.contextId))throw new BadRequestException('无效的课程阅读语境');
 const data={unitId,itemId:input.itemId,level,contextId:input.contextId,kind:input.kind};
 const prior=await db.coreReadingSignal.findUnique({where:{id:input.id}});
 if(prior&&Object.entries(data).some(([k,v])=>prior[k as keyof typeof data]!==v))throw new ConflictException('阅读记录编号冲突');
 if(input.kind==='understood'&&!await db.coreReadingSignal.findUnique({where:{unitId_itemId_contextId_kind:{unitId,itemId:input.itemId,contextId:input.contextId,kind:'lookup'}}}))throw new BadRequestException('请先查看该语境词卡');
 await db.coreReadingSignal.createMany({data:[{id:input.id,...data}],skipDuplicates:true});
 const saved=await db.coreReadingSignal.findUnique({where:{unitId_itemId_contextId_kind:{unitId,itemId:input.itemId,contextId:input.contextId,kind:input.kind}}});
 if(!saved)throw new ConflictException('阅读记录编号冲突');
 return {saved:true,contextId:saved.contextId,kind:saved.kind};
}
export async function listCoreReading(db:PrismaClient,unitId:string,level:string){
 if(!readingUnits.some(u=>u.id===unitId&&u.level===level))throw new BadRequestException('无效的核心阅读课程');
 return db.coreReadingSignal.findMany({where:{unitId,level},select:{itemId:true,contextId:true,kind:true,createdAt:true}});
}
