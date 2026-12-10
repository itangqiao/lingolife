type Timing={events:number;timed:number;coverage:number|null;activeMinutes:number|null;successesPerHour:number|null};
export type WindowSummary={start:string;end:string;activeDays:number;processed:number;promoted:number;reviewed:number;recallRate:number|null;timing:{breadth:Timing;review:Timing}};
export type FrozenSnapshot={version:1;baseline:WindowSummary;followup:WindowSummary};
export type BenefitMetric={label:string;delta:number|null;unit:string;direction:'up'|'down'|'stable'|'unknown'};
const finite=(n:number|null):n is number=>n!==null&&Number.isFinite(n);
function metric(label:string,before:number|null,after:number|null,eligible:boolean,relative:boolean,threshold:number,minAbsolute=0):BenefitMetric{
 const unit=relative?'%':'个百分点';
 if(!eligible||!finite(before)||!finite(after)||(relative&&before<=0))return {label,delta:null,unit,direction:'unknown'};
 const raw=relative?(after-before)/before*100:after-before;
 const significant=Math.abs(raw)>=threshold&&Math.abs(after-before)>=minAbsolute;
 return {label,delta:Math.round(raw*10)/10,unit,direction:significant?(raw>0?'up':'down'):'stable'};
}
function timedEnough(a:Timing,b:Timing){
 return [a,b].every(t=>t.timed>=10&&finite(t.activeMinutes)&&t.activeMinutes>=2&&finite(t.coverage)&&t.coverage>=70)
 &&Math.abs(a.coverage!-b.coverage!)<=20;
}
export function assessStrategy(snapshot:FrozenSnapshot,overlaps=0){
 const {baseline:a,followup:b}=snapshot;
 const activity=a.activeDays>=3&&b.activeDays>=3;
 const metrics=[
  metric('认识确认词次',a.promoted,b.promoted,activity&&a.processed>=20&&b.processed>=20,true,20,5),
  metric('首次回忆成功率',a.recallRate,b.recallRate,a.reviewed>=20&&b.reviewed>=20,false,5),
  metric('速览每小时认识确认',a.timing.breadth.successesPerHour,b.timing.breadth.successesPerHour,timedEnough(a.timing.breadth,b.timing.breadth),true,15),
  metric('复习每小时自评成功',a.timing.review.successesPerHour,b.timing.review.successesPerHour,timedEnough(a.timing.review,b.timing.review),true,15)
 ];
 const up=metrics.some(m=>m.direction==='up'),down=metrics.some(m=>m.direction==='down'),unknown=metrics.some(m=>m.direction==='unknown');
 const status=overlaps>0?'overlap':down?(up?'tradeoff':'caution'):unknown?'insufficient':up?'retest':'stable';
 return {status,metrics} as const;
}
export function overlappingMarkers(selected:{id:string;date:string},items:readonly {id:string;date:string}[]){
 const at=Date.parse(selected.date+'T00:00:00Z');
 return items.filter(x=>x.id!==selected.id&&Math.abs(Date.parse(x.date+'T00:00:00Z')-at)<=14*86400000).length;
}

export const evidenceKinds=['retest','tradeoff','caution','stable','insufficient','overlap','unchecked','pending','unsupported'] as const;
export type EvidenceKind=typeof evidenceKinds[number];
export type EvidenceEntry={id:string;frozenAt?:string|null;snapshot?:FrozenSnapshot|null};
export function strategyEvidenceKind(entry:EvidenceEntry,counts:Readonly<Record<string,number>>):EvidenceKind{
 if(!entry.frozenAt)return 'pending';
 if(entry.snapshot?.version!==1)return 'unsupported';
 const overlaps=Object.hasOwn(counts,entry.id)?counts[entry.id]:undefined;
 if(overlaps===undefined||!Number.isSafeInteger(overlaps)||overlaps<0)return 'unchecked';
 return assessStrategy(entry.snapshot,overlaps).status;
}
export function indexStrategyEvidence<T extends EvidenceEntry>(items:readonly T[],counts:Readonly<Record<string,number>>){
 const groups=Object.fromEntries(evidenceKinds.map(kind=>[kind,[] as T[]])) as Record<EvidenceKind,T[]>;
 for(const item of items)groups[strategyEvidenceKind(item,counts)].push(item);
 return groups;
}

export type RepeatedEvidenceEntry=EvidenceEntry&{label:string;date:string};
export function repeatedStrategyEvidence(selected:RepeatedEvidenceEntry,items:readonly RepeatedEvidenceEntry[],counts:Readonly<Record<string,number>>){
 const matches=[...new Map(items.filter(item=>item.label.trim()===selected.label.trim()).map(item=>[item.id,item])).values()];
 const excluded={pending:0,unsupported:0,unchecked:0,overlap:0,insufficient:0};
 const evaluated:ReturnType<typeof assessStrategy>[]=[];
 for(const item of matches){
  const kind=strategyEvidenceKind(item,counts);
  if(kind==='pending'||kind==='unsupported'||kind==='unchecked'||kind==='overlap'||kind==='insufficient'){
   excluded[kind]++;continue;
  }
  // Also check loaded dates, guarding against overlap counts fetched on older pages.
  if(overlappingMarkers(item,items)>0){excluded.overlap++;continue}
  const assessment=assessStrategy(item.snapshot!);
  if(assessment.metrics.some(m=>m.direction==='unknown')){excluded.insufficient++;continue}
  evaluated.push(assessment);
 }
 const metrics=(evaluated[0]?.metrics??[]).map((m,i)=>({label:m.label,
  up:evaluated.filter(r=>r.metrics[i].direction==='up').length,
  down:evaluated.filter(r=>r.metrics[i].direction==='down').length,
  stable:evaluated.filter(r=>r.metrics[i].direction==='stable').length}));
 const adverse=metrics.some(m=>m.down>0),improved=metrics.some(m=>m.up>0);
 const repeated=metrics.some(m=>m.up>=2);
 const status=evaluated.length<2?'insufficient':adverse?(improved?'mixed':'decline'):repeated?'repeated':improved?'single':'stable';
 return {matched:matches.length,comparable:evaluated.length,excluded,metrics,status} as const;
}

export function strategyRetestAdvice(selected:RepeatedEvidenceEntry,items:readonly RepeatedEvidenceEntry[],counts:Readonly<Record<string,number>>,total:number,today:string,earliest:string){
 const report=repeatedStrategyEvidence(selected,items,counts);
 const complete=report.matched===total&&total>0;
 const reason: 'partial'|'pending'|'excluded'|'candidate'|'observe'=!complete?'partial':report.excluded.pending>0?'pending':report.comparable!==report.matched?'excluded':report.status==='repeated'?'candidate':'observe';
 return {report,reason,ready:reason==='candidate'&&earliest===today,earliest};
}
