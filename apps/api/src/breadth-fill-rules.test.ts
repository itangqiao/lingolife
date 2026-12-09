import test from 'node:test';
import assert from 'node:assert/strict';
import {blankFill,dictionaryFill} from './breadth-fill-rules';
const w={id:'a',text:'word',normalized:'word',mastery:'NEW',meaning:'',part:'n.',phonetic:''};
const ref={snapshotId:'s',normalized:'word',translation:'释义',part:'v.',phonetic:'wɜːd'};
test('dictionary proposal preserves existing metadata and binds identity and content',()=>{
 const c=dictionaryFill(w,ref);assert.ok(c);assert.deepEqual(c.values,{meaning:'释义',phonetic:'wɜːd'});
 assert.notEqual(dictionaryFill({...w,text:'Word'},ref)?.token,c.token);
 assert.notEqual(dictionaryFill(w,{...ref,translation:'新释义'})?.token,c.token);
 assert.equal(dictionaryFill(w,{...ref,normalized:'other'}),null);
 assert.equal(dictionaryFill({...w,mastery:'ACTIVE'},ref),null);
 assert.equal(dictionaryFill({...w,meaning:'手工'},ref),null);
});
test('manual blank fill trims data, refuses oversized and preserves protected fields',()=>{
 assert.deepEqual(blankFill(w,{meaning:' 测试 ',part:'v.',phonetic:'x'.repeat(201)}),{meaning:'测试'});
 assert.deepEqual(blankFill({...w,mastery:'PASSIVE'},{meaning:'测试'}),{});
});
