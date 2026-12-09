import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeProductionRuleEvidence } from './collocation-production-rule-evidence';
const issue={issues:[{category:'grammar',excerpt:'need go',replacement:'need to go'}]};
const none={issues:[]};
const date=(day:number)=>new Date(Date.UTC(2026,11,day));
test('distinguish initial matches, recheck matches and later independent expressions',()=>{
 const a={quizId:'a',feedback:issue,quiz:{response:'I need go home.',answeredAt:date(1)},revision:{response:'I need to go home.',recheck:none,recheckedAt:date(3)}};
 const b={quizId:'b',feedback:issue,quiz:{response:'We need go now.',answeredAt:date(4)},revision:{response:'We need go today.',recheck:issue,recheckedAt:date(5)}};
 const c={quizId:'c',feedback:issue,quiz:{response:'I need go home.',answeredAt:date(6)},revision:null};
 const d={quizId:'d',feedback:issue,quiz:{response:'They need go early.',answeredAt:date(2)},revision:null};
 const result=summarizeProductionRuleEvidence([a,b,c,d,b]);
 const r=result.rules[0];
 assert.equal(r.ruleId,'need-infinitive');assert.equal(r.initialMatches,4);assert.equal(r.distinctOriginals,3);assert.equal(r.revisionCount,2);assert.equal(r.rechecked,2);assert.equal(r.matchedAgain,1);assert.equal(r.notMatchedAgain,1);assert.equal(r.laterMatches,1);
 assert.equal(result.summary.laterMatchedRules,1);
});
test('unmatched or unreviewed records produce no invented evidence',()=>{
 assert.deepEqual(summarizeProductionRuleEvidence([{quizId:'a',feedback:none,quiz:{response:'I go home.',answeredAt:date(1)},revision:null}]).rules,[]);
});
