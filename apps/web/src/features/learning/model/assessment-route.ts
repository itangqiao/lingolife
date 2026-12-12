const levels=['A1','A2','B1','B2','C1','C2'] as const;
type Level=typeof levels[number];
type Strategy='full'|'skim'|'scan';
export type AssessmentRoute={assessment:'1';level:Level;strategy:Strategy};
export function readAssessmentRoute(query:Record<string,unknown>):AssessmentRoute|null{
 const level=query.level,strategy=query.strategy;
 if(query.assessment!=='1'||typeof level!=='string'||!levels.includes(level as Level)||!(strategy==='full'||strategy==='skim'||strategy==='scan'))return null;
 return {assessment:'1',level:level as Level,strategy};
}
export function stageAssessmentRoute(level:string,next:string,status:string):AssessmentRoute|null{
 if(!levels.includes(level as Level)||!['full','gist','reason','locate'].includes(next)||!['ready','focus','collect','practice'].includes(status))return null;
 const index=levels.indexOf(level as Level);
 return {assessment:'1',level:status==='ready'?levels[Math.min(index+1,levels.length-1)]:levels[index],strategy:status==='ready'?'full':next==='gist'?'skim':next==='locate'?'scan':'full'};
}
