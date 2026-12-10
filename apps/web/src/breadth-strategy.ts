export const TIME_CHOICES=[5,10,20,30] as const;
export type StrategyWord={id:string;mastery:string;meaning:string};
export type StrategyStatus={pace?:StrategyEvidence;asOf:string;recommended:{left:number;handledIds:string[]};states:{wordId:string;dueAt:string|null}[]};
export type StrategySample={id:string;createdAt:string;milliseconds:number;promoted:boolean};
export function strategyInventory(words:readonly StrategyWord[],status:StrategyStatus){
 const handled=new Set(status.recommended.handledIds),schedule=new Map(status.states.map(s=>[s.wordId,s.dueAt]));
 const now=Date.parse(status.asOf);
 const available={due:0,fresh:0,cooling:0,missing:0,handled:0};
 for(const w of new Map(words.map(w=>[w.id,w])).values()){
  if(w.mastery!=='NEW')continue;
  if(handled.has(w.id)){available.handled++;continue}
  if(!w.meaning.trim()){available.missing++;continue}
  const due=schedule.get(w.id);
  if(due&&Date.parse(due)>now)available.cooling++;
  else if(due)available.due++;
  else available.fresh++;
 }
 return available;
}
export function strategyEvidence(samples:readonly StrategySample[],now:number){
 const date=new Date(now+8*3600000).toISOString().slice(0,10);
 const start=Date.parse(date+'T00:00:00Z')-8*3600000-6*86400000;
 const rows=[...new Map(samples.map(s=>[s.id,s])).values()].filter(s=>{
  const at=Date.parse(s.createdAt);return at>=start&&at<=now&&Number.isFinite(s.milliseconds)&&s.milliseconds>=1000&&s.milliseconds<=3600000;
 });
 const ms=rows.reduce((n,s)=>n+s.milliseconds,0);
 const promoted=rows.filter(s=>s.promoted).length;
 // A modest buffer for variation; never infer retention from self-reported recognition.
 const adequate=rows.length>=10&&ms>=120000;
 return {samples:rows.length,minutes:Math.round(ms/6000)/10,promoted,recognition:rows.length?Math.round(promoted/rows.length*100):null,secondsPerAction:adequate?ms/rows.length/1000:null};
}
export type StrategyEvidence=ReturnType<typeof strategyEvidence>;
export function selectStrategyEvidence(server:StrategyEvidence|undefined,local:StrategyEvidence){
 return server?.secondsPerAction!=null?{...server,source:'server' as const}:local.secondsPerAction!==null?{...local,source:'local' as const}:{...(server??local),source:'pilot' as const};
}
export function recommendBatch(minutes:number,left:number,inventory:ReturnType<typeof strategyInventory>,evidence:ReturnType<typeof strategyEvidence>){
 const allowed=TIME_CHOICES.find(n=>n===minutes)??10;
 const budget=Math.max(0,Math.floor(left));
 const available=inventory.due+inventory.fresh;
 const seconds=evidence.secondsPerAction;
 const timeLimit=seconds!==null?Math.floor(allowed*60*.8/seconds):allowed===5?10:20;
 const target=Math.max(0,Math.min(100,budget,available,timeLimit));
 const due=Math.min(target,inventory.due),fresh=Math.min(target-due,inventory.fresh);
 return {minutes:allowed,target,due,fresh,remainingDue:inventory.due-due,estimatedMinutes:seconds!==null?Math.round(target*seconds/6)/10:null,reason:budget===0?'budget':available===0?'inventory':timeLimit===0?'time':seconds===null?'pilot':'measured'};
}
