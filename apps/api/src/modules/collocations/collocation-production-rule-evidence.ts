import { matchTransferRules,transferRules } from './collocation-error-transfer-content';
type Evidence={quizId:string;feedback:unknown;quiz:{response:string|null;answeredAt:Date|null};revision:{response:string;recheck:unknown;recheckedAt:Date|null}|null};
const norm=(s:string)=>s.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-US');
export function summarizeProductionRuleEvidence(rows:readonly Evidence[]){
 const unique=new Map<string,Evidence>();
 for(const row of rows)if(row.quiz.response&&row.quiz.answeredAt&&!unique.has(row.quizId))unique.set(row.quizId,row);
 const sources=[...unique.values()].map(row=>({...row,initial:matchTransferRules(row.feedback,row.quiz.response!).map(r=>r.id),rechecked:row.revision?.recheckedAt&&row.revision.recheck?matchTransferRules(row.revision.recheck,row.revision.response).map(r=>r.id):null}));
 const rules=transferRules.flatMap(rule=>{
  const matching=sources.filter(s=>s.initial.includes(rule.id));
  if(!matching.length)return [];
  const rechecked=matching.filter(s=>s.rechecked!==null);
  const repeated=rechecked.filter(s=>s.rechecked!.includes(rule.id));
  const absent=rechecked.filter(s=>!s.rechecked!.includes(rule.id));
  // A later, separately submitted original with the same matched suggestion is observable evidence.
  // A recheck without a match is not proof of mastery; no opportunity denominator is inferred.
  const later=matching.filter(s=>absent.some(p=>p.quizId!==s.quizId&&p.revision!.recheckedAt!<s.quiz.answeredAt!&&norm(p.quiz.response!)!==norm(s.quiz.response!)));
  return [{ruleId:rule.id,ruleLabel:rule.label,category:rule.category,level:rule.level,initialMatches:matching.length,distinctOriginals:new Set(matching.map(s=>norm(s.quiz.response!))).size,revisionCount:matching.filter(s=>s.revision!==null).length,rechecked:rechecked.length,matchedAgain:repeated.length,notMatchedAgain:absent.length,laterMatches:later.length,lastOriginalAt:new Date(Math.max(...matching.map(s=>s.quiz.answeredAt!.getTime())))}];
 }).sort((a,b)=>b.laterMatches-a.laterMatches||b.matchedAgain-a.matchedAgain||b.initialMatches-a.initialMatches||a.ruleId.localeCompare(b.ruleId));
 return {rules,scanned:sources.length,summary:{matchedRules:rules.length,repeatedRules:rules.filter(r=>r.distinctOriginals>1).length,laterMatchedRules:rules.filter(r=>r.laterMatches>0).length}};
}
