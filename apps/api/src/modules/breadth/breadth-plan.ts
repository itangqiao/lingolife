import { activityDate, type ActivityEvent } from './breadth-analytics';
type Candidate={id:string;mastery:string;meaning:string;root:string|null;dueAt:Date|null};
const DAY=86400000;
const startOfDay=(now:Date)=>Date.parse(activityDate(now)+'T00:00:00Z')-8*3600000;
export function dailyBudget(events:ActivityEvent[],now:Date){
 const start=startOfDay(now),today=events.filter(e=>e.createdAt.getTime()>=start&&e.createdAt<=now);
 const recent=events.filter(e=>e.createdAt.getTime()>=start-7*DAY&&e.createdAt.getTime()<start);
 const priorDays=new Set(recent.map(e=>activityDate(e.createdAt))).size;
 const priorWordDays=new Set(recent.map(e=>activityDate(e.createdAt)+':'+e.wordId)).size;
 const budget=priorDays>=3?Math.max(30,Math.min(300,Math.round(priorWordDays/priorDays/10)*10)):50;
 const handled=new Set(today.map(e=>e.wordId)),left=Math.max(0,budget-handled.size);
 return {start,budget,priorDays,handled,left};
}
export function planBreadth(events:ActivityEvent[],words:Candidate[],knownRoots:Set<string>,now:Date){
 const {start,budget,priorDays,handled,left}=dailyBudget(events,now);
 let due=0,fresh=0,cooling=0,missing=0;
 const availableRoots=new Set<string>();
 for(const w of words){
  if(w.mastery!=='NEW')continue;
  if(!w.meaning.trim()){missing++;continue}
  if(w.root&&!knownRoots.has(w.root))availableRoots.add(w.root);
  if(w.dueAt&&w.dueAt>now){cooling++;continue}
  if(handled.has(w.id))continue;
  if(w.dueAt)due++;else fresh++;
 }
 const reviewTarget=Math.min(due,left),newTarget=Math.min(fresh,left-reviewTarget);
 const lookup=new Map(words.map(w=>[w.id,w]));
 const window=events.filter(e=>e.createdAt.getTime()>=start-29*DAY&&e.createdAt<=now);
 const activeDays=new Set(window.map(e=>activityDate(e.createdAt))).size;
 const promotedRoots=new Set<string>();
 for(const e of window){
  const root=lookup.get(e.wordId)?.root;
  if(e.action==='known'&&e.before==='NEW'&&e.after==='PASSIVE'&&root&&knownRoots.has(root))promotedRoots.add(root);
 }
 const observedRate=promotedRoots.size/30,adequate=activeDays>=3&&promotedRoots.size>=20;
 const goals=[2000,3000,5000,8000,10000].map(goal=>{
  const remaining=Math.max(0,goal-knownRoots.size),shortfall=Math.max(0,remaining-availableRoots.size);
  return {goal,remaining,shortfall,days:remaining===0?0:adequate&&shortfall===0?Math.ceil(remaining/observedRate):null};
 });
 return {date:activityDate(now),budget,adaptive:priorDays>=3,priorDays,processed:handled.size,left,due,fresh,cooling,missing,reviewTarget,newTarget,unallocated:left-reviewTarget-newTarget,extraDue:due-reviewTarget,availableRoots:availableRoots.size,observed:{activeDays,roots:promotedRoots.size,rate:Math.round(observedRate*10)/10,adequate},goals};
}
