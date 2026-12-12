export type ProductionTask={id:string;planId:string;status:string;attempts:number;completedAt:string|null;validCandidate:boolean;coveredTerms:string[]};
export type ProductionPublication={assetId:string;documentId:string;createdAt:string;firstAttempt:{createdAt:string;correct:number;total:number}|null};
export type ProductionPlan={id:string;title:string;provider:string;createdAt:string};
export const productionTerm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").trim().replace(/\s+/gu,' ');
const ratio=(a:number,b:number)=>b?Math.round(a/b*1000)/10:null;
const perAttempt=(a:number,b:number)=>b?Math.round(a/b*100)/100:null;
function summarize(tasks:readonly ProductionTask[],publications:readonly ProductionPublication[],firstTerms:ReadonlyMap<string,Set<string>>){
 const succeeded=tasks.filter(t=>t.status==='succeeded'),valid=succeeded.filter(t=>t.validCandidate);
 const assets=new Set(succeeded.map(t=>'batch-asset:'+t.id));
 const pubs=publications.filter(p=>assets.has(p.assetId));
 const published=new Set(pubs.map(p=>p.assetId));
 const first=new Map<string,NonNullable<ProductionPublication['firstAttempt']>&{documentId:string}>();
 for(const p of pubs){const a=p.firstAttempt;if(!a)continue;const old=first.get(p.assetId);if(!old||a.createdAt<old.createdAt||a.createdAt===old.createdAt&&p.documentId<old.documentId)first.set(p.assetId,{...a,documentId:p.documentId})}
 const grades=[...first.values()].filter(a=>a.total>0&&a.correct>=0&&a.correct<=a.total);
 const attempts=tasks.reduce((n,t)=>n+Math.max(0,t.attempts),0),correct=grades.reduce((n,a)=>n+a.correct,0),total=grades.reduce((n,a)=>n+a.total,0);
 const covered=new Set(valid.flatMap(t=>t.coveredTerms.map(productionTerm).filter(Boolean)));
 const firstCovered=new Set(valid.flatMap(t=>[...(firstTerms.get(t.id)||[])]));
 return {tasks:tasks.length,attemptedTasks:tasks.filter(t=>t.attempts>0).length,attempts,succeeded:succeeded.length,validCandidates:valid.length,failed:tasks.filter(t=>t.status==='failed').length,running:tasks.filter(t=>t.status==='running').length,pending:tasks.filter(t=>t.status==='pending').length,publishedAssets:published.size,publicationVersions:pubs.length,answeredAssets:grades.length,accuracy:ratio(correct,total),correct,total,coveredTerms:covered.size,firstCoveredTerms:firstCovered.size,validPerAttempt:perAttempt(valid.length,attempts),publishedPerAttempt:perAttempt(published.size,attempts),firstTermsPerAttempt:perAttempt(firstCovered.size,attempts)};
}
export function summarizeProduction(plans:readonly ProductionPlan[],tasks:readonly ProductionTask[],publications:readonly ProductionPublication[]){
 const planIds=new Set(plans.map(p=>p.id)),included=tasks.filter(t=>planIds.has(t.planId));
 const ordered=included.filter(t=>t.status==='succeeded'&&t.validCandidate&&t.completedAt).sort((a,b)=>a.completedAt!.localeCompare(b.completedAt!)||a.id.localeCompare(b.id));
 const seen=new Set<string>(),firstTerms=new Map<string,Set<string>>();
 for(const task of ordered){const fresh=new Set<string>();for(const raw of task.coveredTerms){const term=productionTerm(raw);if(term&&!seen.has(term)){seen.add(term);fresh.add(term)}}firstTerms.set(task.id,fresh)}
 return {summary:summarize(included,publications,firstTerms),plans:plans.map(p=>({...p,...summarize(included.filter(t=>t.planId===p.id),publications,firstTerms)}))};
}
export type ProductionReport=ReturnType<typeof summarizeProduction>;
