export type StageAssessment={id:string;level:string;strategy:string;startedAt:string;correct:number;total:number;exactCoverage:number;wpm:number|null;skills:readonly {key:string;correct:number;total:number}[]};
export type StageScan={id:string;level:string;correct:number;total:number;millis:number};
type Score={correct:number;total:number};
const valid=(s:Score)=>Number.isSafeInteger(s.correct)&&Number.isSafeInteger(s.total)&&s.total>0&&s.correct>=0&&s.correct<=s.total;
const round=(n:number)=>Math.round(n*10)/10;
export function readingStage(assessments:readonly StageAssessment[],scans:readonly StageScan[],level:string){
 const sorted=[...assessments].filter(a=>a.level===level&&Number.isFinite(Date.parse(a.startedAt))&&valid(a)).sort((a,b)=>Date.parse(b.startedAt)-Date.parse(a.startedAt)||a.id.localeCompare(b.id));
 const seen=new Set<string>(),rows=sorted.filter(a=>{if(seen.has(a.id))return false;seen.add(a.id);return true});
 const scanById=new Map(scans.filter(s=>s.level===level&&valid(s)&&Number.isFinite(s.millis)&&s.millis>0).map(s=>[s.id,s]));
 const full=rows.filter(a=>a.strategy==='full').slice(0,5);
 const group=(strategy:string,key:string)=>rows.filter(a=>a.strategy===strategy).flatMap(a=>{const s=a.skills.find(s=>s.key===key);return s&&valid(s)?[s]:[]}).slice(0,5);
 const timed=rows.filter(a=>a.strategy==='scan').flatMap(a=>{const s=scanById.get(a.id);return s?[s]:[]}).slice(0,5);
 const scores=(key:string,sample:readonly Score[],required:number)=>{
  const correct=sample.reduce((n,s)=>n+s.correct,0),total=sample.reduce((n,s)=>n+s.total,0),enough=sample.length>=3&&total>=required;
  const status:'collect'|'ready'|'focus'|'practice'=!enough?'collect':correct/total>=0.8?'ready':correct/total<0.5?'focus':'practice';
  return {key,samples:sample.length,correct,total,required,accuracy:total?round(100*correct/total):null,status};
 };
 const dimensions=[scores('full',full,10),scores('gist',group('skim','gist'),5),scores('reason',group('full','reason'),5),scores('locate',timed,5)];
 const speeds=full.flatMap(a=>a.wpm!==null&&Number.isFinite(a.wpm)&&a.wpm>0?[a.wpm]:[]).sort((a,b)=>a-b);
 const middle=Math.floor(speeds.length/2),median=speeds.length?round(speeds.length%2?speeds[middle]:(speeds[middle-1]+speeds[middle])/2):null;
 const coverage=full.filter(a=>Number.isFinite(a.exactCoverage)&&a.exactCoverage>=0&&a.exactCoverage<=100);
 const timing=timed.reduce((n,s)=>n+s.millis,0),questions=timed.reduce((n,s)=>n+s.total,0);
 const priority={focus:0,collect:1,practice:2,ready:3};
 const next=[...dimensions].sort((a,b)=>priority[a.status]-priority[b.status])[0];
 return {dimensions,next:next.key,nextStatus:next.status,medianWpm:median,speedSamples:speeds.length,meanCoverage:coverage.length?round(coverage.reduce((n,a)=>n+a.exactCoverage,0)/coverage.length):null,coverageSamples:coverage.length,locationSeconds:questions?round(timing/questions/1000):null,locationQuestions:questions};
}
