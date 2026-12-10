import type {YieldSession,YieldDecision} from './reading-yield';
import {readingWpm} from './reading-speed';
type Exposure={id:string;passageId:string;startedAt:Date};
const round=(n:number)=>Math.round(n*10)/10;
export function readingTransfer(sessions:readonly YieldSession[],firstStarts:readonly Exposure[],decisions:readonly YieldDecision[],tokensByPassage:ReadonlyMap<string,readonly string[]>,bodyKeys:ReadonlyMap<string,string>){
 const earliest=new Map<string,Exposure>();
 for(const s of firstStarts){
  const key=bodyKeys.get(s.passageId);if(!key)continue;
  const old=earliest.get(key);if(!old||s.startedAt<old.startedAt||s.startedAt.getTime()===old.startedAt.getTime()&&s.id<old.id)earliest.set(key,s);
 }
 const valid=sessions.filter(s=>s.finishedAt&&s.finishedAt>=s.startedAt&&s.tokenCount>0&&Number.isInteger(s.tokenCount)&&s.readingSeconds&&s.readingSeconds>0&&s.total&&s.total>0&&s.correct!==null&&s.correct>=0&&s.correct<=s.total&&s.exactKnown>=0&&s.exactKnown<=s.tokenCount);
 const byToken=new Map<string,YieldDecision[]>();
 for(const d of decisions)if(d.action==='known'&&d.before==='NEW'&&d.after==='PASSIVE'){const rows=byToken.get(d.normalized)??[];rows.push(d);byToken.set(d.normalized,rows)}
 const output=[];
 for(const s of valid){
  const body=bodyKeys.get(s.passageId);if(!body||earliest.get(body)?.id!==s.id)continue;
  const tokens=tokensByPassage.get(s.passageId);if(!tokens||tokens.length!==s.tokenCount)continue;
  const counts=new Map<string,number>();for(const t of tokens)counts.set(t,(counts.get(t)??0)+1);
  // A prior lookup in a different finished text, followed by a recorded promotion before this first start.
  const source=new Map<string,Set<string>>();
  for(const prior of valid){
   const priorBody=bodyKeys.get(prior.passageId);if(!priorBody||priorBody===body||prior.finishedAt!>=s.startedAt)continue;
   for(const token of new Set(prior.lookups)){
    if(!counts.has(token)||!byToken.get(token)?.some(d=>d.createdAt>prior.finishedAt!&&d.createdAt<s.startedAt))continue;
    const texts=source.get(token)??new Set<string>();texts.add(priorBody);source.set(token,texts);
   }
  }
  const lookup=new Set(s.lookups);
  const words=[...source].map(([token,texts])=>({token,sourceTexts:texts.size,positions:counts.get(token)!,lookedUp:lookup.has(token)})).sort((a,b)=>b.sourceTexts-a.sourceTexts||b.positions-a.positions||a.token.localeCompare(b.token));
  const positions=words.reduce((n,w)=>n+w.positions,0);
  output.push({id:s.id,title:s.title,level:s.level,strategy:s.strategy,startedAt:s.startedAt,tokens:s.tokenCount,coverage:round(100*s.exactKnown/s.tokenCount),accuracy:round(100*s.correct!/s.total!),wpm:readingWpm(s),lookupPer100:round(100*lookup.size/s.tokenCount),matched:words.length,positions,positionShare:round(100*positions/s.tokenCount),lookedUp:words.filter(w=>w.lookedUp).length,notLookedUp:words.filter(w=>!w.lookedUp).length,words:words.slice(0,50)});
 }
 return output.sort((a,b)=>b.startedAt.getTime()-a.startedAt.getTime()||a.id.localeCompare(b.id));
}
