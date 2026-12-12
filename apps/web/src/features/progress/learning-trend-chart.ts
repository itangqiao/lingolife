type Day={date:string;promoted:number};
export function trendBars(rows:readonly Day[],groupDays=1){
 const bars:{start:string;end:string;days:number;promoted:number}[]=[];
 if(!rows.length)return bars;
 const size=Math.max(1,Math.floor(groupDays));
 // Anchor blocks at the last observed date; the oldest block may be partial.
 let index=0;
 while(index<rows.length){
  const length=index===0?(rows.length%size||size):size;
  const group=rows.slice(index,index+length);
  bars.push({start:group[0].date,end:group[group.length-1].date,days:group.length,promoted:group.reduce((n,r)=>n+r.promoted,0)});
  index+=length;
 }
 return bars;
}
