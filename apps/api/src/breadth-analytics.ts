export type ActivityEvent={wordId:string;action:string;before:string;after:string;createdAt:Date};
const day=86400000;
export function activityDate(now:Date){return new Date(now.getTime()+8*3600000).toISOString().slice(0,10)}
export function paceSummary(events:ActivityEvent[],now:Date,days:number){
 const date=activityDate(now),start=Date.parse(date+'T00:00:00Z')-8*3600000-(days-1)*day;
 const rows=events.filter(e=>e.createdAt.getTime()>=start&&e.createdAt<=now);
 const activeDays=new Set(rows.map(e=>activityDate(e.createdAt))).size;
 const words=new Set(rows.map(e=>e.wordId));
 const gains=rows.filter(e=>e.action==='known'&&e.before==='NEW'&&e.after==='PASSIVE');
 const uniquePromoted=new Set(gains.map(e=>e.wordId));
 const dailyWords=new Set(rows.map(e=>activityDate(e.createdAt)+':'+e.wordId)).size;
 return {days,activeDays,actions:rows.length,uniqueWords:words.size,uniquePromoted:uniquePromoted.size,promotionEvents:gains.length,dailyWords,perCalendarDay:Math.round(dailyWords/days*10)/10,perActiveDay:activeDays?Math.round(dailyWords/activeDays*10)/10:null};
}
type CoverageSession={id:string;passageId:string;passageDigest:string;title:string;level:string;startedAt:Date;tokenCount:number;exactKnown:number;mappedKnown:number};
export function coverageSeries(sessions:CoverageSession[]){
 const groups=new Map<string,CoverageSession[]>();
 for(const s of sessions){
  if(!Number.isInteger(s.tokenCount)||s.tokenCount<=0||!Number.isInteger(s.exactKnown)||!Number.isInteger(s.mappedKnown)||s.exactKnown<0||s.mappedKnown<0||s.exactKnown+s.mappedKnown>s.tokenCount)continue;
  const key=JSON.stringify([s.passageId,s.passageDigest,s.tokenCount]);const list=groups.get(key)??[];list.push(s);groups.set(key,list);
 }
 return [...groups.entries()].map(([key,rows])=>{
  rows.sort((a,b)=>a.startedAt.getTime()-b.startedAt.getTime()||a.id.localeCompare(b.id));
  const first=rows[0],points=rows.map(s=>({id:s.id,date:activityDate(s.startedAt),startedAt:s.startedAt,exact:Math.round(s.exactKnown/s.tokenCount*1000)/10,withForms:Math.round((s.exactKnown+s.mappedKnown)/s.tokenCount*1000)/10}));
  const last=points[points.length-1];
  return {key,title:first.title,level:first.level,tokens:first.tokenCount,points,delta:points.length>1?Math.round((last.exact-points[0].exact)*10)/10:null};
 }).sort((a,b)=>b.points[b.points.length-1].startedAt.getTime()-a.points[a.points.length-1].startedAt.getTime()||a.key.localeCompare(b.key));
}
