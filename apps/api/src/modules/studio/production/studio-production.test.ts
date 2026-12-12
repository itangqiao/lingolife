import test from 'node:test';
import assert from 'node:assert/strict';
import {suggestion,sortSuggestions,coverageSuggestions,parseAdopt,parseTaskChange,canMoveTask} from './studio-production';
test('suggestion identity is stable across changing counts and priority',()=>{
 const a=suggestion('bank','id','P2','Bank','2 missing',null,{type:'bank',id:'id'});
 const b=suggestion('bank','id','P3','Bank','1 missing',null,{type:'bank',id:'id'});
 assert.equal(a.id,b.id);assert.equal(sortSuggestions([a,b]).length,1);
 assert.deepEqual(parseAdopt({ids:[a.id],confirmed:true}),[a.id]);assert.throws(()=>parseAdopt({ids:[a.id,a.id],confirmed:true}));assert.throws(()=>parseAdopt({ids:[a.id],confirmed:false}));
});
test('coverage suggestions report actual distribution without a fabricated quota',()=>{
 const rows=coverageSuggestions([{level:'A2',total:4,published:4},{level:'B1',total:3,published:2},{level:'B2',total:0,published:0}]);
 assert.deepEqual(rows.map(r=>r.level),['B1','B2']);assert.ok(rows.every(r=>r.priority==='P3'));
});
test('completion and deferral require notes and task changes are versioned',()=>{
 assert.equal(canMoveTask('done','planned'),true);assert.equal(canMoveTask('done','in-progress'),false);
 assert.throws(()=>parseTaskChange({state:'done',expectedVersion:1,confirmed:true,note:' '}));
 assert.equal(parseTaskChange({state:'done',expectedVersion:1,confirmed:true,note:'reviewed'}).state,'done');
 assert.throws(()=>parseTaskChange({state:'planned',expectedVersion:0,confirmed:true,note:''}));
});
