import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBatchTags,planMediaTagChange} from '../src/studio-media-batch-tags.ts';
test('batch input normalizes separators and deduplicates',()=>assert.deepEqual(parseBatchTags(' market，river, market\n city '),['market','river','city']));
test('batch additions retain metadata and optimistic version',()=>{
 const result=planMediaTagChange('/media/story/a.png',{tags:['river'],note:'keep',version:4},'add',['market','river']);
 assert.deepEqual(result,{path:'/media/story/a.png',version:4,note:'keep',tags:['river','market'],valid:true,changed:true});
});
test('removal preserves unrelated tags and is a no-op when absent',()=>{
 const meta={tags:['river','market'],note:'keep',version:2};
 assert.deepEqual(planMediaTagChange('a',meta,'remove',['river']).tags,['market']);
 assert.equal(planMediaTagChange('a',meta,'remove',['city']).changed,false);
});
test('new metadata starts at zero and rejects overflow or invalid tags',()=>{
 assert.equal(planMediaTagChange('a',undefined,'add',['market']).version,0);
 const meta={tags:Array.from({length:12},(_,i)=>'tag'+i),note:'',version:1};
 assert.equal(planMediaTagChange('a',meta,'add',['overflow']).valid,false);
 assert.equal(planMediaTagChange('a',undefined,'add',['x'.repeat(41)]).valid,false);
 assert.equal(planMediaTagChange('a',undefined,'add',['a\tb']).valid,false);
});
