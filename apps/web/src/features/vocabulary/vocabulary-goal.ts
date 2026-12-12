export const vocabularyGoalKey='lingolife.vocabulary-goal.v1';
export const goalDurations=[180,365,730] as const;
export type VocabularyGoal={version:1;startDate:string;startCount:number;duration:number};
const dayMs=86400000;
function dayNumber(date:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return NaN;
 const t=Date.parse(date+'T00:00:00Z');
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===date?t/dayMs:NaN;
}
const validCount=(count:unknown):count is number=>typeof count==='number'&&Number.isSafeInteger(count)&&count>=0;
export function readVocabularyGoal(raw:string|null):VocabularyGoal|null{
 if(raw===null)return null;
 try{
  const p=JSON.parse(raw) as Partial<VocabularyGoal>|null;
  if(!p||p.version!==1||typeof p.startDate!=='string'||!Number.isFinite(dayNumber(p.startDate))||!validCount(p.startCount)||p.startCount>=10000||!goalDurations.some(n=>n===p.duration))return null;
  return {version:1,startDate:p.startDate,startCount:p.startCount,duration:p.duration!};
 }catch{return null}
}
export function createVocabularyGoal(date:string,count:number,duration:number):VocabularyGoal|null{
 return readVocabularyGoal(JSON.stringify({version:1,startDate:date,startCount:count,duration}));
}
export function goalProgress(goal:VocabularyGoal,today:string,current:number){
 const elapsed=dayNumber(today)-dayNumber(goal.startDate);
 if(!Number.isFinite(elapsed)||elapsed<0||!validCount(current))return null;
 const remaining=Math.max(0,10000-current),left=Math.max(0,goal.duration-elapsed);
 const initialRate=(10000-goal.startCount)/goal.duration;
 const expected=goal.startCount+Math.floor((10000-goal.startCount)*Math.min(elapsed,goal.duration)/goal.duration);
 const difference=current-expected;
 const threshold=Math.max(25,Math.ceil(initialRate*3));
 const status=remaining===0?'reached':left===0?'overdue':elapsed<7?'initial':difference<=-threshold?'behind':difference<0?'slightly-behind':'on-track';
 return {elapsed,left,deadline:new Date((dayNumber(goal.startDate)+goal.duration)*dayMs).toISOString().slice(0,10),expected,difference,remaining,requiredPerDay:left>0?Math.ceil(remaining*10/left)/10:remaining===0?0:null,threshold,status};
}
