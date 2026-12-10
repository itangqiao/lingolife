import test from 'node:test';
import assert from 'node:assert/strict';
import {parseMediaMetadata,parseMediaBatch} from './studio-media-metadata';
test('media metadata normalizes tags and validates version and bounds',()=>{
 const input={path:'/media/story/a.png',version:0,tags:[' city ','city','B1'],note:' note '};
 assert.deepEqual(parseMediaMetadata(input),{path:input.path,version:0,tags:['city','B1'],note:'note'});
 for(const invalid of [{version:-1},{tags:Array(13).fill('a')},{tags:[' ']},{note:'a'.repeat(501)},{version:2147483647}])assert.throws(()=>parseMediaMetadata({...input,...invalid}));
});

test('batch parser rejects empty, oversized and duplicate paths',()=>{const item={path:'/media/story/a.png',version:0,tags:['city'],note:''};assert.equal(parseMediaBatch({label:'add',items:[item]}).items.length,1);for(const items of [[],[item,item],Array(41).fill(item)])assert.throws(()=>parseMediaBatch({label:'add',items}));});
