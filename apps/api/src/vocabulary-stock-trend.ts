export type StockSnapshot={date:string;capturedAt:Date;headwordEstimate:number};
const dayMs=86400000;
const dayNumber=(date:string)=>Date.parse(date+'T00:00:00Z')/dayMs;
export function vocabularyStockTrend(history:readonly StockSnapshot[],today:string,current:number,available:number,imports:readonly Date[],now:Date){
 const todayNumber=dayNumber(today);
 const periods=[30,90].map(days=>{
  const points=history.filter(p=>dayNumber(p.date)>todayNumber-days&&dayNumber(p.date)<=todayNumber&&p.capturedAt<=now).sort((a,b)=>a.date.localeCompare(b.date));
  const first=points[0],last=points[points.length-1],span=first&&last?dayNumber(last.date)-dayNumber(first.date):0;
  const delta=span>0?last.headwordEstimate-first.headwordEstimate:null;
  const stale=last?todayNumber-dayNumber(last.date)>3:true;
  const imported=!!first&&imports.some(at=>at>first.capturedAt&&at<=now);
  const rate=delta===null?null:delta/span;
  return {days,observations:points.length,from:first?.date??null,through:last?.date??null,span,delta,rate:rate===null?null:Math.round(rate*100)/100,stale,imported,adequate:points.length>=5&&span>=14&&!stale&&!imported};
 });
 const recent=periods[0],remaining=Math.max(0,10000-current),shortfall=Math.max(0,remaining-available);
 const reason=remaining===0?'reached':shortfall>0?'inventory':recent.imported?'import':!recent.adequate?'samples':recent.delta===null||recent.delta<=0?'nonpositive':'estimate';
 const days=reason==='reached'?0:reason==='estimate'?Math.ceil(remaining*recent.span/recent.delta!):null;
 return {current,periods,forecast:{goal:10000,remaining,shortfall,days,reason}};
}
