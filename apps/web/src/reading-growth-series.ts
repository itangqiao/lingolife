export type AssessmentSample={id:string;level:string;strategy:string;startedAt:string;headwordsAtStart:number|null;vocabularyMethod:string|null;exactCoverage:number;wpm:number|null;correct:number;total:number};
export type ScanSample={id:string;level:string;meanSeconds:number;correct:number;total:number};
export type Cohort='full'|'skim'|'scan-timed'|'scan-legacy';
export type Metric='headwords'|'coverage'|'accuracy'|'wpm'|'scanSeconds'|'scanAccuracy';
const nonnegative=(n:unknown):n is number=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const percentage=(n:unknown):n is number=>nonnegative(n)&&n<=100;
const accuracy=(correct:number,total:number)=>Number.isSafeInteger(correct)&&Number.isSafeInteger(total)&&total>0&&correct>=0&&correct<=total?Math.round(1000*correct/total)/10:null;
export function readingTimeline(assessments:readonly AssessmentSample[],scans:readonly ScanSample[],level:string,cohort:Cohort){
 const byId=new Map(scans.map(s=>[s.id,s]));const used=new Set<string>();
 return assessments.flatMap(a=>{
  if(a.level!==level||used.has(a.id)||!Number.isFinite(Date.parse(a.startedAt)))return [];
  const scan=byId.get(a.id),timed=!!scan&&scan.level===a.level&&nonnegative(scan.meanSeconds)&&accuracy(scan.correct,scan.total)!==null;
  const kind=a.strategy==='scan'?(timed?'scan-timed':'scan-legacy'):a.strategy;
  if(kind!==cohort)return [];
  used.add(a.id);
  const values:Record<Metric,number|null>={headwords:a.vocabularyMethod==='lexical-v1'&&nonnegative(a.headwordsAtStart)&&Number.isSafeInteger(a.headwordsAtStart)?a.headwordsAtStart:null,coverage:percentage(a.exactCoverage)?a.exactCoverage:null,accuracy:accuracy(a.correct,a.total),wpm:kind==='full'||kind==='skim'?nonnegative(a.wpm)&&a.wpm>0?a.wpm:null:null,scanSeconds:kind==='scan-timed'&&scan?scan.meanSeconds:null,scanAccuracy:kind==='scan-timed'&&scan?accuracy(scan.correct,scan.total):null};
  return [{id:a.id,at:Date.parse(a.startedAt),values}];
 }).sort((a,b)=>a.at-b.at||a.id.localeCompare(b.id));
}
export type TimelinePoint=ReturnType<typeof readingTimeline>[number];
export function metricGeometry(rows:readonly TimelinePoint[],metric:Metric){
 const values=rows.flatMap(r=>r.values[metric]===null?[]:[r.values[metric]!]);
 const percent=['coverage','accuracy','scanAccuracy'].includes(metric);
 const max=percent?100:Math.max(1,...values);
 const start=rows[0]?.at??0,end=rows.at(-1)?.at??start;
 const dots:{id:string;x:number;y:number;value:number;at:number}[]=[],segments:string[][]=[];
 let segment:string[]=[];
 for(const r of rows){const value=r.values[metric];if(value===null){if(segment.length)segments.push(segment);segment=[];continue}
  const x=start===end?172:38+(r.at-start)/(end-start)*268,y=108-value/max*94;
  dots.push({id:r.id,x,y,value,at:r.at});segment.push(x+','+y);
 }
 if(segment.length)segments.push(segment);
 const first=values[0],last=values.at(-1);
 return {max,dots,segments:segments.filter(s=>s.length>1).map(s=>s.join(' ')),first:first??null,last:last??null,delta:values.length>=2?Math.round((last!-first)*10)/10:null};
}
