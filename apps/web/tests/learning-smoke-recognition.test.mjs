import test from 'node:test';
import assert from 'node:assert/strict';
import {recognitionQueue,recognitionHistory} from '../scripts/learning-smoke-recognition.mjs';
const at='2026-12-11T00:00:00.000Z';
const card={id:'c',text:'depend on',meaning:'依赖',part:'v.',example:'',version:0,reviewVersion:0,reviewDueAt:null};
const queue={due:0,newCount:2,upcoming:0,missingExample:0,nextDueAt:null,items:[card],recognition:{ready:1,reinforce:1,cooling:1,historyLimited:false}};
const row={id:'11111111-1111-4111-8111-111111111111',startedAt:at,finishedAt:at,savedAt:at,items:[{id:'c',version:0,known:false,phrase:'depend on',meaning:'依赖',example:'',senseFingerprint:'s',collocationFingerprint:'c'}]};
test('recognition queue checks partition, bounded list and current card versions',()=>{
 assert.doesNotThrow(()=>recognitionQueue(queue));
 assert.doesNotThrow(()=>recognitionQueue({...queue,newCount:0,items:[],recognition:{ready:0,reinforce:0,cooling:0,historyLimited:true}}));
 for(const bad of [{...queue,recognition:{...queue.recognition,cooling:0}},{...queue,recognition:{...queue.recognition,reinforce:2}},{...queue,items:[]},{...queue,items:[{...card,version:-1}]}])assert.throws(()=>recognitionQueue(bad));
});
test('recognition history accepts empty history and validates independent saved snapshots',()=>{
 assert.doesNotThrow(()=>recognitionHistory([]));
 assert.doesNotThrow(()=>recognitionHistory([row]));
 for(const bad of [[{...row,items:[]}],[{...row,items:[row.items[0],row.items[0]]}],[{...row,items:[{...row.items[0],known:'false'}]}],[{...row,finishedAt:'2026-12-10T00:00:00.000Z'}],[row,row]])assert.throws(()=>recognitionHistory(bad));
 assert.throws(()=>recognitionHistory([{...row,savedAt:'2026-12-10T00:00:00.000Z'},{...row,id:'22222222-2222-4222-8222-222222222222'}]));
});
