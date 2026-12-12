import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOutput,checkOutputScope} from './studio-production-output';
import {suggestion} from './studio-production';
test('output association requires explicit note and expected task version',()=>{
 const input={revisionId:'a:v2',note:'reviewed',expectedVersion:1,confirmed:true};
 assert.equal(parseOutput(input).revisionId,'a:v2');
 assert.throws(()=>parseOutput({...input,note:' '}));assert.throws(()=>parseOutput({...input,expectedVersion:0}));
});
test('output scope protects chapter, level and linked recurrence target',()=>{
 const revision={chapterId:'a',level:'B1',lexemeKeys:['decision']};
 assert.ok(checkOutputScope(suggestion('review','b','P2','test','',null,{type:'lifecycle',id:'b'}),revision));
 assert.ok(checkOutputScope(suggestion('coverage','A2','P3','test','','A2',{type:'edit',id:'A2'}),revision));
 const r=suggestion('recurrence','w','P3','test','',null,{type:'relations',id:'w'});
 assert.ok(checkOutputScope(r,revision,'choice'));assert.equal(checkOutputScope(r,revision,'decision'),'');
});
