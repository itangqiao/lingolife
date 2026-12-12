import test from 'node:test';
import assert from 'node:assert/strict';
import {rankTargets,recommendTargets,targetInstruction,visibleTargetRows} from '../src/features/studio/model/studio-i-plus-one.ts';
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

test('all-above evidence is excluded even in unverified pool; every recommendation remains visible',()=>{
 const rows=rankTargets([...Array.from({length:100},(_,i)=>({...word,id:'fresh-'+i,text:'fresh-'+i})),{...word,id:'review',text:'review',mastery:'PASSIVE',frequencyRank:null},{...word,id:'higher',reviewedLevels:['B2','C1']}],'B1',true);
 assert.equal(rows.some(r=>r.id==='higher'),false);
 const picked=recommendTargets(rows,10),visible=visibleTargetRows(rows,picked);
 assert.equal(visible.length,80);assert.ok(picked.some(r=>r.id==='review'));assert.ok(picked.every(r=>visible.some(v=>v.id===r.id)));
});
