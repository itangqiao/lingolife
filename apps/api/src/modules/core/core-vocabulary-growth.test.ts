import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCoreGrowth,includesExpression,type GrowthAttempt } from './core-vocabulary-growth';
const make=(id:string,unitId:string,level:string,answers:number[],expression:string,date:string):GrowthAttempt=>({id,unitId,level,answers,expression,selfAssessment:'independent',createdAt:new Date(date)});
test('initial evidence is empty, while authored senses and expressions remain visible',()=>{
 const r=buildCoreGrowth([]);
 assert.deepEqual(r.summary,{headwords:93,senses:101,expressions:104,assessed:0,needsReview:0,latestCorrect:0,expressionMatches:0});
 const address=r.items.find(w=>w.headword==='address')!;
 assert.equal(address.senses.length,2);
 assert.equal(r.items.find(w=>w.headword==='form')!.senses.find(s=>s.id==='form:n:document')!.expressions.length,2);
});
test('same spelling does not transfer practice evidence across meanings or levels',()=>{
 const a=make('1','a2:core-community:01:v1','A2',[0,1,2,0],'My home address is here.','2026-01-01');
 const wrong=make('2','b1:core-community:02:v1','B1',[0,1,2,1],'We need to address the issue.','2026-01-02');
 const invalid=make('3',a.unitId,'B2',[0,1,2,0],'home address','2026-01-03');
 const r=buildCoreGrowth([wrong,a,a,invalid]);
 const address=r.items.find(w=>w.headword==='address')!;
 const postal=address.senses.find(s=>s.id==='address:n:postal')!.expressions[0];
 const deal=address.senses.find(s=>s.id==='address:v:deal-with')!.expressions[0];
 assert.equal(postal.attempts,1);assert.equal(postal.latestCorrect,true);
 assert.equal(deal.latestCorrect,false);assert.equal(deal.expressionMatches,1);
 assert.equal(r.summary.assessed,8);assert.equal(r.summary.needsReview,1);
 const recovered=make('4',wrong.unitId,'B1',[0,1,2,0],'We should act.','2026-01-04');
 const next=buildCoreGrowth([wrong,recovered]);
 const entry=next.items.find(w=>w.headword==='address')!.senses.find(s=>s.id==='address:v:deal-with')!.expressions[0];
 assert.equal(entry.latestCorrect,true);assert.equal(entry.attempts,2);assert.equal(entry.correct,1);
});
test('literal expression matching respects word boundaries and whitespace',()=>{
 assert.ok(includesExpression('We have ACCESS   TO books.','access to'));
 assert.equal(includesExpression('They overmeasure the effect.','measure the effect'),false);
 assert.equal(includesExpression('He addressed the issue.','address the issue'),false);
});

test('reading evidence is scoped to real paragraph, exact item and level',()=>{
 const source={unitId:'a2:core-community:01:v1',itemId:'address-home',level:'A2',contextId:'p1',createdAt:new Date('2026-01-01')};
 const r=buildCoreGrowth([],undefined,[{...source,kind:'lookup'},{...source,kind:'lookup'},{...source,kind:'understood'},{...source,contextId:'p99',kind:'lookup'},{...source,level:'B2',kind:'lookup'}]);
 assert.deepEqual(r.reading,{lookedUp:1,understood:1});
 const word=r.items.find(w=>w.headword==='address')!;
 const postal=word.senses.find(s=>s.id==='address:n:postal')!.expressions[0];
 const action=word.senses.find(s=>s.id==='address:v:deal-with')!.expressions[0];
 assert.equal(postal.lookupContexts,1);assert.equal(postal.understoodContexts,1);
 assert.equal(postal.attempts,0);assert.equal(action.lookupContexts,0);
});

test('thematic extensions reuse the same sense only for explicitly linked expressions',()=>{
 const g=buildCoreGrowth([]);
 const range=g.items.find(w=>w.headword==='range')!;
 const variety=range.senses.find(s=>s.id==='range:n:variety')!;
 assert.equal(variety.expressions.length,2);
 assert.deepEqual(variety.expressions.map(e=>e.phrase).sort(),['a range of activities','a range of courses']);
 const issue=g.items.find(w=>w.headword==='issue')!;
 assert.equal(issue.senses.find(s=>s.id==='issue:n:problem')!.expressions.length,2);
 const access=g.items.find(w=>w.headword==='access')!;
 assert.equal(access.senses.length,2);
 assert.equal(access.senses.find(s=>s.id==='access:v:use')!.expressions[0].phrase,'access the service');
 assert.equal(access.senses.find(s=>s.id==='access:n:availability')!.expressions[0].phrase,'have access to');
});
