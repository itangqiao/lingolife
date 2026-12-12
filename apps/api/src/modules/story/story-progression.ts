import type { PublishedLevel } from './story-content';

export type CareerChange={path:string;step:'apply'|'interview'|'accept';title:string;en:string;wage:number;minWork:number;minStudy:number;chapterIndex:number};
export type HousingChange={title:string;en:string;rent:number;chapterIndex:number};
export type LifeSnapshot={title:string;en:string;slots:number;cash:number;kind:string;outcome:string;placeId?:string;placeTitle?:string;career?:CareerChange;housing?:HousingChange};
export type LifeRecord={id:string;day:number;activityId:string;snapshot:unknown;createdAt?:Date};
export const lifeRules={A2:{initial:250,housing:'合租住所',rent:25,work:'咖啡馆兼职'},B1:{initial:400,housing:'合租公寓',rent:30,work:'咖啡馆与社区服务'},B2:{initial:800,housing:'城市公寓',rent:45,work:'科技公司项目工作'}} as const;
export function progression(level:PublishedLevel,day:number,actions:LifeRecord[]){
 const base=lifeRules[level],ordered=[...actions].sort((a,b)=>a.day-b.day||(a.createdAt?.getTime()??0)-(b.createdAt?.getTime()??0)||a.id.localeCompare(b.id));
 const records=ordered.map(a=>({day:a.day,...a.snapshot as LifeSnapshot}));
 let job:{path:string;title:string;en:string;wage:number;placeId:string}|null=null,home:HousingChange|null=null,rent=0,chargeFrom=2,currentRent:number=base.rent;
 const stages:Record<string,{step:'apply'|'interview'|'accept';day:number}>={};
 for(const r of records){
  if(r.career){const c=r.career;stages[c.path]={step:c.step,day:r.day};if(c.step==='accept')job={path:c.path,title:c.title,en:c.en,wage:c.wage,placeId:level==='B2'?'B2:office':c.path==='coordinator'?'B1:centre':level+':cafe'}}
  if(r.housing){const effective=r.day+1;rent+=Math.max(0,effective-chargeFrom)*currentRent;chargeFrom=effective;currentRent=r.housing.rent;home=r.housing}
 }
 rent+=Math.max(0,day-chargeFrom+1)*currentRent;
 const work=records.filter(r=>r.kind==='work'&&r.cash>0).length,study=records.filter(r=>r.kind==='study').length,community=records.filter(r=>r.kind==='community').length;
 return {job,home,stages,work,study,community,rent,goals:[{label:'完成3次模拟工作',current:work,target:3},{label:'安排2次模拟学习',current:study,target:2},{label:'获得新职位',current:job?1:0,target:1},{label:'完成一次住房升级',current:home?1:0,target:1}],notice:'技能与里程碑基于模拟活动次数，仅用于游戏进展。面试是模拟步骤，不代表实际英语水平、就业资格或招聘结果。'};
}
export function progressionBlock(a:Pick<LifeSnapshot,'career'|'housing'>,p:ReturnType<typeof progression>,done:Set<number>,day:number):string|null{
 if(a.career){
  const c=a.career,s=p.stages[c.path];
  if(p.job)return p.job.path===c.path?'completed':'alternate';
  if(!done.has(c.chapterIndex))return 'locked';
  if(c.step==='apply'){if(s)return 'completed';if(p.work<c.minWork||p.study<c.minStudy)return 'skills';}
  if(c.step==='interview'){if(s?.step==='interview'||s?.step==='accept')return 'completed';if(s?.step!=='apply')return 'prerequisite';if(day<=s.day)return 'waiting';}
  if(c.step==='accept'){if(s?.step!=='interview')return 'prerequisite';}
 }
 if(a.housing){if(p.home)return 'completed';if(!done.has(a.housing.chapterIndex))return 'locked';}
 return null;
}
