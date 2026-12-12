import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {Prisma,type PrismaClient} from '@prisma/client';
import {interactiveAssetTypes,type InteractiveAssetType} from './studio-interactive-assets';

type Source={id:string;content:unknown};
function canonical(value:unknown):unknown{
 if(Array.isArray(value))return value.map(canonical);
 if(value&&typeof value==='object'){
  const row=value as Record<string,unknown>;
  return Object.fromEntries(Object.keys(row).sort().map(key=>[key,canonical(row[key])]));
 }
 return value;
}
export function interactiveContentDigest(content:unknown){
 return createHash('sha256').update(JSON.stringify(canonical(content))).digest('hex');
}
export function interactiveRevisionId(type:InteractiveAssetType,assetId:string,version:number){
 return 'iar-'+createHash('sha256').update(type+'\\0'+assetId+'\\0'+version).digest('hex').slice(0,40);
}
type AssetSource={type:InteractiveAssetType;rows:Source[]};
export async function backfillInteractiveAssetBaselines(db:PrismaClient){
 return db.$transaction(async tx=>{
  const sources:AssetSource[]=[
   {type:'role-scenario',rows:await tx.storyRoleScenario.findMany({select:{id:true,content:true}})},
   {type:'world-character',rows:await tx.storyWorldCharacter.findMany({select:{id:true,profile:true}}).then(rows=>rows.map(r=>({id:r.id,content:r.profile})))},
   {type:'world-event',rows:await tx.storyWorldEvent.findMany({select:{id:true,content:true}})},
   {type:'life-place',rows:await tx.storyLifePlace.findMany({select:{id:true,content:true}})},
   {type:'life-activity',rows:await tx.storyLifeActivity.findMany({select:{id:true,content:true}})},
   {type:'listening-lesson',rows:await tx.storyListeningLesson.findMany({select:{id:true,content:true}})}
  ];
  const counts:{type:InteractiveAssetType;total:number;created:number;unchanged:number}[]=[];
  const publishedAt=new Date();
  for(const source of sources){
   let created=0,unchanged=0;
   for(const row of source.rows){
    const digest=interactiveContentDigest(row.content);
    const prior=await tx.studioInteractiveAssetRevision.findUnique({where:{assetType_assetId_version:{assetType:source.type,assetId:row.id,version:1}}});
    if(prior){
     if(prior.digest!==digest||!prior.isBaseline||prior.status!=='published')throw new ConflictException('互动内容基线与当前源内容不一致：'+source.type+'/'+row.id);
     unchanged++;continue;
    }
    await tx.studioInteractiveAssetRevision.create({data:{
     id:interactiveRevisionId(source.type,row.id,1),assetType:source.type,assetId:row.id,version:1,
     content:row.content as Prisma.InputJsonValue,digest,status:'published',isBaseline:true,publishedAt
    }});
    created++;
   }
   counts.push({type:source.type,total:source.rows.length,created,unchanged});
  }
  return {counts,total:counts.reduce((n,r)=>n+r.total,0),created:counts.reduce((n,r)=>n+r.created,0),unchanged:counts.reduce((n,r)=>n+r.unchanged,0),asOf:publishedAt.toISOString(),notice:'仅为现有六类内容创建不可变 V1 快照；未修改源内容表、学习记录或学习端读取路径。'};
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:60000});
}
function assetType(raw:unknown):InteractiveAssetType{
 if(typeof raw!=='string'||!interactiveAssetTypes.includes(raw as InteractiveAssetType))throw new BadRequestException('内容类型无效');
 return raw as InteractiveAssetType;
}
function identity(raw:unknown,label:string){
 if(typeof raw!=='string'||!raw.trim()||raw.length>200)throw new BadRequestException(label+'无效');
 return raw.trim();
}
function versionNumber(raw:unknown){
 const value=typeof raw==='number'?raw:typeof raw==='string'&&/^\\d+$/.test(raw)?Number(raw):NaN;
 if(!Number.isSafeInteger(value)||value<1||value>1000000)throw new BadRequestException('版本号无效');
 return value;
}
export async function listInteractiveAssetRevisions(db:PrismaClient,typeRaw:unknown,idRaw:unknown){
 const type=assetType(typeRaw),id=identity(idRaw,'资产 ID');
 const items=await db.studioInteractiveAssetRevision.findMany({where:{assetType:type,assetId:id},orderBy:{version:'desc'},select:{id:true,version:true,digest:true,status:true,isBaseline:true,createdAt:true,publishedAt:true}});
 return {type,assetId:id,items,total:items.length};
}
export async function readInteractiveAssetRevision(db:PrismaClient,typeRaw:unknown,idRaw:unknown,versionRaw:unknown){
 const type=assetType(typeRaw),id=identity(idRaw,'资产 ID'),version=versionNumber(versionRaw);
 const row=await db.studioInteractiveAssetRevision.findUnique({where:{assetType_assetId_version:{assetType:type,assetId:id,version}}});
 if(!row)throw new NotFoundException('内容历史版本不存在');
 return row;
}
