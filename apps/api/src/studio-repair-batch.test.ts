import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBatchInput,planToken,repairTargets,type RepairRow} from './studio-repair-batch';
test('batch input is bounded, unique and deterministic',()=>{
 const items=[{chapterId:'b',revisionId:'b:v1'},{chapterId:'a',revisionId:'a:v1'}];
 assert.deepEqual(parseBatchInput({items}),[items[1],items[0]]);
 assert.throws(()=>parseBatchInput({items:[]}));assert.throws(()=>parseBatchInput({items:[items[0],items[0]]}));assert.throws(()=>parseBatchInput({items:Array.from({length:21},(_,i)=>({chapterId:String(i),revisionId:'v1'}))}));
});
test('only review targets without historical sense evidence change and token binds exact plan',()=>{
 const targets=[{position:1,surface:'a',senseId:'s1',kind:'review',sense:{meaning:'甲'}},{position:2,surface:'b',senseId:'s2',kind:'review',sense:{meaning:'乙'}},{position:3,surface:'c',senseId:'s3',kind:'new',sense:{meaning:'丙'}}];
 const changes=repairTargets(targets,new Set(['s1']));
 assert.deepEqual(changes,[{position:2,text:'b',meaning:'乙',senseId:'s2'}]);
 const row:RepairRow={chapterId:'a',revisionId:'a:v1',title:'A',level:'A2',version:1,reason:'',changes};
 assert.equal(planToken([row]),planToken([{...row}]));
 assert.notEqual(planToken([row]),planToken([{...row,revisionId:'a:v2'}]));
 assert.notEqual(planToken([row]),planToken([{...row,changes:[]}]));
});
