import test from 'node:test';
import assert from 'node:assert/strict';
import { undoItems,undoPlan,undoReason,type UndoItem,type UndoSense } from './curation-undo';
const at=new Date('2026-12-10T00:00:00Z');
const item:UndoItem={wordId:'w',wordText:'record',part:'n.',meaning:'记录',example:'',fingerprint:'f',senseId:'s',createdUpdatedAt:at.toISOString()};
const sense:UndoSense={id:'s',wordId:'w',word:{text:'record'},part:'n.',meaning:'记录',example:'',fingerprint:'f',updatedAt:at,archivedAt:null,mastery:'NEW',reviewVersion:0,reviewCard:null,reviewDueAt:null,breadthDueAt:null,breadthDeferCount:0,breadthDeferKey:null,breadthDeferRequestId:null,_count:{collocations:0,reviewLogs:0,quizItems:0},examples:[]};
test('only actual newly created senses with original versions are eligible',()=>{
 assert.deepEqual(undoItems([{...item,outcome:'created'},{outcome:'duplicate'}]),[item].map(x=>({...x,outcome:'created'})));
 assert.equal(undoReason(item,sense),'');
 assert.ok(undoReason({...item,createdUpdatedAt:null},sense));
 assert.ok(undoReason(item,{...sense,updatedAt:new Date(at.getTime()+1)}));
 assert.ok(undoReason(item,{...sense,word:{text:'recorded'}}));
 assert.throws(()=>undoItems([{...item,outcome:'created'},{...item,outcome:'created'}]));
});
test('learning, collocations and maintained examples block archive and invalidate plan',()=>{
 const original=undoPlan([item],[sense]);
 assert.deepEqual(original.eligible,['s']);
 for(const changed of [{...sense,mastery:'PASSIVE'},{...sense,reviewVersion:1},{...sense,breadthDeferCount:1},{...sense,_count:{...sense._count,quizItems:1}},{...sense,_count:{...sense._count,collocations:1}},{...sense,archivedAt:at},{...sense,examples:[{text:'new',senseFingerprint:'f',sourceKind:'manual',archivedAt:null}]}]){
  const next=undoPlan([item],[changed]);assert.deepEqual(next.eligible,[]);assert.notEqual(next.token,original.token);
 }
});
