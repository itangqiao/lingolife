import test from 'node:test';
import assert from 'node:assert/strict';
import {rankTargets,recommendTargets,targetInstruction} from '../src/studio-i-plus-one.ts';
const word={id:'new',text:'apply',meaning:'申请',part:'v.',mastery:'NEW',due:false,reviewedLevels:['B1'],profileLevels:['A2','C1'],frequencyRank:100};
test('exact reviewed sense overrides word-level profile; excludes higher and active, retains due lower',()=>{
 const rows=rankTargets([word,{...word,id:'high',reviewedLevels:['B2']},{...word,id:'active',mastery:'ACTIVE'},{...word,id:'due',mastery:'PASSIVE',due:true,reviewedLevels:['A1']},{...word,id:'ambiguous',reviewedLevels:[],profileLevels:['A2','B2']},{...word,id:'unknown',reviewedLevels:[],profileLevels:[]}],'B1');
 assert.deepEqual(new Set(rows.map(r=>r.id)),new Set(['new','due']));
 assert.equal(rows.find(r=>r.id==='new').evidence,'reviewed');
 const selected=recommendTargets(rows,2);assert.equal(selected.length,2);
 assert.ok(targetInstruction(selected,'B1').includes('apply'));
});
test('unverified candidates are opt-in and never auto-selected',()=>{
 const rows=rankTargets([{...word,id:'unknown',reviewedLevels:[],profileLevels:[]},{...word,id:'ambiguous',reviewedLevels:[],profileLevels:['A2','B2']},word],'B1',true);
 assert.equal(rows.filter(r=>r.level===null).length,2);
 assert.deepEqual(recommendTargets(rows,16).map(r=>r.id),['new']);
 assert.throws(()=>targetInstruction([],'B1'));
});
