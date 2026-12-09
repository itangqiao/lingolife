import test from 'node:test';
import assert from 'node:assert/strict';
import {parseStudioSearch,excerpt,searchTraining} from './studio-search';
test('search validates scope and escapes SQL LIKE wildcards',()=>{
 assert.deepEqual(parseStudioSearch({q:' a_b% ',kind:'words'}),{q:'a_b%',kind:'words',pattern:'a\\_b\\%'});
 assert.throws(()=>parseStudioSearch({q:' '}));assert.throws(()=>parseStudioSearch({q:'x',kind:'bad'}));assert.throws(()=>parseStudioSearch({q:'x'.repeat(101)}));
});
test('search returns bounded training hits with exact module and question identity',()=>{
 const hits=searchTraining('student');assert.ok(hits.length>0);assert.ok(hits.length<=21);
 for(const hit of hits){assert.equal(hit.target?.type,'training');assert.ok(hit.target?.extra)}
 assert.ok(excerpt('a '.repeat(300)+'target','target').includes('target'));
});
