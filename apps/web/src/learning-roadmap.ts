import {dailyVocabularyBatch,type DailyVocabularyBatch} from './learning-task.ts';
export type RoadmapPlan={left:number;reviewTarget:number;newTarget:number;due:number;fresh:number;cooling:number;missing:number;goals:{goal:number;remaining:number;shortfall:number;days:number|null}[]};
export type RoadmapBand={band:number;start:number;end:number;total:number;due:number;ready:number;missingMeaning:number;unrecorded:number};
export type RoadmapExam={key:string;label:string;fresh:number;total:number;unavailable:number};
type TransferWord={token:string;exposures:number;lookedUp:number;lastLookedUp:boolean;lastLevel:string;lastAt:string};
export type RoadmapReading={completed:number;skills:{focus:string;correct:number;total:number}[];transferWordReport?:{words:readonly TransferWord[]}};
function readingRecurrence(reading:RoadmapReading){
 return [...(reading.transferWordReport?.words??[])].filter(w=>w.lastLookedUp===true&&Number.isSafeInteger(w.lookedUp)&&w.lookedUp>=2&&Number.isSafeInteger(w.exposures)&&w.exposures>=w.lookedUp&&typeof w.token==='string'&&w.token.length<=100&&/^[a-z]+(?:[-'][a-z]+)*$/.test(w.token)&&['A1','A2','B1','B2','C1','C2'].includes(w.lastLevel)&&Number.isFinite(Date.parse(w.lastAt))).sort((a,b)=>b.lookedUp-a.lookedUp||Date.parse(b.lastAt)-Date.parse(a.lastAt)||b.exposures-a.exposures||a.token.localeCompare(b.token))[0];
}
export type RoadmapTask={id:string}&(DailyVocabularyBatch|{kind:'frequency'|'exam'|'fill'|'import'|'reading'|'pause';count?:number;query?:Record<string,string>;focus?:string;label?:string});
export function learningRoadmap(plan:RoadmapPlan,headwords:number,frequency:{snapshotId:string;bands:RoadmapBand[]}|undefined,exams:readonly RoadmapExam[]|null,reading:RoadmapReading|null){
 const goals=plan.goals.filter(g=>g.goal<=10000).sort((a,b)=>a.goal-b.goal);
 const next=goals.find(g=>g.remaining>0)??null;
 const final=goals.find(g=>g.goal===10000)??null;
 const tasks:RoadmapTask[]=[];
 const batch=dailyVocabularyBatch(plan);if(batch)tasks.push({id:'batch',...batch});
 const bands=[...(frequency?.bands??[])].filter(b=>b.total>0).sort((a,b)=>a.band-b.band);
 const band=bands.find(b=>b.due>0)??bands.find(b=>b.ready>0);
 if(plan.left>0&&band&&frequency)tasks.push({id:'frequency',kind:'frequency',count:band.due||band.ready,label:band.start+'–'+band.end,query:{snapshot:frequency.snapshotId,band:String(band.band)}});
 const exam=exams?.find(e=>e.key==='exam:both'&&e.fresh>0&&!e.unavailable)??[...(exams??[])].filter(e=>e.key!=='exam:both'&&e.fresh>0&&!e.unavailable).sort((a,b)=>b.fresh-a.fresh||a.key.localeCompare(b.key))[0];
 if(plan.left>0&&exam)tasks.push({id:'exam',kind:'exam',count:exam.fresh,label:exam.label,query:{source:exam.key,mastery:'NEW'}});
 if(plan.missing>0)tasks.push({id:'fill',kind:'fill',count:plan.missing,query:{mastery:'NEW',readiness:'missing'}});
 if(final&&final.shortfall>0)tasks.push({id:'import',kind:'import',count:final.shortfall});
 if(reading){
  const recurrence=readingRecurrence(reading);
  if(recurrence)tasks.push({id:'reading-recurrence',kind:'reading',count:recurrence.lookedUp,label:recurrence.token,query:{targets:recurrence.token,level:recurrence.lastLevel,unopened:'1'}});
  const weak=reading.skills.filter(s=>s.total>0&&s.correct>=0&&s.correct<s.total).sort((a,b)=>(b.total-b.correct)-(a.total-a.correct)||a.focus.localeCompare(b.focus))[0];
  if(weak||!recurrence)tasks.push({id:'reading',kind:'reading',...(weak?{focus:weak.focus,count:weak.total-weak.correct}:{})});
 }
 if(!tasks.length)tasks.push({id:'pause',kind:'pause'});
 // The daily budget is shared across review and fresh; other tasks are optional views, not additive quotas.
 return {headwords,next,final,primary:tasks[0],alternatives:tasks.slice(1),budgetComplete:plan.left===0};
}
