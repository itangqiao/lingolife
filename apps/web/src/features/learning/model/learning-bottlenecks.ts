export type LearningDay={date:string;processed:number;promoted:number;reviewed:number;correct:number};
type Coverage={events:number;timed:number};
export type Bottleneck={kind:'activity'|'recall'|'accumulation'|'timing'|'insufficient'|'steady';title:string;detail:string};
function totals(rows:readonly LearningDay[]){return rows.reduce((a,r)=>({active:a.active+Number(r.processed>0||r.reviewed>0),promoted:a.promoted+r.promoted,reviewed:a.reviewed+r.reviewed,correct:a.correct+r.correct}),{active:0,promoted:0,reviewed:0,correct:0})}
export function learningBottlenecks(rows:readonly LearningDay[],timing?:{breadth:Coverage;review:Coverage}):Bottleneck[]{
 if(rows.length<14)return [{kind:'insufficient',title:'观察范围不足',detail:'需要最近14个完整学习日的记录。'}];
 const current=totals(rows.slice(-7)),previous=totals(rows.slice(-14,-7));
 const result:Bottleneck[]=[];
 if(current.active<3)result.push({kind:'activity',title:'学习连续性优先',detail:`近7天有 ${current.active} 个词汇学习日，先安排每天可完成的小批速览。`});
 if(current.reviewed>=20&&current.correct/current.reviewed<.6)result.push({kind:'recall',title:'回忆表现偏低',detail:`近7天首次自评成功 ${current.correct}/${current.reviewed} 词次，优先完成已有补强任务，保留新词积累时间。`});
 if(current.active>=3&&previous.active>=3&&previous.promoted>=20&&current.promoted/current.active<.7*previous.promoted/previous.active){
  const change=Math.round((1-(current.promoted/current.active)/(previous.promoted/previous.active))*100);
  result.push({kind:'accumulation',title:'认识确认速度下降',detail:`每活跃日认识确认较前7天下降约 ${change}%，检查可学词源、学习投入和词条难度。`});
 }
 if(timing){const events=timing.breadth.events+timing.review.events,timed=timing.breadth.timed+timing.review.timed;
  if(events>=20&&timed/events<.5)result.push({kind:'timing',title:'计时覆盖偏低',detail:`近7天 ${timed}/${events} 次操作有计时，可先同步本机计时，再比较单位时间效率。`});
 }
 if(!result.length){if(current.reviewed<20||previous.active<3||previous.promoted<20)result.push({kind:'insufficient',title:'继续积累观察样本',detail:'近期复习或前一周认识确认样本较少，暂维持现有学习计划。'});else result.push({kind:'steady',title:'维持当前学习节奏',detail:'近期记录未触发当前提示规则，继续积累新词并按期复习。'});}
 return result;
}
