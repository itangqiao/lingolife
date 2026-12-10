const dayMs=86400000;
function dayMillis(value:string){
 const at=Date.parse(value+'T00:00:00Z');
 return Number.isFinite(at)&&new Date(at).toISOString().slice(0,10)===value?at:NaN;
}
export function latestStrategyDay(trendAsOf:string,archiveToday?:string){
 const trendDay=new Date(Date.parse(trendAsOf)+8*3600000).toISOString().slice(0,10);
 return archiveToday&&Number.isFinite(dayMillis(archiveToday))&&archiveToday>trendDay?archiveToday:trendDay;
}
export function strategyWindowComplete(adjusted:string,today:string){
 return dayMillis(today)-dayMillis(adjusted)>=8*dayMs;
}
