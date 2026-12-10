export type LearningTrendDay={date:string;processed:number;promoted:number;reviewed:number;correct:number};
const dayMs=86400000;
export function fillLearningTrend(endDate:string,days:number,rows:readonly LearningTrendDay[]):LearningTrendDay[]{
 const end=Date.parse(endDate+'T00:00:00Z');
 const byDay=new Map(rows.map(r=>[r.date,r]));
 return Array.from({length:days},(_,i)=>{
  const date=new Date(end-(days-i)*dayMs).toISOString().slice(0,10);
  return byDay.get(date)??{date,processed:0,promoted:0,reviewed:0,correct:0};
 });
}
export function summarizeLearningTrend(rows:readonly LearningTrendDay[]){
 const counts=rows.reduce((a,r)=>({processed:a.processed+r.processed,promoted:a.promoted+r.promoted,reviewed:a.reviewed+r.reviewed,correct:a.correct+r.correct,activeDays:a.activeDays+Number(r.processed>0||r.reviewed>0)}),{processed:0,promoted:0,reviewed:0,correct:0,activeDays:0});
 return {...counts,days:rows.length,recallRate:counts.reviewed?Math.round(counts.correct*1000/counts.reviewed)/10:null,promotionsPerActiveDay:counts.activeDays?Math.round(counts.promoted*10/counts.activeDays)/10:null};
}
