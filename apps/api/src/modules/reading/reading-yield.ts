import {readingWpm} from './assessment/reading-speed';
export type YieldSession={id:string;passageId:string;passageDigest:string;title:string;level:string;strategy:string;assessment?:boolean;startedAt:Date;finishedAt:Date|null;tokenCount:number;exactKnown:number;readingSeconds:number|null;correct:number|null;total:number|null;lookups:string[];scanMillis?:number[]};
export type YieldDecision={wordId:string;normalized:string;mastery:string;action:string;before:string;after:string;createdAt:Date};
const round=(n:number)=>Math.round(n*10)/10;
function valid(s:YieldSession){
 return s.finishedAt!==null&&s.finishedAt>=s.startedAt&&Number.isInteger(s.tokenCount)&&s.tokenCount>0&&Number.isInteger(s.exactKnown)&&s.exactKnown>=0&&s.exactKnown<=s.tokenCount&&Number.isInteger(s.readingSeconds)&&s.readingSeconds!>0&&Number.isInteger(s.correct)&&Number.isInteger(s.total)&&s.total!>0&&s.correct!>=0&&s.correct!<=s.total!;
}
export function readingYield(sessions:readonly YieldSession[],decisions:readonly YieldDecision[],tokensByPassage:ReadonlyMap<string,readonly string[]>){
 const groups=new Map<string,YieldSession[]>();
 for(const s of sessions){if(!valid(s))continue;const key=JSON.stringify([s.passageId,s.passageDigest,s.strategy,s.tokenCount,!!s.scanMillis?.length]);const rows=groups.get(key)??[];rows.push(s);groups.set(key,rows)}
 const results=[];
 for(const [key,rows] of groups){
  rows.sort((a,b)=>a.startedAt.getTime()-b.startedAt.getTime()||a.id.localeCompare(b.id));
  const first=rows[0],last=rows[rows.length-1];
  if(rows.length<2||last.startedAt<=first.finishedAt!)continue;
  const tokens=tokensByPassage.get(first.passageId);if(!tokens||tokens.length!==first.tokenCount)continue;
  const counts=new Map<string,number>();for(const t of tokens)counts.set(t,(counts.get(t)??0)+1);
  const studied=new Map<string,YieldDecision>();
  for(const d of decisions)if(d.action==='known'&&d.before==='NEW'&&d.after==='PASSIVE'&&d.createdAt>first.finishedAt!&&d.createdAt<last.startedAt){
   const old=studied.get(d.wordId);if(!old||d.createdAt>old.createdAt)studied.set(d.wordId,d);
  }
  const beforeLookup=new Set(first.lookups),afterLookup=new Set(last.lookups);
  const matched=[...new Set([...studied.values()].map(d=>d.normalized).filter(t=>counts.has(t)))];
  const retained=new Set([...studied.values()].filter(d=>['PASSIVE','LEARNING','ACTIVE'].includes(d.mastery)).map(d=>d.normalized));
  const words=matched.map(token=>({token,occurrences:counts.get(token)!,currentlyKnown:retained.has(token),lookupBefore:beforeLookup.has(token),lookupAfter:afterLookup.has(token)})).sort((a,b)=>b.occurrences-a.occurrences||a.token.localeCompare(b.token));
  const positions=words.reduce((n,w)=>n+w.occurrences,0);
  const stats=(s:YieldSession)=>({coverage:round(100*s.exactKnown/s.tokenCount),wpm:readingWpm(s),accuracy:round(100*s.correct!/s.total!),lookups:round(100*new Set(s.lookups).size/s.tokenCount)});
  const before=stats(first),after=stats(last);
  results.push({key,title:first.title,level:first.level,strategy:first.strategy,attempts:rows.length,tokens:first.tokenCount,firstAt:first.finishedAt!,lastAt:last.startedAt,before,after,delta:{coverage:round(100*(last.exactKnown-first.exactKnown)/first.tokenCount),wpm:before.wpm===null||after.wpm===null?null:round(60*first.tokenCount*(1/last.readingSeconds!-1/first.readingSeconds!)),accuracy:round(100*(last.correct!/last.total!-first.correct!/first.total!)),lookups:round(100*(afterLookup.size-beforeLookup.size)/first.tokenCount)},promoted:studied.size,matched:words.length,positions,positionShare:round(100*positions/first.tokenCount),currentlyKnown:words.filter(w=>w.currentlyKnown).length,lookupNoLongerObserved:words.filter(w=>w.lookupBefore&&!w.lookupAfter).length,words:words.slice(0,100)});
 }
 return results.sort((a,b)=>b.lastAt.getTime()-a.lastAt.getTime()||a.key.localeCompare(b.key));
}
