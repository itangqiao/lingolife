export type EncounterEvidence={id:string;documentId:string;wordId:string;text:string;kind:'reading_lookup'|'reading_understood';createdAt:string;baselineMastery:string|null;baselineHasMeaning:boolean|null;currentMastery:string;currentHasMeaning:boolean};
export type ArticleEvidence={documentId:string;assetId:string;title:string;level:string;attempts:number;targetCount:number};
const recognized=(mastery:string)=>['PASSIVE','LEARNING','ACTIVE'].includes(mastery);
function earliest(rows:readonly EncounterEvidence[]){
 const first=new Map<string,EncounterEvidence>();
 for(const row of rows){if(row.kind!=='reading_lookup')continue;const prior=first.get(row.wordId);if(!prior||row.createdAt<prior.createdAt||row.createdAt===prior.createdAt&&row.id<prior.id)first.set(row.wordId,row)}
 return [...first.values()];
}
function measures(rows:readonly EncounterEvidence[]){
 const first=earliest(rows),understood=new Set(rows.filter(r=>r.kind==='reading_understood').map(r=>r.wordId));
 const baselineNew=first.filter(r=>r.baselineMastery==='NEW');
 const missingMeaning=first.filter(r=>r.baselineHasMeaning===false);
 const transitioned=baselineNew.filter(r=>recognized(r.currentMastery)&&r.currentHasMeaning);
 return {lookedUp:first.length,selfUnderstood:understood.size,baselineNew:baselineNew.length,baselineMissingMeaning:missingMeaning.length,baselineUnknown:first.filter(r=>r.baselineMastery===null||r.baselineHasMeaning===null).length,recognizedNow:transitioned.length,meaningFilledNow:missingMeaning.filter(r=>r.currentHasMeaning).length,examples:transitioned.slice(0,10).map(r=>({wordId:r.wordId,text:r.text,from:r.baselineMastery,to:r.currentMastery,firstLookup:r.createdAt}))};
}
export function summarizeReadingContribution(articles:readonly ArticleEvidence[],events:readonly EncounterEvidence[]){
 const valid=new Set(articles.map(a=>a.documentId)),filtered=events.filter(e=>valid.has(e.documentId));
 const groups=new Map<string,EncounterEvidence[]>();for(const row of filtered){const group=groups.get(row.documentId)||[];group.push(row);groups.set(row.documentId,group)}
 const summary=measures(filtered);
 return {summary,articles:articles.map(a=>({...a,...measures(groups.get(a.documentId)||[])}))};
}
export type ContributionReport=ReturnType<typeof summarizeReadingContribution>;
