import {queueStatus,type Queue,type QueueEvidence} from './reading-queue.ts';
export type VocabularyProgress={total:number;checked:number;sessions:number;linked:number;promoted:number;recalled:number;expressed:number;items:{id:string;text:string;lookupAt:string;promotionAt:string;recallAt:string|null;outputAt:string|null}[]};
export type ReviewInput={queue:Queue;evidence:readonly QueueEvidence[];asOf:string;vocabulary?:VocabularyProgress|null;archivedAt?:string|null;retentionAvailable?:boolean};
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
const count=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const pct=(n:number,d:number)=>d>0?Math.round(n*1000/d)/10:null;
export function reviewReadingPlan(input:ReviewInput){
 const {queue,evidence,asOf}=input;
 // The archive cutoff is authoritative; only one completion per task is selected.
 const rows=queueStatus(queue,evidence.filter(e=>e.at<=asOf));
 let plannedTokens=0,plannedAdded=0,recorded=0,self=0,recordedPlannedTokens=0,selfPlannedTokens=0,recordedAdded=0,selfAdded=0;
 let actualTokens=0,tokenSamples=0,labSeconds=0,labTimed=0,studioSeconds=0,studioTimed=0,fullTokens=0,fullSeconds=0,fullSamples=0;
 let correct=0,questions=0,graded=0,lookupForms=0,captureForms=0,labLexicalSamples=0,studioClicks=0,studioLookupSamples=0;
 for(const x of rows){
  plannedTokens+=x.row.tokens;plannedAdded+=x.row.added;
  if(x.status==='self'&&x.row.selfReportedAt&&x.row.selfReportedAt<=asOf){self++;selfPlannedTokens+=x.row.tokens;selfAdded+=x.row.added;continue}
  if(x.status!=='recorded'||!x.record)continue;
  const e=x.record;recorded++;recordedPlannedTokens+=x.row.tokens;recordedAdded+=x.row.added;
  if(positive(e.tokens)){actualTokens+=e.tokens;tokenSamples++}
  if(positive(e.seconds)){
   if(e.source==='lab'){labSeconds+=e.seconds;labTimed++}
   if(e.source==='studio'){studioSeconds+=e.seconds;studioTimed++}
   if(e.source==='lab'&&e.strategy==='full'&&positive(e.tokens)){fullTokens+=e.tokens;fullSeconds+=e.seconds;fullSamples++}
  }
  if(positive(e.total)&&count(e.correct)&&e.correct<=e.total){questions+=e.total;correct+=e.correct;graded++}
  if(e.source==='lab'&&count(e.lookupForms)&&count(e.captureForms)){lookupForms+=e.lookupForms;captureForms+=e.captureForms;labLexicalSamples++}
  if(e.source==='studio'&&count(e.lookupClicks)){studioClicks+=e.lookupClicks;studioLookupSamples++}
 }
 const timed=labTimed+studioTimed,observedSeconds=labSeconds+studioSeconds,budgetSeconds=queue.minutes===null?null:queue.minutes*60;
 return {planned:rows.length,recorded,self,pending:rows.length-recorded-self,completion:pct(recorded+self,rows.length),recordedRate:pct(recorded,rows.length),budgetTokens:queue.budget,plannedTokens,plannedAdded,recordedPlannedTokens,selfPlannedTokens,recordedAdded,selfAdded,actualTokens:tokenSamples?actualTokens:null,tokenSamples,timed,labSeconds,labTimed,studioSeconds,studioTimed,observedSeconds:timed?observedSeconds:null,budgetSeconds,exceedsBudget:budgetSeconds!==null&&timed>0&&observedSeconds>budgetSeconds,fullWpm:fullSeconds?Math.round(600*fullTokens/fullSeconds)/10:null,fullTokens,fullSeconds,fullSamples,correct,questions,graded,accuracy:pct(correct,questions),lookupForms,captureForms,labLexicalSamples,studioClicks,studioLookupSamples};
}
export function reviewHistoryPage(inputs:readonly ReviewInput[]){
 const seen=new Set<string>();const rows=inputs.filter(x=>{if(seen.has(x.queue.id))return false;seen.add(x.queue.id);return true}).map(reviewReadingPlan);
 const sum=(key:'planned'|'recorded'|'self'|'correct'|'questions'|'graded'|'fullTokens'|'fullSeconds'|'fullSamples')=>rows.reduce((n,r)=>n+r[key],0);
 const planned=sum('planned'),recorded=sum('recorded'),self=sum('self'),correct=sum('correct'),questions=sum('questions'),fullSeconds=sum('fullSeconds');
 return {plans:rows.length,planned,recorded,self,completion:pct(recorded+self,planned),recordedRate:pct(recorded,planned),correct,questions,graded:sum('graded'),accuracy:pct(correct,questions),fullSamples:sum('fullSamples'),fullWpm:fullSeconds?Math.round(600*sum('fullTokens')/fullSeconds)/10:null};
}
