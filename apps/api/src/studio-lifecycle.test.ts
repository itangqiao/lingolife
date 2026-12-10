import test from 'node:test';
import assert from 'node:assert/strict';
import {canTransition,lifecycleStatus,parseTransition,compareContent} from './studio-lifecycle';
test('review workflow allows explicit transitions and requires notes for approval and archive',()=>{
 assert.equal(canTransition('draft','approved'),false);assert.equal(canTransition('in-review','approved'),true);assert.equal(canTransition('archived','draft'),true);
 const input={revisionId:'a:v2',state:'archived',expectedVersion:0,note:'reason',confirmed:true};
 assert.equal(parseTransition(input).state,'archived');assert.throws(()=>parseTransition({...input,note:' '}));assert.throws(()=>parseTransition({...input,expectedVersion:-1}));
});
test('publication truth takes precedence and previous draft states remain historical',()=>{
 assert.equal(lifecycleStatus({id:'a',publishedAt:new Date(),reviewWorkflow:{state:'approved'}},'b','a'),'published');
 assert.equal(lifecycleStatus({id:'a',publishedAt:new Date()},'b','b'),'historical-published');
 assert.equal(lifecycleStatus({id:'a',publishedAt:null,reviewWorkflow:{state:'approved'}},'b',null),'historical-draft');
 assert.equal(lifecycleStatus({id:'a',publishedAt:null,reviewWorkflow:{state:'archived'}},'b',null),'archived');
});
test('comparison ignores object property order and preserves actual field changes',()=>{
 assert.deepEqual(compareContent({scenes:[{art:'a',caption:'b'}],title:'Old'},{scenes:[{caption:'b',art:'a'}],title:'New'}).map(x=>x.field),['title']);
 assert.equal(compareContent({targets:[{text:'a',kind:'new'}]},{targets:[{text:'a',kind:'review'}]})[0].field,'targets');
});
