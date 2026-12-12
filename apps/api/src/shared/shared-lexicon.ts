import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Prisma, PrismaClient } from '@prisma/client';
import { normalizeStoryTerm } from '../modules/story/story-forms';
import { readSenseProgress, summarizeSense } from '../modules/vocabulary/senses/sense-progress';

export const cefrLevels=['A1','A2','B1','B2','C1','C2'] as const;
export async function registerLexemes(tx:Prisma.TransactionClient,words:{text:string}[]){
 const entries=new Map<string,string>();
 for(const w of words){const key=normalizeStoryTerm(w.text);if(key&&!entries.has(key))entries.set(key,w.text.trim().replace(/\s+/gu,' '));}
 const list=[...entries].map(([normalized,text])=>({normalized,text,forms:[] as string[]}));
 for(let i=0;i<list.length;i+=1000)await tx.lexeme.createMany({data:list.slice(i,i+1000),skipDuplicates:true});
}
export function senseReviewStatus(s:{cefr:string|null;evidence:string|null;source:string|null;reviewedAt:Date|null}){
 return !s.cefr||!s.evidence||!s.source?'ungraded':s.reviewedAt?'reviewed':'source-provided';
}
export function parseSenseReview(raw:unknown){
 if(!raw||typeof raw!=='object')throw new BadRequestException('义项格式错误');
 const x=raw as Record<string,unknown>;
 const fields=['lexemeKey','meaning','cefr','evidence','source'] as const;
 for(const field of fields)if(typeof x[field]!=='string'||!(x[field] as string).trim())throw new BadRequestException('缺少义项字段：'+field);
 const lexemeKey=normalizeStoryTerm(x.lexemeKey as string),meaning=(x.meaning as string).trim(),cefr=x.cefr as string,evidence=(x.evidence as string).trim(),source=(x.source as string).trim();
 if(!lexemeKey||lexemeKey.length>200||meaning.length>2000||evidence.length>2000||source.length>2048||!cefrLevels.some(l=>l===cefr)||x.confirmed!==true)throw new BadRequestException('请选择有效等级、填写具体义项并确认已人工核对出处');
 let url:URL;try{url=new URL(source)}catch{throw new BadRequestException('请输入有效的 HTTPS 词典出处')};
 if(url.protocol!=='https:'||url.username||url.password)throw new BadRequestException('出处必须是无凭据的 HTTPS 地址');
 return {lexemeKey,meaning,cefr,evidence,source};
}
export async function reviewDictionarySense(db:PrismaClient,raw:unknown){
 const x=parseSenseReview(raw);
 if(!await db.lexeme.findUnique({where:{normalized:x.lexemeKey}}))throw new NotFoundException('共享词条不存在');
 const id=JSON.stringify([x.lexemeKey,x.meaning,x.cefr,x.evidence,x.source]);
 // Add a new immutable sense when meaning, level or evidence changes. Never rewrite historical story targets.
 const s=await db.lexemeSense.upsert({where:{id},create:{id,...x,reviewedAt:new Date()},update:{reviewedAt:new Date()}});
 return {...s,status:senseReviewStatus(s)};
}
export async function dictionaryCatalog(db:PrismaClient,query:{q?:unknown;bankId?:unknown;status?:unknown;level?:unknown;profileLevel?:unknown;page?:unknown;lexemeKey?:unknown}){
 const q=typeof query.q==='string'?query.q.trim().slice(0,100):'';
 const bankId=typeof query.bankId==='string'&&query.bankId?query.bankId:null;
 const status=typeof query.status==='string'?query.status:'';
 const level=typeof query.level==='string'?query.level:'';
 const profileLevel=typeof query.profileLevel==='string'?query.profileLevel:'';
 if(profileLevel&&!cefrLevels.some(l=>l===profileLevel))throw new BadRequestException('未知词表等级');
 const page=Math.max(1,Math.min(100000,Math.floor(Number(query.page)||1)));
 if(status&&!['reviewed','source-provided','ungraded'].includes(status))throw new BadRequestException('未知审核状态');
 if(level&&!cefrLevels.some(l=>l===level))throw new BadRequestException('未知等级');
 const and:Prisma.LexemeWhereInput[]=[];
 if(typeof query.lexemeKey==='string'&&query.lexemeKey.trim())and.push({normalized:query.lexemeKey});
 if(q)and.push({OR:[{text:{contains:q,mode:'insensitive'}},{senses:{some:{meaning:{contains:q,mode:'insensitive'}}}},{words:{some:{meaning:{contains:q,mode:'insensitive'}}}}]});
 if(profileLevel)and.push({profiles:{some:{cefr:profileLevel}}});
 if(bankId)and.push({words:{some:{banks:{some:{bankId}}}}});
 const grade:Prisma.LexemeSenseWhereInput={...(level?{cefr:level}:{}),...(status==='reviewed'?{reviewedAt:{not:null},cefr:level||{not:null},evidence:{not:null},source:{not:null}}:status==='source-provided'?{reviewedAt:null,cefr:level||{not:null},evidence:{not:null},source:{not:null}}:{})};
 if(status==='ungraded')and.push(level?{senses:{some:{cefr:level,OR:[{evidence:null},{source:null}]}}}:{OR:[{senses:{none:{}}},{senses:{some:{OR:[{cefr:null},{evidence:null},{source:null}]}}}]});
 else if(status||level)and.push({senses:{some:grade}});
 const where:Prisma.LexemeWhereInput={AND:and};
 const [total,rows,banks,profileSources]=await db.$transaction([
  db.lexeme.count({where}),
  db.lexeme.findMany({where,orderBy:{normalized:'asc'},skip:(page-1)*50,take:50,include:{profiles:{orderBy:[{cefr:'asc'},{sourceId:'asc'},{rowNumber:'asc'}],select:{headword:true,pos:true,cefr:true,sourceId:true,rowNumber:true}},senses:{orderBy:{meaning:'asc'},include:{_count:{select:{targets:true}}}},words:{select:{id:true,text:true,meaning:true,part:true,mastery:true,banks:{select:{bank:{select:{id:true,name:true}}}}}}}}),
  db.bank.findMany({orderBy:{name:'asc'},select:{id:true,name:true}}),
  db.vocabularyProfileSource.findMany({orderBy:{id:'asc'},select:{id:true,title:true,version:true,sourceUrl:true,license:true,attribution:true,_count:{select:{entries:true}}}})
 ]);
 const learning=await readSenseProgress(db,rows.flatMap(w=>w.senses.map(s=>s.id)));
 return {total,page,pageSize:50,banks,profileSources,rows:rows.map(w=>({...w,senses:w.senses.map(s=>({...s,status:senseReviewStatus(s),learning:learning.get(s.id)||summarizeSense([])}))}))};
}
