import test from 'node:test';
import assert from 'node:assert/strict';
import { matchContrast, shuffleContrastOptions } from './collocation-contrast';
import { topicUnits } from '../immersion/topic-vocabulary-content';
const item={id:'i',phrase:'make a decision',meaning:'做出决定',example:'We must make a decision.',translation:'我们必须做出决定。',question:'We must ____ today.',options:['do a decision','make a decision','pay the rent'],correct:1,explanation:'make 与 decision 搭配。',core:{headword:'decision',pos:'n.',contrast:'',sources:[]}};
const ref={unitId:'u',title:'Lesson',level:'B1',item};
const row={phrase:'MAKE A DECISION',meaning:'做出决定',word:'decision',part:'n'};
test('reuse complete authored question only for matching phrase, meaning, POS and headword',()=>{
 const q=matchContrast(row,[ref]);
 assert.ok(q);assert.deepEqual(q.options,item.options);assert.equal(q.referenceId,'u/i');assert.equal(q.explanation,item.explanation);
 assert.equal(matchContrast({...row,meaning:'其他含义'},[ref]),null);
 assert.equal(matchContrast({...row,part:'v.'},[ref]),null);
 assert.equal(matchContrast(row,[{...ref,item:{...item,correct:0}}]),null);
 assert.equal(matchContrast(row,[{...ref,item:{...item,options:['make a decision','make a decision'],correct:1}}]),null);
 assert.deepEqual(shuffleContrastOptions(q.options).sort(),[...item.options].sort());
});
test('existing course content provides real eligible contrast questions',()=>{
 const unit=topicUnits.find(u=>u.items.some(i=>i.phrase==='pay the rent'));
 assert.ok(unit);
 const i=unit.items.find(i=>i.phrase==='pay the rent')!;
 const q=matchContrast({phrase:i.phrase,meaning:i.meaning,word:i.core?.headword??'rent',part:i.core?.pos??'n.'});
 assert.ok(q);
 assert.ok(q.options.includes(i.phrase));
});
