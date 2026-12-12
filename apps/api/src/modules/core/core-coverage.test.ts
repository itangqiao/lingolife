import { test } from 'node:test';
import assert from 'node:assert/strict';
import { examSources,planExamBanks } from '../vocabulary/imports/exam-wordlist-import';
import { buildCoreGrowth,type readCoreGrowth } from './core-vocabulary-growth';
import { transferEvidence } from './core-transfer';
import { verifyCoverageTarget,buildCoverage } from './core-coverage';
type Growth=Awaited<ReturnType<typeof readCoreGrowth>>;
function growth():Growth{
 const g=buildCoreGrowth([]),transfer=transferEvidence([]),relations=transferEvidence([],'relations');
 return {...g,transfer:{total:transfer.length,attempted:0,latestCorrect:0,missed:0},relations:{total:relations.length,attempted:0,missed:0},items:g.items.map(w=>({...w,senses:w.senses.map(s=>({...s,expressions:s.expressions.map(e=>({...e,transfer:transfer.filter(t=>t.unitId===e.unitId&&e.id===t.unitId+':'+t.itemId),relations:relations.filter(t=>t.unitId===e.unitId&&e.id===t.unitId+':'+t.itemId)}))}))}))};
}
// Synthetic fixture has the same dimensions as the pinned lists; contains no
// third-party word-list contents and is not an authentic snapshot.
function fixture(){
 const common=['address',...Array.from({length:585},(_,i)=>'synthetic-core-'+i)];
 const plan=planExamBanks(examSources.map((source,i)=>{
  const words=[0,1,3,5].includes(i)?[...common]:[];
  while(words.length<source.unique)words.push('synthetic-'+i+'-'+words.length);
  return {source,words};
 }));
 return plan.banks;
}
test('coverage is unavailable without all exact-version source banks and consistent target',()=>{
 const absent=verifyCoverageTarget([]);
 assert.equal(absent.status,'missing');
 const report=buildCoverage(absent,growth(),new Map());
 assert.equal(report.inventory.headwords,93);assert.equal(report.inventory.expressions,104);
 assert.equal(report.inventory.transfer,208);assert.equal(report.summary.total,null);
 assert.equal(report.summary.coveragePercent,null);assert.equal(report.rows.length,93);
 const banks=fixture(),ready=verifyCoverageTarget(banks);
 assert.equal(ready.status,'ready');assert.equal(ready.words.length,586);
 assert.equal(verifyCoverageTarget(banks.filter(b=>b.name!==banks[4].name)).status,'missing');
 const changed=banks.map((b,i)=>i===0?{...b,words:[...b.words.slice(1),'synthetic-extra']}:b);
 assert.equal(verifyCoverageTarget(changed).status,'inconsistent');
 const truncated=banks.map((b,i)=>i===4?{...b,words:b.words.slice(1)}:b);
 assert.equal(verifyCoverageTarget(truncated).status,'inconsistent');
});
test('verified target counts exact word intersections independently of actual learning',()=>{
 const target=verifyCoverageTarget(fixture()),report=buildCoverage(target,growth(),new Map([['address','住址']]));
 assert.equal(report.summary.covered,1);assert.equal(report.summary.total,586);
 assert.equal(report.summary.missing,585);assert.equal(report.summary.authoredOutsideTarget,92);
 assert.equal(report.summary.coveragePercent,.2);assert.equal(report.summary.personalDefined,1);
 assert.equal(report.summary.assessed,0);assert.equal(report.summary.transferComplete,1);
 assert.equal(report.rows[0].status,'missing');
 const address=report.rows.find(r=>r.headword==='address')!;
 assert.equal(address.senses,2);assert.equal(address.expressions,2);assert.equal(address.transfer,4);
 assert.equal(address.relations,4);assert.equal(address.assessed,0);
 assert.equal(address.status,'built');assert.deepEqual(address.sourceIds,['liu-2025','tang-2025','ielts-core','ielts-duck']);
 const fallback=buildCoverage(verifyCoverageTarget([]),growth(),new Map());
 assert.equal(fallback.rows.find(r=>r.headword==='climate')?.status,'relation-gap');
});

test('relation coverage identifies individual expression gaps within multi-sense words',()=>{
 const report=buildCoverage(verifyCoverageTarget([]),growth(),new Map());
 assert.equal(report.inventory.relations,60);
 const range=report.rows.find(r=>r.headword==='range')!;
 assert.equal(range.expressions,2);assert.equal(range.relationExpressions,1);
 assert.equal(range.status,'relation-gap');
 assert.deepEqual(range.relationMissing.map(e=>e.phrase),['a range of activities']);
 const capacity=report.rows.find(r=>r.headword==='capacity')!;
 assert.equal(capacity.senses,2);assert.equal(capacity.relationExpressions,2);
 assert.equal(capacity.status,'built');
 assert.equal(capacity.relations,4);assert.equal(capacity.relationMissing.length,0);
 assert.equal(capacity.relationAssessed,0);assert.equal(capacity.relationMissed,0);
 assert.equal(report.summary.relationComplete,report.rows.filter(w=>w.status==='built').length);
});
