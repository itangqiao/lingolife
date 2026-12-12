import {HttpException,HttpStatus,ServiceUnavailableException} from '@nestjs/common';
import {mkdir,readdir,writeFile,lstat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
export type BudgetKind='image'|'vision';
export function budgetDay(now=new Date()){return new Date(now.getTime()+8*3600000).toISOString().slice(0,10)}
export function budgetLimit(raw:string|undefined,fallback:number){
 if(raw===undefined||raw==='')return fallback;
 if(!/^\d+$/.test(raw)||Number(raw)>1000)throw new ServiceUnavailableException('每日 AI 请求上限配置无效');
 return Number(raw);
}
const limits=()=>({image:budgetLimit(process.env.LINGO_IMAGE_DAILY_LIMIT,20),vision:budgetLimit(process.env.LINGO_VISION_DAILY_LIMIT,30)});
const rootPath=()=>resolve(process.env.LINGO_AI_BUDGET_DIR||resolve(__dirname,'../../../../.ai-budget'));
async function directory(root:string,day:string,kind:BudgetKind){
 const dir=join(root,day,kind);
 for(const path of [root,join(root,day),dir]){
  await mkdir(path,{recursive:true});
  const s=await lstat(path);if(!s.isDirectory()||s.isSymbolicLink())throw new ServiceUnavailableException('AI 预算记录目录不可用');
 }
 return dir;
}
async function usedSlots(dir:string){return (await readdir(dir)).filter(n=>/^\d+\.request$/.test(n)).length}
export async function reserveBudget(kind:BudgetKind,root=rootPath(),limit=limits()[kind],now=new Date()){
 const dir=await directory(root,budgetDay(now),kind);
 if(await usedSlots(dir)>=limit)throw new HttpException('今日 AI 请求预算已用完',HttpStatus.TOO_MANY_REQUESTS);
 for(let i=0;i<limit;i++){
  try{await writeFile(join(dir,i+'.request'),now.toISOString(),{flag:'wx',mode:0o600});return}
  catch(e){if((e as NodeJS.ErrnoException).code!=='EEXIST')throw new ServiceUnavailableException('无法保存 AI 请求预算记录')}
 }
 throw new HttpException('今日 AI 请求预算已用完',HttpStatus.TOO_MANY_REQUESTS);
}
export async function studioBudgetStatus(root=rootPath(),now=new Date()){
 const day=budgetDay(now),caps=limits();
 const image=await usedSlots(await directory(root,day,'image')),vision=await usedSlots(await directory(root,day,'vision'));
 return {day,timezone:'UTC+08:00',image:{used:image,limit:caps.image},vision:{used:vision,limit:caps.vision}};
}
