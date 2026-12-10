export type DailyVocabularyBatch={kind:'batch';count:number;due:number;fresh:number};
type Budget={left:number;reviewTarget:number;newTarget:number};
const count=(n:number)=>Number.isFinite(n)?Math.max(0,Math.floor(n)):0;
// These two categories share a single daily budget and the same start action.
export function dailyVocabularyBatch(plan:Budget):DailyVocabularyBatch|null{
 const left=count(plan.left),due=Math.min(left,count(plan.reviewTarget)),fresh=Math.min(left-due,count(plan.newTarget));
 return due+fresh?{kind:'batch',count:due+fresh,due,fresh}:null;
}
export function learningTaskLocation(task:{kind:string;query?:Record<string,string>}){
 switch(task.kind){
  case 'batch':return {name:'sprint',query:{minutes:'10'},hash:'#breadth-time'};
  case 'cadence':return {name:'sprint',query:{minutes:'5'},hash:'#breadth-time'};
  case 'reinforcement':return {name:'sprint',hash:'#breadth-reinforcement'};
  case 'frequency':return {name:'sprint',query:task.query};
  case 'exam':return {name:'words',query:task.query};
  case 'fill':return {name:'words',query:{mastery:'NEW',readiness:'missing'}};
  case 'import':return {name:'banks',hash:'#bank-management'};
  case 'reading':return task.query?.targets?{name:'reading-lab',query:task.query}:{name:'reading'};
  case 'done':return {name:'growth',hash:'#learning-roadmap'};
  default:return null;
 }
}
